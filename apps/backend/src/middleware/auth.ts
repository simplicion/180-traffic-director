import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { DeveloperApiKeyService, DeveloperApiScope } from '@workspace/traffic-director';
import { getJwtSecret } from '../config/secrets';

export interface AuthenticatedUser {
  id: string;
  userId?: string;
  sub?: string;
  email: string;
  name?: string;
  role?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  userId?: string;
}

export async function protect(req: any, res: Response, next: NextFunction) {
  try {
    // Payment webhooks use machine-to-machine cryptographic HMAC signatures, not user bearer tokens.
    // Match exact route path (never req.originalUrl.includes, which could be spoofed via query strings).
    if (
      (req.method === 'POST' && (req.path === '/billing/webhook' || req.path === '/pixel/180pay/webhook'))
    ) {
      return next();
    }

    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else if (req.query?.token) {
      token = String(req.query.token);
    }

    if (!token) {
      return res.status(401).json({ 
        success: false, 
        error: 'Authentication required. Missing Bearer token.' 
      });
    }

    // Scoped machine-to-machine API Key authentication (`td_live_...`)
    if (DeveloperApiKeyService.isApiKeyFormat(token)) {
      const apiKeyAuth = await DeveloperApiKeyService.authenticate(token);
      if (!apiKeyAuth) {
        return res.status(401).json({
          success: false,
          error: 'Invalid or revoked API key.',
        });
      }
      let apiKeyBlockedReason: string | null = null;
      try {
        const { prisma } = require('@workspace/db');
        const owner = await prisma.user.findUnique({
          where: { id: apiKeyAuth.userId },
          select: { isActive: true, deletedAt: true },
        });
        if (owner?.deletedAt) {
          apiKeyBlockedReason = 'This account has been deactivated. Contact support for assistance.';
        } else if (owner && owner.isActive === false) {
          apiKeyBlockedReason = 'This account has been suspended by an administrator.';
        }
      } catch (_) {}
      if (apiKeyBlockedReason) {
        return res.status(403).json({
          success: false,
          error: apiKeyBlockedReason,
        });
      }
      req.user = {
        id: apiKeyAuth.userId,
        userId: apiKeyAuth.userId,
        sub: apiKeyAuth.userId,
        email: '',
        name: 'API Key Client',
        role: 'api_key',
      };
      req.userId = apiKeyAuth.userId;
      req.apiKeyScopes = apiKeyAuth.scopes;
      req.authType = 'api_key';
      try {
        const { requestContext } = require('@workspace/db');
        return requestContext.run({ userId: apiKeyAuth.userId }, () => next());
      } catch (_) {
        return next();
      }
    }

    let decoded: any = null;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch (_err) {
      decoded = null;
    }

    // Only tokens signed by this backend are accepted. Unverified payloads are never trusted.
    if (!decoded || typeof decoded !== 'object' || (!decoded.id && !decoded.userId && !decoded.sub)) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid or expired authentication token.' 
      });
    }

    let userId = decoded.id || decoded.userId || decoded.sub;
    let blockedOrDeletedReason: string | null = null;

    try {
      const { prisma } = require('@workspace/db');
      const lookupWhere = decoded.email
        ? { email: { equals: decoded.email, mode: 'insensitive' } }
        : { id: userId };
      let user = await prisma.user.findFirst({ where: lookupWhere });
      if (!user) {
        const fallbackEmail = (decoded.email || '').trim() || `${userId}@180user.local`;
        try {
          user = await prisma.user.create({
            data: {
              ...(userId ? { id: String(userId) } : {}),
              email: fallbackEmail,
              name: decoded.name || '180 User',
              role: decoded.role || 'ADMIN',
            },
          });
        } catch (_createErr) {
          user = await prisma.user.findFirst({ where: lookupWhere });
        }
      }
      if (user) {
        if (user.deletedAt) {
          blockedOrDeletedReason = 'This account has been deactivated. Contact support for assistance.';
        } else if (user.isActive === false) {
          blockedOrDeletedReason = 'This account has been suspended by an administrator.';
        }
        userId = user.id;
      }
    } catch (_) {}

    if (blockedOrDeletedReason) {
      return res.status(403).json({
        success: false,
        error: blockedOrDeletedReason,
      });
    }

    req.user = {
      id: userId,
      userId,
      sub: userId,
      email: decoded.email || '',
      name: decoded.name || 'User',
      role: decoded.role || 'user'
    };

    req.userId = userId;

    if (userId) {
      try {
        const { requestContext } = require('@workspace/db');
        return requestContext.run({ userId }, () => next());
      } catch (_) {
        return next();
      }
    }

    return next();
  } catch (error: any) {
    console.error('[TrafficDirectorAuth] Token verification failed:', error.message);
    return res.status(401).json({ 
      success: false, 
      error: 'Authentication verification failure.' 
    });
  }
}

/**
 * Enforces API key scope boundaries when authenticated via `td_live_...` tokens.
 * Interactive JWT user sessions retain full dashboard access.
 */
export function requireScope(requiredScope: DeveloperApiScope) {
  return (req: any, res: Response, next: NextFunction) => {
    if (req.authType !== 'api_key') {
      return next();
    }
    const scopes: string[] = Array.isArray(req.apiKeyScopes) ? req.apiKeyScopes : [];
    if (!scopes.includes(requiredScope)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: API key is missing required scope '${requiredScope}'.`,
      });
    }
    return next();
  };
}

/**
 * Restricts sensitive account/billing/API-key/team administration routes to
 * interactive JWT sessions so compromised or scoped `td_live_` API keys cannot escalate.
 */
export function requireInteractiveSession(req: any, res: Response, next: NextFunction) {
  if (req.authType === 'api_key') {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Account administration endpoints require an interactive user session.',
    });
  }
  return next();
}
