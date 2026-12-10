export interface MetaDatasetQualityEvent {
  eventName: string;
  eventMatchQualityScore: number | null;
  eventCoveragePct: number | null;
  eventIdDedupCoveragePct: number | null;
  dataFreshness: string | null;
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
}
