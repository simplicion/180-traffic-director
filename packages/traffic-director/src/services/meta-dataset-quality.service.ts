export interface MetaDatasetQualityEvent {
  eventName: string;
  eventMatchQualityScore: number | null;
  eventCoveragePct: number | null;
  eventIdDedupCoveragePct: number | null;
  dataFreshness: string | null;
}

export interface MetaPixelEventStat {
  eventName: string;
  count: number;
}

export interface MetaPixelStatsResult {
  status: 'available' | 'unavailable';
  apiVersion: string;
  fetchedAt: string;
  events: MetaPixelEventStat[];
  totalEvents: number;
  error?: string;
}

export interface MetaDatasetQualityResult {
  status: 'available' | 'unavailable';
  apiVersion: string;
  fetchedAt: string;
  events: MetaDatasetQualityEvent[];
  error?: string;
  errorCode?: number;
}

const DATASET_QUALITY_FIELDS =
  'web{event_name,event_match_quality{composite_score},event_coverage{percentage},dedupe_key_feedback{dedupe_key,overall_browser_coverage_from_dedupe_key{percentage}},data_freshness{upload_frequency}}';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export class MetaDatasetQualityService {
  private static readonly GRAPH_API_HOST = 'https://graph.facebook.com';
  private static readonly REQUEST_TIMEOUT_MS = 5000;

  static async getDatasetQuality(
    datasetId: string,
    accessToken: string
  ): Promise<MetaDatasetQualityResult> {
    const apiVersion = process.env.META_DATASET_QUALITY_API_VERSION || 'v27.0';
    const fetchedAt = new Date().toISOString();
    const unavailable = (error: string, errorCode?: number): MetaDatasetQualityResult => ({
      status: 'unavailable',
      apiVersion,
      fetchedAt,
      events: [],
      error,
      ...(errorCode !== undefined ? { errorCode } : {})
    });

    if (!/^v\d+\.\d+$/.test(apiVersion)) {
      return unavailable('META_DATASET_QUALITY_API_VERSION must use the format vNN.0.');
    }

    if (!/^\d+$/.test(datasetId) || !accessToken) {
      return unavailable('A numeric Meta dataset ID and configured access token are required.');
    }

    const url = new URL(`${this.GRAPH_API_HOST}/${apiVersion}/dataset_quality`);
    url.searchParams.set('dataset_id', datasetId);
    url.searchParams.set('fields', DATASET_QUALITY_FIELDS);
    url.searchParams.set('access_token', accessToken);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      const body = asRecord(await response.json().catch(() => null));

      if (!response.ok) {
        const graphError = asRecord(body?.error);
        const errorCode = typeof graphError?.code === 'number' ? graphError.code : undefined;
        const error = errorCode === 10 || errorCode === 200
          ? 'Meta denied Dataset Quality access. Check dataset access and the required Meta app permissions.'
          : errorCode === 190
            ? 'Meta rejected the configured access token. Verify that it is valid and has access to this dataset.'
            : `Meta Dataset Quality request failed${errorCode ? ` (error ${errorCode})` : ` (HTTP ${response.status})`}.`;
        return unavailable(error, errorCode);
      }

      if (!Array.isArray(body?.web)) {
        return unavailable('Meta returned an unexpected Dataset Quality response.');
      }

      const events = (body.web as unknown[])
        .map(asRecord)
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry.event_name === 'string'))
        .map((entry): MetaDatasetQualityEvent => {
          const dedupFeedback = entry.dedupe_key_feedback ?? entry.dedup_key_feedback;
          const eventIdFeedback = Array.isArray(dedupFeedback)
            ? dedupFeedback.map(asRecord).find(
                item => item?.dedupe_key === 'event_id' || item?.dedupe_key === 'eventID'
              )
            : undefined;
          const matchQuality = asRecord(entry.event_match_quality);
          const eventCoverage = asRecord(entry.event_coverage);
          const freshness = asRecord(entry.data_freshness);
          const eventIdCoverage = asRecord(eventIdFeedback?.overall_browser_coverage_from_dedupe_key);

          return {
            eventName: entry.event_name as string,
            eventMatchQualityScore: this.numericValue(matchQuality?.composite_score),
            eventCoveragePct: this.numericValue(eventCoverage?.percentage),
            eventIdDedupCoveragePct: this.numericValue(eventIdCoverage?.percentage),
            dataFreshness: typeof freshness?.upload_frequency === 'string'
              ? freshness.upload_frequency
              : null
          };
        });

      return { status: 'available', apiVersion, fetchedAt, events };
    } catch (error: unknown) {
      const isAbort = typeof error === 'object'
        && error !== null
        && 'name' in error
        && error.name === 'AbortError';
      const message = isAbort
        ? 'Meta Dataset Quality request timed out.'
        : 'Meta Dataset Quality could not be reached.';
      return unavailable(message);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private static numericValue(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }

  static async getPixelEventStats(
    datasetId: string,
    accessToken: string,
    days = 30
  ): Promise<MetaPixelStatsResult> {
    const apiVersion = process.env.META_API_VERSION || 'v22.0';
    const fetchedAt = new Date().toISOString();
    const unavailable = (error: string): MetaPixelStatsResult => ({
      status: 'unavailable',
      apiVersion,
      fetchedAt,
      events: [],
      totalEvents: 0,
      error
    });

    if (!/^\d+$/.test(datasetId) || !accessToken) {
      return unavailable('A numeric Meta dataset ID and configured access token are required.');
    }

    const endUnix = Math.floor(Date.now() / 1000);
    const startUnix = endUnix - Math.max(1, days) * 24 * 60 * 60;
    const url = new URL(`${this.GRAPH_API_HOST}/${apiVersion}/${datasetId}/stats`);
    url.searchParams.set('aggregation', 'event');
    url.searchParams.set('start_time', String(startUnix));
    url.searchParams.set('end_time', String(endUnix));
    url.searchParams.set('access_token', accessToken);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      const body = asRecord(await response.json().catch(() => null));
      if (!response.ok) {
        const graphError = asRecord(body?.error);
        const msg = typeof graphError?.message === 'string'
          ? graphError.message
          : `Meta Pixel stats request failed (HTTP ${response.status}).`;
        return unavailable(msg);
      }

      const counts = new Map<string, number>();
      const buckets = Array.isArray(body?.data) ? body.data : [];
      for (const bucket of buckets) {
        const bRec = asRecord(bucket);
        if (!bRec) continue;
        const inner = Array.isArray(bRec.data) ? bRec.data : [bRec];
        for (const item of inner) {
          const itemRec = asRecord(item);
          if (!itemRec) continue;
          const evName = typeof itemRec.value === 'string'
            ? itemRec.value
            : typeof itemRec.event === 'string'
              ? itemRec.event
              : null;
          const cnt = typeof itemRec.count === 'number'
            ? itemRec.count
            : Number(itemRec.count || 0);
          if (evName && Number.isFinite(cnt) && cnt > 0) {
            counts.set(evName, (counts.get(evName) || 0) + cnt);
          }
        }
      }

      const events = [...counts.entries()]
        .map(([eventName, count]) => ({ eventName, count }))
        .sort((a, b) => b.count - a.count);
      const totalEvents = events.reduce((sum, ev) => sum + ev.count, 0);

      return {
        status: 'available',
        apiVersion,
        fetchedAt,
        events,
        totalEvents
      };
    } catch {
      return unavailable('Meta Pixel stats request timed out or could not be reached.');
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
