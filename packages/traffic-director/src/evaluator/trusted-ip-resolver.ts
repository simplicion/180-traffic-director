import crypto from 'crypto';
import { isInternalOrNonRoutableIp, isIpInCidr, parseAndNormalizeIp } from '../utils/ip-address';

export type IpTrustSource =
  | 'edge_signed'
  | 'trusted_proxy'
  | 'peer_socket'
  | 'body_eval'
  | 'synthetic'
  | 'fallback';

export interface TrustedIpResolution {
  ip: string;
  trustSource: IpTrustSource;
  trustedProxyHeaders: boolean;
  peerIp: string;
  warnings: string[];
}

const DEFAULT_LOCAL_PROXY_CIDRS = [
  '127.0.0.0/8',
  '::1/128',
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  'fc00::/7',
];

/**
 * Resolves the authoritative client IP address using an explicit proxy trust boundary.
 *
 * Security guarantees:
 * 1. Direct connections from untrusted public sockets NEVER trust client-supplied
 *    forwarding headers (X-Forwarded-For, CF-Connecting-IP, X-Real-IP, X-TD-Visitor-IP).
 * 2. Signed edge-worker requests (x-td-edge-auth HMAC) are verified with timingSafeEqual.
 * 3. Trusted proxy X-Forwarded-For chains are walked right-to-left, stripping known
 *    trusted proxy hops rather than blindly taking index 0.
 */
export class TrustedIpResolver {
  private static getConfiguredProxyCidrs(): string[] {
    const raw = (process.env.TRUSTED_PROXY_CIDRS || '').trim();
    if (!raw) return DEFAULT_LOCAL_PROXY_CIDRS;
    const configured = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return configured.length > 0 ? configured : DEFAULT_LOCAL_PROXY_CIDRS;
  }

  static isTrustedProxyIp(ip: string): boolean {
    if (!ip) return false;
    const parsed = parseAndNormalizeIp(ip);
    if (!parsed.valid) return false;
    const cidrs = this.getConfiguredProxyCidrs();
    return cidrs.some((cidr) => isIpInCidr(parsed.ip, cidr));
  }

  static verifyEdgeSignature(req: any, claimedIp: string): boolean {
    const secret = (process.env.EDGE_PROXY_SECRET || '').trim();
    if (!secret) return false;

    const headers = req?.headers || {};
    const sig = typeof headers['x-td-edge-auth'] === 'string' ? headers['x-td-edge-auth'].trim() : '';
    const tsRaw = typeof headers['x-td-edge-ts'] === 'string' ? headers['x-td-edge-ts'].trim() : '';
    if (!sig || !tsRaw) return false;

    const ts = Number(tsRaw);
    if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 120_000) {
      return false;
    }

    const host = (headers['x-forwarded-host'] || headers.host || '').toString().split(',')[0].trim();
    const payload = `${claimedIp}|${host}|${tsRaw}`;
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    if (sig.length !== expected.length) return false;
    try {
      return crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expected, 'utf8'));
    } catch {
      return false;
    }
  }

  static computeEdgeSignature(secret: string, claimedIp: string, host: string, ts: number): string {
    return crypto.createHmac('sha256', secret).update(`${claimedIp}|${host}|${ts}`).digest('hex');
  }

  private static extractFromXffChain(xffHeader: string): string {
    const parts = xffHeader
      .split(',')
      .map((s) => parseAndNormalizeIp(s))
      .filter((r) => r.valid);

    if (parts.length === 0) return '';

    // Walk right-to-left: skip trailing trusted proxy hops to resist left-most header spoofing
    for (let i = parts.length - 1; i >= 0; i--) {
      const candidate = parts[i].ip;
      if (!this.isTrustedProxyIp(candidate)) {
        return candidate;
      }
    }
    return parts[0].ip;
  }

  private static extractForwardedIpFromHeaders(headers: Record<string, any>): string {
    const priorityHeaders = [
      headers['x-td-visitor-ip'],
      headers['cf-connecting-ip'],
      headers['true-client-ip'],
      headers['x-client-ip'],
      headers['x-real-ip'],
    ];

    for (const raw of priorityHeaders) {
      if (typeof raw === 'string' && raw.trim()) {
        const parsed = parseAndNormalizeIp(raw);
        if (parsed.valid) return parsed.ip;
      }
    }

    if (typeof headers['x-forwarded-for'] === 'string' && headers['x-forwarded-for'].trim()) {
      return this.extractFromXffChain(headers['x-forwarded-for']);
    }

    return '';
  }

  static resolve(
    req: any,
    options: { allowBodyIp?: boolean } = {}
  ): TrustedIpResolution {
    const headers = req?.headers || {};
    const body = req?.body || {};
    const warnings: string[] = [];

    const hasRealSocket = Boolean(req?.socket && typeof req.socket.remoteAddress === 'string' && req.socket.remoteAddress.trim());
    const rawPeer = hasRealSocket
      ? req.socket.remoteAddress
      : (typeof req?.ip === 'string' && req.ip.trim() ? req.ip : '');
    const parsedPeer = parseAndNormalizeIp(rawPeer);
    const peerIp = parsedPeer.valid ? parsedPeer.ip : '';

    // 1. Check explicit edge-worker HMAC signature if configured
    const claimedEdgeIpRaw =
      (typeof headers['x-td-visitor-ip'] === 'string' && headers['x-td-visitor-ip'].trim()) ||
      (typeof headers['cf-connecting-ip'] === 'string' && headers['cf-connecting-ip'].trim()) ||
      '';
    const parsedClaimedEdge = parseAndNormalizeIp(claimedEdgeIpRaw);
    if (parsedClaimedEdge.valid && this.verifyEdgeSignature(req, parsedClaimedEdge.ip)) {
      return {
        ip: parsedClaimedEdge.ip,
        trustSource: 'edge_signed',
        trustedProxyHeaders: true,
        peerIp,
        warnings,
      };
    }

    // 2. Server-to-server /evaluate/:slug body.clientIp / body.ip (when explicitly allowed by caller)
    if (options.allowBodyIp) {
      const bodyIpRaw =
        (typeof body.clientIp === 'string' && body.clientIp.trim()) ||
        (typeof body.ip === 'string' && body.ip.trim()) ||
        '';
      if (bodyIpRaw) {
        const parsedBodyIp = parseAndNormalizeIp(bodyIpRaw);
        if (parsedBodyIp.valid) {
          return {
            ip: parsedBodyIp.ip,
            trustSource: 'body_eval',
            trustedProxyHeaders: !hasRealSocket || this.isTrustedProxyIp(peerIp),
            peerIp,
            warnings,
          };
        }
        warnings.push('Ignored malformed body IP');
      }
    }

    // 3. Real HTTP socket present: enforce trusted proxy boundary
    if (hasRealSocket) {
      const peerIsTrustedProxy = this.isTrustedProxyIp(peerIp);
      const edgeSecretRequired = Boolean((process.env.EDGE_PROXY_SECRET || '').trim()) && process.env.STRICT_EDGE_PROXY_AUTH === 'true';

      if (peerIsTrustedProxy && !edgeSecretRequired) {
        const forwarded = this.extractForwardedIpFromHeaders(headers);
        if (forwarded) {
          return {
            ip: forwarded,
            trustSource: 'trusted_proxy',
            trustedProxyHeaders: true,
            peerIp,
            warnings,
          };
        }
      } else if (!peerIsTrustedProxy) {
        // Untrusted public peer: discard forwarded IP headers to prevent IP/geo/ASN spoofing
        if (
          headers['x-forwarded-for'] ||
          headers['cf-connecting-ip'] ||
          headers['x-real-ip'] ||
          headers['x-td-visitor-ip']
        ) {
          warnings.push('Ignored untrusted forwarding headers from non-proxy peer');
        }
      }

      if (peerIp) {
        return {
          ip: peerIp,
          trustSource: 'peer_socket',
          trustedProxyHeaders: peerIsTrustedProxy,
          peerIp,
          warnings,
        };
      }
    }

    // 4. Synthetic/unit-test request object (no real socket attached)
    const headerIp = this.extractForwardedIpFromHeaders(headers);
    if (headerIp) {
      return {
        ip: headerIp,
        trustSource: 'synthetic',
        trustedProxyHeaders: true,
        peerIp,
        warnings,
      };
    }

    if (peerIp) {
      return {
        ip: peerIp,
        trustSource: isInternalOrNonRoutableIp(peerIp) ? 'synthetic' : 'peer_socket',
        trustedProxyHeaders: true,
        peerIp,
        warnings,
      };
    }

    return {
      ip: '127.0.0.1',
      trustSource: 'fallback',
      trustedProxyHeaders: !hasRealSocket,
      peerIp,
      warnings: ['No client IP resolved; defaulted to loopback'],
    };
  }
}
