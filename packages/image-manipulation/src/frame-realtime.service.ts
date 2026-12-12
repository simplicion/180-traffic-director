import crypto from 'crypto';
import http from 'http';
import net from 'net';
import { FrameRevokedEvent, FrameUpdatedEvent } from './types';

export const WS_AUTH_TIMEOUT_MS = 10_000;
export const WS_CLOSE_UNAUTHORIZED = 4401;
export const WS_CLOSE_REVOKED = 4403;
export const WS_CLOSE_RATE_LIMITED = 4429;

export type WsAuthVerifier = (
  frameCode: string,
  token: string,
  ip: string
) => Promise<{ ok: boolean; code?: number; version?: number; tokenId?: string; reason?: string }>;

interface WsPeer {
  socket: net.Socket;
  frameCode: string;
  tokenId: string | null;
  ip: string;
  authed: boolean;
  closed: boolean;
  buffer: Buffer;
  fragments: Buffer[];
  fragmentBytes: number;
}

interface SsePeer {
  res: http.ServerResponse;
  frameCode: string;
  tokenId: string | null;
}

function encodeWsFrame(opcode: number, payload: Buffer): Buffer {
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function encodeWsCloseFrame(code: number, reason = ''): Buffer {
  const reasonBuf = Buffer.from(reason, 'utf8').subarray(0, 120);
  const payload = Buffer.alloc(2 + reasonBuf.length);
  payload.writeUInt16BE(code, 0);
  reasonBuf.copy(payload, 2);
  return encodeWsFrame(0x8, payload);
}

export class FrameRealtimeManager {
  private wsByFrame = new Map<string, Set<WsPeer>>();
  private sseByFrame = new Map<string, Set<SsePeer>>();
  private authFailWindows = new Map<string, number[]>();
  private verifier: WsAuthVerifier | null = null;
  private attachedServer: http.Server | null = null;

  setAuthVerifier(fn: WsAuthVerifier) {
    this.verifier = fn;
  }

  private isRateLimited(ip: string): boolean {
    const now = Date.now();
    const list = (this.authFailWindows.get(ip) || []).filter((t) => now - t < 60_000);
    this.authFailWindows.set(ip, list);
    return list.length >= 20;
  }

  private recordAuthFail(ip: string) {
    const now = Date.now();
    if (this.authFailWindows.size > 2000) {
      for (const [k, v] of this.authFailWindows.entries()) {
        const active = v.filter((t) => now - t < 60_000);
        if (active.length === 0) this.authFailWindows.delete(k);
        else this.authFailWindows.set(k, active);
      }
    }
    const list = (this.authFailWindows.get(ip) || []).filter((t) => now - t < 60_000);
    list.push(now);
    this.authFailWindows.set(ip, list);
  }

  attachToServer(server: http.Server) {
    if (this.attachedServer === server) return;
    this.attachedServer = server;

    server.on('upgrade', (req, socket: net.Socket, head) => {
      const urlPath = (req.url || '').split('?')[0];
      const match = /^\/ws\/frames\/([A-Za-z0-9_-]+)\/?$/.exec(urlPath);
      if (!match) {
        return; // Allow other upgrade handlers if any
      }

      const key = req.headers['sec-websocket-key'];
      if (!key || Array.isArray(key)) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      const accept = crypto
        .createHash('sha1')
        .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
        .digest('base64');

      socket.write(
        [
          'HTTP/1.1 101 Switching Protocols',
          'Upgrade: websocket',
          'Connection: Upgrade',
          `Sec-WebSocket-Accept: ${accept}`,
          '\r\n',
        ].join('\r\n')
      );

      const frameCode = match[1];
      const ipHeader = req.headers['x-td-visitor-ip'] || req.headers['x-forwarded-for'] || '';
      const ip = String(ipHeader).split(',')[0].trim() || socket.remoteAddress || 'unknown';

      const peer: WsPeer = {
        socket,
        frameCode,
        tokenId: null,
        ip,
        authed: false,
        closed: false,
        buffer: head && head.length > 0 ? Buffer.from(head) : Buffer.alloc(0),
        fragments: [],
        fragmentBytes: 0,
      };

      const authTimer = setTimeout(() => {
        if (!peer.authed && !peer.closed) {
          this.closePeer(peer, WS_CLOSE_UNAUTHORIZED, 'Auth timeout');
        }
      }, WS_AUTH_TIMEOUT_MS);

      const cleanup = () => {
        clearTimeout(authTimer);
        peer.closed = true;
        const set = this.wsByFrame.get(frameCode);
        if (set) {
          set.delete(peer);
          if (set.size === 0) this.wsByFrame.delete(frameCode);
        }
      };

      socket.on('close', cleanup);
      socket.on('error', cleanup);
      socket.on('data', (chunk: Buffer) => {
        if (peer.closed) return;
        if (peer.buffer.length + chunk.length > 512 * 1024) {
          this.closePeer(peer, 1009, 'Buffer overflow');
          return;
        }
        peer.buffer = Buffer.concat([peer.buffer, chunk]);
        this.drainFrames(peer, authTimer).catch(() => {
          this.closePeer(peer, WS_CLOSE_UNAUTHORIZED, 'Protocol error');
        });
      });

      if (peer.buffer.length > 0) {
        this.drainFrames(peer, authTimer).catch(() => {
          this.closePeer(peer, WS_CLOSE_UNAUTHORIZED, 'Protocol error');
        });
      }
    });
  }

  private async drainFrames(peer: WsPeer, authTimer: NodeJS.Timeout) {
    while (peer.buffer.length >= 2 && !peer.closed) {
      const b0 = peer.buffer[0];
      const b1 = peer.buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (peer.buffer.length < 4) return;
        payloadLen = peer.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (peer.buffer.length < 10) return;
        payloadLen = Number(peer.buffer.readBigUInt64BE(2));
        offset = 10;
      }

      if (payloadLen > 256 * 1024) {
        this.closePeer(peer, 1009, 'Message too large');
        return;
      }

      const maskLen = masked ? 4 : 0;
      if (peer.buffer.length < offset + maskLen + payloadLen) return;

      const maskKey = masked ? peer.buffer.subarray(offset, offset + 4) : null;
      const payload = Buffer.from(peer.buffer.subarray(offset + maskLen, offset + maskLen + payloadLen));
      peer.buffer = peer.buffer.subarray(offset + maskLen + payloadLen);

      if (maskKey) {
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= maskKey[i % 4];
        }
      }

      if (opcode === 0x8) {
        this.closePeer(peer, 1000, 'Bye');
        return;
      }
      if (opcode === 0x9) {
        this.sendRaw(peer, encodeWsFrame(0xa, payload)); // pong
        continue;
      }
      if (opcode === 0xa) {
        continue; // client pong
      }
      if (opcode === 0x1 || opcode === 0x0) {
        peer.fragmentBytes += payload.length;
        if (peer.fragmentBytes > 256 * 1024) {
          this.closePeer(peer, 1009, 'Fragmented message too large');
          return;
        }
        peer.fragments.push(payload);
        if (fin) {
          const full = Buffer.concat(peer.fragments);
          peer.fragments = [];
          peer.fragmentBytes = 0;
          await this.handleTextMessage(peer, full.toString('utf8'), authTimer);
        }
      }
    }
  }

  private async handleTextMessage(peer: WsPeer, text: string, authTimer: NodeJS.Timeout) {
    let msg: any;
    try {
      msg = JSON.parse(text);
    } catch {
      if (!peer.authed) this.closePeer(peer, WS_CLOSE_UNAUTHORIZED, 'Invalid JSON');
      return;
    }

    if (!peer.authed) {
      if (msg?.type !== 'auth' || typeof msg?.token !== 'string') {
        this.closePeer(peer, WS_CLOSE_UNAUTHORIZED, 'First message must be auth');
        return;
      }
      if (this.isRateLimited(peer.ip)) {
        this.closePeer(peer, WS_CLOSE_RATE_LIMITED, 'Too many failed attempts');
        return;
      }
      if (!this.verifier) {
        this.closePeer(peer, WS_CLOSE_UNAUTHORIZED, 'Verifier unavailable');
        return;
      }

      const res = await this.verifier(peer.frameCode, msg.token, peer.ip);
      if (!res.ok) {
        this.recordAuthFail(peer.ip);
        this.closePeer(peer, res.code || WS_CLOSE_UNAUTHORIZED, res.reason || 'Unauthorized');
        return;
      }

      clearTimeout(authTimer);
      peer.authed = true;
      peer.tokenId = res.tokenId || null;

      let set = this.wsByFrame.get(peer.frameCode);
      if (!set) {
        set = new Set();
        this.wsByFrame.set(peer.frameCode, set);
      }
      set.add(peer);
      this.sendJson(peer, { event: 'subscribed', frame_id: peer.frameCode, version: res.version || 1 });
      return;
    }

    if (msg?.type === 'ping') {
      this.sendJson(peer, { event: 'pong', ts: Date.now() });
    }
  }

  private sendRaw(peer: WsPeer, frame: Buffer) {
    if (peer.closed || peer.socket.destroyed) return;
    try {
      peer.socket.write(frame);
    } catch {
      peer.closed = true;
    }
  }

  private sendJson(peer: WsPeer, data: unknown) {
    this.sendRaw(peer, encodeWsFrame(0x1, Buffer.from(JSON.stringify(data), 'utf8')));
  }

  private closePeer(peer: WsPeer, code: number, reason: string) {
    if (peer.closed) return;
    peer.closed = true;
    try {
      if (!peer.socket.destroyed) {
        peer.socket.write(encodeWsCloseFrame(code, reason));
        peer.socket.end();
      }
    } catch {}
    const set = this.wsByFrame.get(peer.frameCode);
    if (set) {
      set.delete(peer);
      if (set.size === 0) this.wsByFrame.delete(peer.frameCode);
    }
  }

  registerSse(frameCode: string, res: http.ServerResponse, tokenId: string | null): () => void {
    const peer: SsePeer = { res, frameCode, tokenId };
    let set = this.sseByFrame.get(frameCode);
    if (!set) {
      set = new Set();
      this.sseByFrame.set(frameCode, set);
    }
    set.add(peer);
    return () => {
      const s = this.sseByFrame.get(frameCode);
      if (s) {
        s.delete(peer);
        if (s.size === 0) this.sseByFrame.delete(frameCode);
      }
    };
  }

  /**
   * Entry point for frame update broadcasts (Redis Pub/Sub seam ready).
   */
  publishUpdate(frameCode: string, event: FrameUpdatedEvent): number {
    let delivered = 0;
    const wsPeers = this.wsByFrame.get(frameCode);
    if (wsPeers) {
      for (const peer of Array.from(wsPeers)) {
        if (peer.authed && !peer.closed) {
          this.sendJson(peer, event);
          delivered++;
        }
      }
    }
    const ssePeers = this.sseByFrame.get(frameCode);
    if (ssePeers) {
      const msg = `event: image_updated\ndata: ${JSON.stringify(event)}\n\n`;
      for (const peer of Array.from(ssePeers)) {
        try {
          peer.res.write(msg);
          delivered++;
        } catch {
          ssePeers.delete(peer);
        }
      }
    }
    return delivered;
  }

  closeFrame(frameCode: string, reason = 'Frame revoked'): number {
    let closed = 0;
    const event: FrameRevokedEvent = { event: 'revoked', frame_id: frameCode, reason };
    const wsPeers = this.wsByFrame.get(frameCode);
    if (wsPeers) {
      for (const peer of Array.from(wsPeers)) {
        this.sendJson(peer, event);
        this.closePeer(peer, WS_CLOSE_REVOKED, reason);
        closed++;
      }
    }
    const ssePeers = this.sseByFrame.get(frameCode);
    if (ssePeers) {
      const msg = `event: revoked\ndata: ${JSON.stringify(event)}\n\n`;
      for (const peer of Array.from(ssePeers)) {
        try {
          peer.res.write(msg);
          peer.res.end();
        } catch {}
      }
      this.sseByFrame.delete(frameCode);
    }
    return closed;
  }

  closeTokenSockets(frameCode: string, tokenId: string, reason = 'Token revoked'): number {
    let closed = 0;
    const event: FrameRevokedEvent = { event: 'revoked', frame_id: frameCode, reason };
    const wsPeers = this.wsByFrame.get(frameCode);
    if (wsPeers) {
      for (const peer of Array.from(wsPeers)) {
        if (peer.tokenId === tokenId) {
          this.sendJson(peer, event);
          this.closePeer(peer, WS_CLOSE_REVOKED, reason);
          closed++;
        }
      }
    }
    const ssePeers = this.sseByFrame.get(frameCode);
    if (ssePeers) {
      const msg = `event: revoked\ndata: ${JSON.stringify(event)}\n\n`;
      for (const peer of Array.from(ssePeers)) {
        if (peer.tokenId === tokenId) {
          try {
            peer.res.write(msg);
            peer.res.end();
          } catch {}
          ssePeers.delete(peer);
        }
      }
    }
    return closed;
  }

  getActiveViewerCount(frameCode: string): number {
    const wsCount = this.wsByFrame.get(frameCode)?.size || 0;
    const sseCount = this.sseByFrame.get(frameCode)?.size || 0;
    return wsCount + sseCount;
  }
}

export const frameRealtimeManager = new FrameRealtimeManager();
