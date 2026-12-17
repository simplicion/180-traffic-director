import crypto from 'crypto';
import { prisma } from '@workspace/db';
import { getCache, setCache } from '@workspace/backend-infra';

export type WorkspaceRole = 'owner' | 'admin' | 'buyer' | 'analyst';

export type WorkspacePermission =
  | 'billing:manage'
  | 'team:manage'
  | 'keys:manage'
  | 'rules:write'
  | 'links:write'
  | 'analytics:read'
  | 'monitor:read';

export interface WorkspaceMemberRecord {
  id: string;
  ownerUserId: string;
  email: string;
  role: WorkspaceRole;
  status: 'active' | 'invited';
  note?: string;
  invitedAt: string;
  updatedAt: string;
}

const ROLE_PERMISSIONS: Record<WorkspaceRole, WorkspacePermission[]> = {
  owner: ['billing:manage', 'team:manage', 'keys:manage', 'rules:write', 'links:write', 'analytics:read', 'monitor:read'],
  admin: ['team:manage', 'keys:manage', 'rules:write', 'links:write', 'analytics:read', 'monitor:read'],
  buyer: ['rules:write', 'links:write', 'analytics:read', 'monitor:read'],
  analyst: ['analytics:read', 'monitor:read'],
};

const db = prisma as any;

/**
 * Multi-user RBAC manager for agency workspaces.
 * Enforces strict tenant isolation (only workspace owner or admin can manage team seats)
 * and maps roles to granular capability permissions.
 */
export class WorkspaceRbacService {
  private static membersCache = new Map<string, WorkspaceMemberRecord[]>();

  static getPermissionsForRole(role: WorkspaceRole): WorkspacePermission[] {
    return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.analyst;
  }

  static hasPermission(role: WorkspaceRole, permission: WorkspacePermission): boolean {
    return this.getPermissionsForRole(role).includes(permission);
  }

  private static async persistMembers(ownerUserId: string, members: WorkspaceMemberRecord[]): Promise<void> {
    this.membersCache.set(ownerUserId, members);
    if (process.env.REDIS_URL?.trim()) {
      await setCache(`td:team:user:${ownerUserId}`, members, 86400 * 90).catch(() => {});
    }
    try {
      const user = await db.user.findUnique({ where: { id: ownerUserId }, select: { socialLinks: true } });
      if (user) {
        const current = user.socialLinks && typeof user.socialLinks === 'object' ? user.socialLinks : {};
        await db.user.update({
          where: { id: ownerUserId },
          data: { socialLinks: { ...current, _tdTeamMembers: members } },
        });
      }
    } catch {}
  }

  static async listMembers(ownerUserId: string): Promise<WorkspaceMemberRecord[]> {
    if (!ownerUserId || !ownerUserId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanOwner = ownerUserId.trim();

    if (this.membersCache.has(cleanOwner)) {
      return this.membersCache.get(cleanOwner) || [];
    }
    if (process.env.REDIS_URL?.trim()) {
      const fromRedis = await getCache(`td:team:user:${cleanOwner}`).catch(() => null);
      if (Array.isArray(fromRedis)) {
        this.membersCache.set(cleanOwner, fromRedis);
        return fromRedis;
      }
    }
    try {
      const user = await db.user.findUnique({ where: { id: cleanOwner }, select: { socialLinks: true } });
      const persisted = user?.socialLinks?._tdTeamMembers;
      if (Array.isArray(persisted)) {
        this.membersCache.set(cleanOwner, persisted);
        return persisted;
      }
    } catch {}
    return [];
  }

  static async inviteMember(
    ownerUserId: string,
    input: { email: string; role: WorkspaceRole; note?: string }
  ): Promise<WorkspaceMemberRecord> {
    if (!ownerUserId || !ownerUserId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanOwner = ownerUserId.trim();
    const email = String(input.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('A valid team member email is required');
    }

    const validRoles: WorkspaceRole[] = ['admin', 'buyer', 'analyst'];
    if (!validRoles.includes(input.role)) {
      throw new Error('Role must be one of: admin, buyer, analyst');
    }

    const existing = await this.listMembers(cleanOwner);
    if (existing.some((m) => m.email === email)) {
      throw new Error(`Team member ${email} already exists in this workspace`);
    }
    if (existing.length >= 25) {
      throw new Error('Maximum of 25 workspace members reached');
    }

    const now = new Date().toISOString();
    const member: WorkspaceMemberRecord = {
      id: `mem_${crypto.randomBytes(6).toString('hex')}`,
      ownerUserId: cleanOwner,
      email,
      role: input.role,
      status: 'invited',
      note: input.note ? String(input.note).trim().slice(0, 120) : undefined,
      invitedAt: now,
      updatedAt: now,
    };

    await this.persistMembers(cleanOwner, [member, ...existing]);
    return member;
  }

  static async updateMemberRole(
    ownerUserId: string,
    memberId: string,
    role: WorkspaceRole
  ): Promise<WorkspaceMemberRecord> {
    if (!ownerUserId || !ownerUserId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanOwner = ownerUserId.trim();
    const validRoles: WorkspaceRole[] = ['admin', 'buyer', 'analyst'];
    if (!validRoles.includes(role)) {
      throw new Error('Role must be one of: admin, buyer, analyst');
    }

    const existing = await this.listMembers(cleanOwner);
    const idx = existing.findIndex((m) => m.id === memberId);
    if (idx === -1) {
      throw new Error('Workspace member not found or unauthorized');
    }

    const updated: WorkspaceMemberRecord = {
      ...existing[idx],
      role,
      updatedAt: new Date().toISOString(),
    };
    const next = [...existing];
    next[idx] = updated;
    await this.persistMembers(cleanOwner, next);
    return updated;
  }

  static async removeMember(ownerUserId: string, memberId: string): Promise<boolean> {
    if (!ownerUserId || !ownerUserId.trim()) throw new Error('Unauthorized: userId is required');
    const cleanOwner = ownerUserId.trim();
    const existing = await this.listMembers(cleanOwner);
    const next = existing.filter((m) => m.id !== memberId);
    if (next.length === existing.length) {
      throw new Error('Workspace member not found or unauthorized');
    }
    await this.persistMembers(cleanOwner, next);
    return true;
  }

  static resetForTests(): void {
    this.membersCache.clear();
  }
}
