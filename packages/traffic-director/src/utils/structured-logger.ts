import crypto from 'crypto';

export type LogLevel = 'info' | 'warn' | 'error';

export type ErrorCategory =
  | 'PROVIDER_FAILURE'
  | 'DATABASE_FAILURE'
  | 'CACHE_FAILURE'
  | 'INVALID_REQUEST'
  | 'SSRF_BLOCKED'
  | 'REDIRECT_LOOP'
  | 'AUTH_FAILURE'
  | 'INTERNAL_ERROR';

export interface StructuredLogContext {
  requestId?: string;
  linkId?: string;
  slug?: string;
  tenantId?: string;
  decisionId?: string;
  provider?: string;
  datasetVersion?: string;
  classification?: string;
  errorCategory?: ErrorCategory;
  latencyMs?: number;
  cacheHit?: boolean;
  statusCode?: number;
  [key: string]: unknown;
}

const SENSITIVE_KEY_PATTERN =
  /token|secret|password|authorization|cookie|capiToken|apiKey|privateKey|credential/i;

const MAX_REDACT_DEPTH = 6;

export function redactSensitiveFields(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (depth >= MAX_REDACT_DEPTH) {
    return '[TRUNCATED]';
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveFields(item, depth + 1));
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
    };
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitiveFields(val, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === 'string') {
    // Redact inline Bearer tokens or URL query secrets if accidentally embedded
    return value
      .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
      .replace(
        /([?&](?:token|access_token|secret|api_key|apikey|password|auth)=)[^&\s]+/gi,
        '$1[REDACTED]'
      );
  }
  return value;
}

export function generateRequestId(incomingHeader?: string | string[]): string {
  const raw = Array.isArray(incomingHeader) ? incomingHeader[0] : incomingHeader;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^[A-Za-z0-9._-]{8,64}$/.test(trimmed)) {
      return trimmed;
    }
  }
  return crypto.randomUUID();
}

export class StructuredLogger {
  private static sink: (level: LogLevel, line: string) => void = (level, line) => {
    if (level === 'error') {
      console.error(line);
    } else if (level === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  };

  /**
   * Override the log sink (primarily for unit tests). Returns a restore function.
   */
  public static setSink(customSink: (level: LogLevel, line: string) => void): () => void {
    const prev = this.sink;
    this.sink = customSink;
    return () => {
      this.sink = prev;
    };
  }

  public static emit(
    level: LogLevel,
    event: string,
    context: StructuredLogContext = {},
    message?: string
  ): Record<string, unknown> {
    const sanitized = redactSensitiveFields(context) as Record<string, unknown>;
    const payload: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      service: 'traffic-director',
      event,
      ...(message ? { message: redactSensitiveFields(message) } : {}),
      ...sanitized,
    };

    try {
      this.sink(level, JSON.stringify(payload));
    } catch {
      this.sink(
        level,
        JSON.stringify({
          timestamp: payload.timestamp,
          level,
          service: 'traffic-director',
          event,
          errorCategory: 'INTERNAL_ERROR',
        })
      );
    }
    return payload;
  }

  public static info(event: string, context: StructuredLogContext = {}, message?: string) {
    return this.emit('info', event, context, message);
  }

  /**
   * High-volume hot-path info log sampler (for `edge.evaluate` / `routing.decision` under bursts).
   * Controlled by `TD_EDGE_LOG_SAMPLE_RATE` (0..1). Defaults to 0.2 in production and 1.0 otherwise.
   * Warning/error events are never sampled out.
   */
  public static shouldSampleHotPath(): boolean {
    const raw = process.env.TD_EDGE_LOG_SAMPLE_RATE;
    let rate = process.env.NODE_ENV === 'production' ? 0.2 : 1;
    if (typeof raw === 'string' && raw.trim() !== '') {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        rate = Math.min(1, Math.max(0, parsed));
      }
    }
    if (rate >= 1) return true;
    if (rate <= 0) return false;
    return Math.random() < rate;
  }

  public static warn(event: string, context: StructuredLogContext = {}, message?: string) {
    return this.emit('warn', event, context, message);
  }

  public static error(event: string, context: StructuredLogContext = {}, message?: string) {
    return this.emit('error', event, context, message);
  }
}
