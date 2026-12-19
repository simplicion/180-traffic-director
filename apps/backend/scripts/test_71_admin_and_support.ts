import express from 'express';
import http from 'http';
import jwt from 'jsonwebtoken';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test_71_ephemeral_jwt_secret';
}

import { prisma } from '@workspace/db';
import { protect } from '../src/middleware/auth';
import { getJwtSecret } from '../src/config/secrets';
import adminPortalRoutes from '../src/routes/admin-portal.routes';
import supportRoutes from '../src/routes/support.routes';
import { AdminAuthService } from '../src/services/admin-auth.service';
import {
  ADMIN_COURSE_CATALOG,
  ADMIN_SERVICE_CATALOG,
} from '../src/services/offering-catalog.shared';
import {
  AdminOpsService,
  computeOfferingRollup,
  normalizeInquirySubmissionRow,
} from '../src/services/admin-ops.service';
import { SupportTicketsService } from '../src/services/support-tickets.service';
import { DeveloperApiKeyService } from '@workspace/traffic-director';

const db = prisma as any;
let passed = 0;

function check(cond: unknown, label: string, detail?: string) {
  if (!cond) {
    console.error(`❌ FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
    process.exit(1);
  }
  passed++;
  console.log(`✅ PASS [${passed}]: ${label}${detail ? ` (${detail})` : ''}`);
}

async function run() {
  console.log('\n🧪 Running Test 71: Admin Portal, Auth Isolation, Offerings Finance, User Soft-Delete & Support Tickets\n');

  // 1. Scrypt password hashing & constant-time verify
  const hash = AdminAuthService.hashPassword('StrongAdminSecret_Test71!');
  check(hash.startsWith('scrypt:'), 'hashPassword produces scrypt prefix');
  check(AdminAuthService.verifyPassword('StrongAdminSecret_Test71!', hash) === true, 'verifyPassword accepts matching secret');
  check(AdminAuthService.verifyPassword('WrongPassword', hash) === false, 'verifyPassword rejects mismatch');

  // 2. Offering normalization & financial rollup math
  const mockCourse = ADMIN_COURSE_CATALOG[0]; // ₹5,999 / $72
  const subPaidInr = normalizeInquirySubmissionRow(
    {
      id: 'sub_1',
      submittedAt: new Date(),
      values: [
        { field: { mapping: 'offering_type' }, value: 'course' },
        { field: { mapping: 'selected_offering' }, value: mockCourse.slug },
        { field: { mapping: 'full_name' }, value: 'Aarav Sharma' },
        { field: { mapping: 'email' }, value: 'aarav@brand.in' },
        { field: { mapping: 'phone' }, value: '+91 9876543210' },
      ],
      offeringPayment: {
        paymentStatus: 'PAID',
        amount: 5999,
        currency: 'INR',
        pipelineStage: 'PAID',
        paymentReference: 'UPI-992288',
      },
    },
    'course'
  );
  const subPaidUsd = normalizeInquirySubmissionRow(
    {
      id: 'sub_2',
      submittedAt: new Date(),
      values: [
        { field: { mapping: 'selected_offering' }, value: mockCourse.slug },
        { field: { mapping: 'full_name' }, value: 'John Doe' },
        { field: { mapping: 'email' }, value: 'john@usbrand.com' },
      ],
      offeringPayment: {
        paymentStatus: 'PAID',
        amount: 72,
        currency: 'USD',
        pipelineStage: 'PAID',
      },
    },
    'course'
  );
  const subUnpaid = normalizeInquirySubmissionRow(
    {
      id: 'sub_3',
      submittedAt: new Date(),
      values: [
        { field: { mapping: 'selected_offering' }, value: mockCourse.slug },
        { field: { mapping: 'full_name' }, value: 'Riya Gupta' },
      ],
      offeringPayment: null,
    },
    'course'
  );

  const rollup = computeOfferingRollup(mockCourse, [subPaidInr, subPaidUsd, subUnpaid]);
  check(rollup.totalFillouts === 3, 'Course rollup counts total form fill-outs (3)');
  check(rollup.paidCount === 2, 'Course rollup counts enrolled PAID students (2)');
  check(rollup.unpaidCount === 1, 'Course rollup counts UNPAID leads (1)');
  check(rollup.revenueInr === 5999, 'Course INR revenue sums exact paid INR amount');
  check(rollup.revenueUsd === 72, 'Course USD revenue sums exact paid USD amount');
  check(ADMIN_COURSE_CATALOG.length === 2, 'Course catalog contains 2 merged courses');
  check(ADMIN_SERVICE_CATALOG.length === 4, 'Service catalog contains 4 merged services');

  // 3. Support validation checks
  let shortRejected = false;
  try {
    SupportTicketsService.validateCreateInput({ subject: 'Hi', message: 'short' });
  } catch {
    shortRejected = true;
  }
  check(shortRejected, 'Support ticket validator rejects <3 char subject');

  // 4. Express HTTP route contracts (Admin Auth Isolation + User Block/SoftDelete + Support + Offerings)
  const origAdminFindUnique = db.adminAccount.findUnique;
  const origUserFindFirst = db.user.findFirst;
  const origUserFindUnique = db.user.findUnique;
  const origListOverview = AdminOpsService.getOverviewStats;
  const origMarkPaid = AdminOpsService.updateSubmissionPaymentStatus;
  const origSoftDelete = AdminOpsService.softDeleteUser;
  const origListAuditLogs = AdminOpsService.listAuditLogs;
  const origApiKeyAuth = DeveloperApiKeyService.authenticate;
  const origCreateTicket = SupportTicketsService.createTicket;
  const origListUserTickets = SupportTicketsService.listUserTickets;

  const userStateByEmail: Record<string, any> = {
    'active@user.test': { id: 'u_active', email: 'active@user.test', isActive: true, deletedAt: null },
    'blocked@user.test': { id: 'u_blocked', email: 'blocked@user.test', isActive: false, deletedAt: null },
    'deleted@user.test': { id: 'u_deleted', email: 'deleted@user.test', isActive: false, deletedAt: new Date() },
  };

  db.adminAccount.findUnique = async ({ where }: any) => {
    if (where?.id === 'adm_1' || where?.email === 'admin@180trafficdirector.pro') {
      return {
        id: 'adm_1',
        email: 'admin@180trafficdirector.pro',
        name: '180 Operations Admin',
        role: 'SUPER_ADMIN',
        isActive: true,
        passwordHash: hash,
      };
    }
    return null;
  };
  db.adminAccount.update = async () => ({ id: 'adm_1' });
  db.adminAuditLog.create = async () => ({ id: 'audit_1' });

  db.user.findFirst = async ({ where }: any) => {
    const targetEmail = where?.email?.equals?.toLowerCase();
    return userStateByEmail[targetEmail] || null;
  };
  db.user.findUnique = async ({ where }: any) => {
    const vals = Object.values(userStateByEmail);
    return vals.find((u: any) => u.id === where?.id) || null;
  };
  DeveloperApiKeyService.authenticate = (async (rawKey: string) => {
    if (rawKey === 'td_live_active_test71_000000000001') return { userId: 'u_active', scopes: ['links:read'] };
    if (rawKey === 'td_live_blocked_test71_00000000002') return { userId: 'u_blocked', scopes: ['links:read'] };
    if (rawKey === 'td_live_deleted_test71_00000000003') return { userId: 'u_deleted', scopes: ['links:read'] };
    return null;
  }) as any;
  AdminOpsService.listAuditLogs = (async () => ({
    logs: [{ id: 'aud_71', action: 'USER_BLOCK', targetType: 'User', targetId: 'u_blocked', adminEmail: 'admin@180trafficdirector.pro' }],
    pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
  })) as any;

  AdminOpsService.getOverviewStats = (async () => ({
    users: { totalUsers: 10, paidUsers: 4, freeUsers: 6 },
    courses: { totalFillouts: 5, paidCount: 2, revenueInr: 9998 },
    services: { totalFillouts: 3, paidCount: 1, revenueInr: 24999 },
    support: { openTickets: 2 },
  })) as any;

  let paymentToggleCalled = false;
  AdminOpsService.updateSubmissionPaymentStatus = (async (subId: string, _admin: any, payload: any) => {
    paymentToggleCalled = true;
    return {
      submissionId: subId,
      paymentStatus: payload.paymentStatus,
      amount: payload.amount || 4999,
      currency: payload.currency || 'INR',
    };
  }) as any;

  let softDeleteCalled = false;
  AdminOpsService.softDeleteUser = (async (userId: string) => {
    softDeleteCalled = true;
    return { id: userId, isActive: false, deletedAt: new Date().toISOString() };
  }) as any;

  SupportTicketsService.createTicket = (async (userId: string, _meta: any, body: any) => ({
    id: 'tkt_1',
    ticketNumber: 'TD-7100-AB',
    userId,
    status: 'OPEN',
    subject: body.subject,
    priority: body.priority || 'NORMAL',
  })) as any;

  SupportTicketsService.listUserTickets = (async (userId: string) => [
    { id: 'tkt_1', ticketNumber: 'TD-7100-AB', userId, status: 'OPEN', subject: 'Need CAPI check' },
  ]) as any;

  const app = express();
  app.use(express.json());
  app.use('/api/v1/admin', adminPortalRoutes);
  app.use('/api/v1/support', protect, supportRoutes);
  app.get('/api/v1/protected-ping', protect, (req: any, res) => res.json({ success: true, userId: req.userId }));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const regularUserToken = jwt.sign(
      { id: 'u_active', email: 'active@user.test', role: 'ADMIN' },
      getJwtSecret()
    );
    const blockedUserToken = jwt.sign(
      { id: 'u_blocked', email: 'blocked@user.test', role: 'ADMIN' },
      getJwtSecret()
    );
    const deletedUserToken = jwt.sign(
      { id: 'u_deleted', email: 'deleted@user.test', role: 'ADMIN' },
      getJwtSecret()
    );
    const adminPortalToken = jwt.sign(
      {
        adminId: 'adm_1',
        email: 'admin@180trafficdirector.pro',
        role: 'SUPER_ADMIN',
        tokenType: 'ADMIN_PORTAL',
      },
      AdminAuthService.getAdminJwtSecret()
    );

    // 4a. Regular user JWT blocked on /api/v1/admin/overview
    const nonAdminRes = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: `Bearer ${regularUserToken}` },
    });
    check(nonAdminRes.status === 403, 'Regular user JWT cannot access /api/v1/admin/* (403)');

    // 4b. Unauthenticated rejected (401)
    const unauthRes = await fetch(`${baseUrl}/api/v1/admin/overview`);
    check(unauthRes.status === 401, 'Unauthenticated request rejected on /api/v1/admin/* (401)');

    // 4c. Admin portal JWT accesses overview
    const adminRes = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: `Bearer ${adminPortalToken}` },
    });
    const adminJson: any = await adminRes.json();
    check(adminRes.status === 200 && adminJson.data?.users?.totalUsers === 10, 'Admin portal JWT accesses /api/v1/admin/overview');

    // 4d. Admin payment toggle route
    const payRes = await fetch(`${baseUrl}/api/v1/admin/offerings/submissions/sub_99/payment`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminPortalToken}`,
      },
      body: JSON.stringify({ paymentStatus: 'PAID', amount: 4999, currency: 'INR' }),
    });
    check(payRes.status === 200 && paymentToggleCalled, 'PATCH /api/v1/admin/offerings/submissions/:id/payment updates Paid status');

    // 4e. Admin soft delete route
    const delRes = await fetch(`${baseUrl}/api/v1/admin/users/u_active`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminPortalToken}`,
      },
      body: JSON.stringify({ reason: 'Test soft delete' }),
    });
    const delJson: any = await delRes.json();
    check(delRes.status === 200 && softDeleteCalled && Boolean(delJson.data?.deletedAt), 'DELETE /api/v1/admin/users/:userId executes soft delete');

    // 4f. Blocked & soft-deleted users immediately fail protect middleware with 403
    const activePing = await fetch(`${baseUrl}/api/v1/protected-ping`, {
      headers: { Authorization: `Bearer ${regularUserToken}` },
    });
    const blockedPing = await fetch(`${baseUrl}/api/v1/protected-ping`, {
      headers: { Authorization: `Bearer ${blockedUserToken}` },
    });
    const deletedPing = await fetch(`${baseUrl}/api/v1/protected-ping`, {
      headers: { Authorization: `Bearer ${deletedUserToken}` },
    });
    check(activePing.status === 200, 'Active user passes protect middleware (200)');
    check(blockedPing.status === 403, 'Blocked user rejected by protect middleware (403)');
    check(deletedPing.status === 403, 'Soft-deleted user rejected by protect middleware (403)');

    // 4g. Floating Support widget endpoints
    const tktCreateRes = await fetch(`${baseUrl}/api/v1/support/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regularUserToken}`,
      },
      body: JSON.stringify({
        category: 'CAPI_TRACKING',
        priority: 'HIGH',
        subject: 'EMQ check on custom domain',
        message: 'Testing CAPI deduplication event_id on checkout.',
        pagePath: '/traffic-director/links/abc',
      }),
    });
    const tktCreateJson: any = await tktCreateRes.json();
    check(tktCreateRes.status === 201 && tktCreateJson.data?.ticketNumber === 'TD-7100-AB', 'POST /api/v1/support/tickets creates ticket (201)');

    const tktListRes = await fetch(`${baseUrl}/api/v1/support/tickets`, {
      headers: { Authorization: `Bearer ${regularUserToken}` },
    });
    const tktListJson: any = await tktListRes.json();
    check(tktListRes.status === 200 && Array.isArray(tktListJson.data) && tktListJson.data.length === 1, 'GET /api/v1/support/tickets returns user tickets');

    // 4h. Scoped API Key (`td_live_...`) enforcement when user is blocked or soft-deleted
    const apiKeyActive = await fetch(`${baseUrl}/api/v1/protected-ping`, {
      headers: { Authorization: 'Bearer td_live_active_test71_000000000001' },
    });
    const apiKeyBlocked = await fetch(`${baseUrl}/api/v1/protected-ping`, {
      headers: { Authorization: 'Bearer td_live_blocked_test71_00000000002' },
    });
    const apiKeyDeleted = await fetch(`${baseUrl}/api/v1/protected-ping`, {
      headers: { Authorization: 'Bearer td_live_deleted_test71_00000000003' },
    });
    check(apiKeyActive.status === 200, 'Active user API key passes protect middleware (200)');
    check(apiKeyBlocked.status === 403, 'Blocked user API key rejected by protect middleware (403)');
    check(apiKeyDeleted.status === 403, 'Soft-deleted user API key rejected by protect middleware (403)');

    // 4i. Admin audit logs endpoint
    const auditRes = await fetch(`${baseUrl}/api/v1/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${adminPortalToken}` },
    });
    const auditJson: any = await auditRes.json();
    check(auditRes.status === 200 && Array.isArray(auditJson.data?.logs) && auditJson.data.logs.length === 1, 'GET /api/v1/admin/audit-logs returns audit logs');

    // 4j. Admin login endpoint (valid & invalid credentials)
    const badLoginRes = await fetch(`${baseUrl}/api/v1/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@180trafficdirector.pro', password: 'WrongPassword' }),
    });
    check(badLoginRes.status === 401, 'POST /api/v1/admin/auth/login rejects wrong password (401)');

    const okLoginRes = await fetch(`${baseUrl}/api/v1/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@180trafficdirector.pro', password: 'StrongAdminSecret_Test71!' }),
    });
    const okLoginJson: any = await okLoginRes.json();
    check(
      okLoginRes.status === 200 && Boolean(okLoginJson.data?.token) && okLoginJson.data?.admin?.email === 'admin@180trafficdirector.pro',
      'POST /api/v1/admin/auth/login returns JWT on valid credentials (200)'
    );

    console.log(`\n🎉 ALL TEST 71 CHECKS PASSED (${passed}/${passed})!\n`);
  } finally {
    db.adminAccount.findUnique = origAdminFindUnique;
    db.user.findFirst = origUserFindFirst;
    db.user.findUnique = origUserFindUnique;
    AdminOpsService.getOverviewStats = origListOverview;
    AdminOpsService.updateSubmissionPaymentStatus = origMarkPaid;
    AdminOpsService.softDeleteUser = origSoftDelete;
    AdminOpsService.listAuditLogs = origListAuditLogs;
    DeveloperApiKeyService.authenticate = origApiKeyAuth;
    SupportTicketsService.createTicket = origCreateTicket;
    SupportTicketsService.listUserTickets = origListUserTickets;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

run().catch((err) => {
  console.error('❌ Test 71 failed:', err);
  process.exit(1);
});
