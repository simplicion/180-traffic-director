import { validateCidr, parseAndNormalizeIp } from '../utils/ip-address';

export type DatasetStatus = 'active' | 'degraded' | 'failed';

export interface DatasetSnapshot<T = unknown> {
  datasetKey: string;
  version: string;
  source: string;
  loadedAt: string;
  recordCount: number;
  duplicateCount: number;
  invalidCount: number;
  status: DatasetStatus;
  lastError?: string;
  data: T;
}

export interface DatasetHealthSummary {
  datasetKey: string;
  version: string;
  source: string;
  loadedAt: string;
  recordCount: number;
  duplicateCount: number;
  invalidCount: number;
  status: DatasetStatus;
  lastError?: string;
  hasPreviousSnapshot: boolean;
}

export interface PrefixDatasetPayload {
  cidrs: string[];
  asns: number[];
}

/**
 * Manages versioned network intelligence datasets with prefix validation,
 * duplicate detection, last-known-good retention on failed imports, and rollback.
 */
export class DatasetManagerService {
  private static currentSnapshots = new Map<string, DatasetSnapshot<any>>();
  private static previousSnapshots = new Map<string, DatasetSnapshot<any>>();

  static registerMetadata(meta: Omit<DatasetSnapshot<null>, 'data'>): DatasetSnapshot<null> {
    const prev = this.currentSnapshots.get(meta.datasetKey);
    if (prev && prev.status === 'active') {
      this.previousSnapshots.set(meta.datasetKey, prev);
    }
    const snap: DatasetSnapshot<null> = { ...meta, data: null };
    this.currentSnapshots.set(meta.datasetKey, snap);
    return snap;
  }

  /**
   * Validates and loads a prefix/ASN dataset snapshot.
   * Preserves the previous active snapshot and records failure metadata if validation fails.
   */
  static loadPrefixDataset(params: {
    datasetKey: string;
    version: string;
    source: string;
    cidrs: string[];
    asns?: number[];
    strict?: boolean;
  }): { success: boolean; snapshot: DatasetSnapshot<PrefixDatasetPayload>; error?: string } {
    const { datasetKey, version, source, cidrs, asns = [], strict = false } = params;
    const seenCidrs = new Set<string>();
    const validCidrs: string[] = [];
    let duplicateCount = 0;
    let invalidCount = 0;

    for (const raw of cidrs) {
      const check = validateCidr(raw);
      if (!check.valid || !check.normalized) {
        invalidCount++;
        continue;
      }
      if (seenCidrs.has(check.normalized)) {
        duplicateCount++;
        continue;
      }
      seenCidrs.add(check.normalized);
      validCidrs.push(check.normalized);
    }

    const seenAsns = new Set<number>();
    const validAsns: number[] = [];
    for (const rawAsn of asns) {
      const num = Number(rawAsn);
      if (!Number.isInteger(num) || num <= 0 || num > 4294967295) {
        invalidCount++;
        continue;
      }
      if (seenAsns.has(num)) {
        duplicateCount++;
        continue;
      }
      seenAsns.add(num);
      validAsns.push(num);
    }

    if (strict && invalidCount > 0) {
      const existing = this.currentSnapshots.get(datasetKey) as DatasetSnapshot<PrefixDatasetPayload> | undefined;
      if (existing) {
        const degraded: DatasetSnapshot<PrefixDatasetPayload> = {
          ...existing,
          status: 'degraded',
          lastError: `Rejected dataset ${version}: ${invalidCount} invalid entries`,
        };
        this.currentSnapshots.set(datasetKey, degraded);
        return { success: false, snapshot: degraded, error: degraded.lastError };
      }

      const failedSnap: DatasetSnapshot<PrefixDatasetPayload> = {
        datasetKey,
        version,
        source,
        loadedAt: new Date().toISOString(),
        recordCount: 0,
        duplicateCount,
        invalidCount,
        status: 'failed',
        lastError: `Dataset validation failed with ${invalidCount} invalid entries`,
        data: { cidrs: [], asns: [] },
      };
      this.currentSnapshots.set(datasetKey, failedSnap);
      return { success: false, snapshot: failedSnap, error: failedSnap.lastError };
    }

    const prev = this.currentSnapshots.get(datasetKey);
    if (prev && prev.status !== 'failed') {
      this.previousSnapshots.set(datasetKey, prev);
    }

    const snapshot: DatasetSnapshot<PrefixDatasetPayload> = {
      datasetKey,
      version,
      source,
      loadedAt: new Date().toISOString(),
      recordCount: validCidrs.length + validAsns.length,
      duplicateCount,
      invalidCount,
      status: invalidCount > 0 ? 'degraded' : 'active',
      ...(invalidCount > 0 ? { lastError: `${invalidCount} invalid entries skipped` } : {}),
      data: { cidrs: validCidrs, asns: validAsns },
    };
    this.currentSnapshots.set(datasetKey, snapshot);
    return { success: true, snapshot };
  }

  /**
   * Validates and stores an IP set dataset (e.g. Tor exit list) with minimum-size protection.
   */
  static loadIpSetDataset(params: {
    datasetKey: string;
    version: string;
    source: string;
    ips: string[];
    minRequiredCount?: number;
  }): { success: boolean; snapshot: DatasetSnapshot<Set<string>>; error?: string } {
    const { datasetKey, version, source, ips, minRequiredCount = 1 } = params;
    const validSet = new Set<string>();
    let duplicateCount = 0;
    let invalidCount = 0;

    for (const raw of ips) {
      const parsed = parseAndNormalizeIp(raw);
      if (!parsed.valid) {
        invalidCount++;
        continue;
      }
      if (validSet.has(parsed.ip)) {
        duplicateCount++;
        continue;
      }
      validSet.add(parsed.ip);
    }

    if (validSet.size < minRequiredCount) {
      const existing = this.currentSnapshots.get(datasetKey) as DatasetSnapshot<Set<string>> | undefined;
      const errMsg = `Imported IP set count (${validSet.size}) below minimum threshold (${minRequiredCount})`;
      if (existing) {
        const preserved: DatasetSnapshot<Set<string>> = {
          ...existing,
          status: 'degraded',
          lastError: errMsg,
        };
        this.currentSnapshots.set(datasetKey, preserved);
        return { success: false, snapshot: preserved, error: errMsg };
      }
      const failed: DatasetSnapshot<Set<string>> = {
        datasetKey,
        version,
        source,
        loadedAt: new Date().toISOString(),
        recordCount: validSet.size,
        duplicateCount,
        invalidCount,
        status: 'failed',
        lastError: errMsg,
        data: validSet,
      };
      this.currentSnapshots.set(datasetKey, failed);
      return { success: false, snapshot: failed, error: errMsg };
    }

    const prev = this.currentSnapshots.get(datasetKey);
    if (prev && prev.status !== 'failed') {
      this.previousSnapshots.set(datasetKey, prev);
    }

    const snap: DatasetSnapshot<Set<string>> = {
      datasetKey,
      version,
      source,
      loadedAt: new Date().toISOString(),
      recordCount: validSet.size,
      duplicateCount,
      invalidCount,
      status: 'active',
      data: validSet,
    };
    this.currentSnapshots.set(datasetKey, snap);
    return { success: true, snapshot: snap };
  }

  static getSnapshot<T = unknown>(datasetKey: string): DatasetSnapshot<T> | undefined {
    return this.currentSnapshots.get(datasetKey);
  }

  static rollbackDataset(datasetKey: string): { success: boolean; snapshot?: DatasetSnapshot<any> } {
    const prev = this.previousSnapshots.get(datasetKey);
    if (!prev) {
      return { success: false };
    }
    this.currentSnapshots.set(datasetKey, { ...prev });
    this.previousSnapshots.delete(datasetKey);
    return { success: true, snapshot: prev };
  }

  static getHealthReport(): DatasetHealthSummary[] {
    const out: DatasetHealthSummary[] = [];
    for (const [key, snap] of this.currentSnapshots.entries()) {
      out.push({
        datasetKey: key,
        version: snap.version,
        source: snap.source,
        loadedAt: snap.loadedAt,
        recordCount: snap.recordCount,
        duplicateCount: snap.duplicateCount,
        invalidCount: snap.invalidCount,
        status: snap.status,
        lastError: snap.lastError,
        hasPreviousSnapshot: this.previousSnapshots.has(key),
      });
    }
    return out;
  }

  static clearAllForTests(): void {
    this.currentSnapshots.clear();
    this.previousSnapshots.clear();
  }
}
