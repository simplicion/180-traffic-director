import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '@workspace/db';
import { getJwtSecret } from '../config/secrets';

const db = prisma as any;

export interface AdminPrincipal {
  id: string;
  email: string;
  name: string;
  role: string;
}

export class AdminAuthService {
  static getAdminJwtSecret(): string {
    const dedicated = (process.env.ADMIN_JWT_SECRET || '').trim();
    if (dedicated) return dedicated;
    return getJwtSecret();
  }

  static hashPassword(plain: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
    return `scrypt:${salt}:${derived}`;
  }

  static verifyPassword(plain: string, storedHash: string): boolean {
    if (!plain || !storedHash || !storedHash.startsWith('scrypt:')) return false;
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, hexDigest] = parts;
    if (!salt || !hexDigest) return false;
    try {
      const expectedBuf = Buffer.from(hexDigest, 'hex');
      const actualBuf = crypto.scryptSync(plain, salt, 64);
      if (expectedBuf.length !== actualBuf.length) return false;
      return crypto.timingSafeEqual(expectedBuf, actualBuf);
    } catch {
      return false;
    }
  }

  /**
   * Idempotently ensures the super-admin account exists from environment config.
   * Never reads hardcoded credentials from source code.
   */
  static async ensureSeededAdmin(): Promise<void> {
    const email = (process.env.ADMIN_SEED_EMAIL || process.env.ADMIN_EMAIL || 'admin@180trafficdirector.pro')
      .trim()
      .toLowerCase();
    const rawPassword = (process.env.ADMIN_SEED_PASSWORD || '').trim();
    const precomputedHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();

    if (!rawPassword && !precomputedHash) {
      return;
    }

    const passwordHash = precomputedHash || this.hashPassword(rawPassword);
    const name = (process.env.ADMIN_SEED_NAME || '180 Operations Admin').trim();

    const existing = await db.adminAccount.findUnique({ where: { email } });
    if (!existing) {
      await db.adminAccount.create({
        data: {
          email,
          name,
          passwordHash,
          role: 'SUPER_ADMIN',
          isActive: true,
        },
      });
      console.log(`[AdminAuth] Bootstrapped admin account (${email}).`);
      return;
    }

    if (process.env.ADMIN_FORCE_PASSWORD_SYNC === 'true' && (rawPassword || precomputedHash)) {
      await db.adminAccount.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          isActive: true,
          failedAttempts: 0,
          lockedUntil: null,
        },
      });
    }
  }

  static async login(emailInput: string, passwordInput: string, ipAddress?: string) {
    const email = (emailInput || '').trim().toLowerCase();
    const password = String(passwordInput || '');

    if (!email || !password) {
      throw new Error('Email and password are required.');
    }

    const admin = await db.adminAccount.findUnique({ where: { email } });
    if (!admin || !admin.isActive) {
      throw new Error('Invalid administrator credentials.');
    }

    if (admin.lockedUntil && new Date(admin.lockedUntil).getTime() > Date.now()) {
      throw new Error('Account temporarily locked due to repeated failed attempts. Retry shortly.');
    }

    const valid = this.verifyPassword(password, admin.passwordHash);
    if (!valid) {
      const nextFailures = (admin.failedAttempts || 0) + 1;
      const shouldLock = nextFailures >= 8;
      await db.adminAccount.update({
        where: { id: admin.id },
        data: {
          failedAttempts: nextFailures,
          lockedUntil: shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      });
      throw new Error('Invalid administrator credentials.');
    }

    await db.adminAccount.update({
      where: { id: admin.id },
      data: {
        failedAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const token = jwt.sign(
      {
        adminId: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
        tokenType: 'ADMIN_PORTAL',
      },
      this.getAdminJwtSecret(),
      { expiresIn: '12h' }
    );

    await this.recordAudit(
      { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
      'LOGIN',
      'AdminAccount',
      admin.id,
      { role: admin.role },
      ipAddress
    );

    return {
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
        lastLoginAt: new Date().toISOString(),
      },
    };
  }

  static async recordAudit(
    admin: AdminPrincipal,
    action: string,
    targetType: string,
    targetId: string,
    details?: Record<string, any>,
    ipAddress?: string
  ) {
    try {
      await db.adminAuditLog.create({
        data: {
          adminId: admin.id,
          adminEmail: admin.email,
          action,
          targetType,
          targetId,
          details: details || {},
          ipAddress: ipAddress || null,
        },
      });
    } catch {
      // Never block operational mutation if audit append fails during schema transitions
    }
  }
}
