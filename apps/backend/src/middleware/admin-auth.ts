import { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '@workspace/db';
import { AdminAuthService, AdminPrincipal } from '../services/admin-auth.service';

const db = prisma as any;

export interface AdminAuthenticatedRequest extends Express.Request {
  admin?: AdminPrincipal;
  [key: string]: any;
}

export async function requireAdminPortal(req: any, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers?.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Admin authentication required.',
      });
    }

    let decoded: any = null;
    try {
      decoded = jwt.verify(token, AdminAuthService.getAdminJwtSecret());
    } catch {
      decoded = null;
    }

    if (
      !decoded ||
      typeof decoded !== 'object' ||
      decoded.tokenType !== 'ADMIN_PORTAL' ||
      !decoded.adminId
    ) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Valid admin portal session required.',
      });
    }

    const admin = await db.adminAccount.findUnique({
      where: { id: String(decoded.adminId) },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    });

    if (!admin || !admin.isActive) {
      return res.status(403).json({
        success: false,
        error: 'Administrator account is disabled or unavailable.',
      });
    }

    req.admin = {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    };

    return next();
  } catch (err: any) {
    console.error('[requireAdminPortal]', err?.message || err);
    return res.status(401).json({
      success: false,
      error: 'Unable to verify administrator session.',
    });
  }
}
