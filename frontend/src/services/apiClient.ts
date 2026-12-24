import type { z } from 'zod';
import { ApiErrorBodySchema, createApiEnvelopeSchema } from '@/contracts';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

const DEFAULT_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq);
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1));
    }
  }
  return null;
}

export async function apiRequest<TData>(
  path: string,
  dataSchema: z.ZodType<TData>,
  options: RequestOptions = {},
): Promise<{ data: TData; meta?: Record<string, unknown> }> {
  const { method = 'GET', body, headers = {}, signal, timeoutMs = 10_000 } = options;

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${DEFAULT_BASE_URL.replace(/\/$/, '')}${normalizedPath}`;
  const isMutating = method !== 'GET';
  const xsrfToken = isMutating ? readCookie('XSRF-TOKEN') : null;

  try {
    const response = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(xsrfToken ? { 'X-XSRF-TOKEN': xsrfToken } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsedJson: unknown = null;
    if (rawText.length > 0) {
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new ApiClientError(
          'Server returned an invalid JSON response.',
          response.status,
          'INVALID_JSON',
        );
      }
    }

    if (!response.ok) {
      const errorCandidate =
        typeof parsedJson === 'object' && parsedJson !== null && 'error' in parsedJson
          ? ApiErrorBodySchema.safeParse((parsedJson as { error: unknown }).error)
          : null;

      if (errorCandidate?.success) {
        throw new ApiClientError(
          errorCandidate.data.message,
          response.status,
          errorCandidate.data.code,
          errorCandidate.data.details,
        );
      }

      throw new ApiClientError(
        `Request failed with status ${response.status}.`,
        response.status,
        'HTTP_ERROR',
      );
    }

    const envelopeSchema = createApiEnvelopeSchema(dataSchema);
    const validated = envelopeSchema.safeParse(parsedJson);

    if (!validated.success) {
      if (import.meta.env.DEV) {
        console.error(`[apiClient] Contract mismatch on ${method} ${url}:`, validated.error.issues);
      }
      throw new ApiClientError(
        'Something unexpected came back from the server. Please refresh and try again.',
        response.status,
        'CONTRACT_MISMATCH',
      );
    }

    const parsedEnvelope = validated.data as { data: TData; meta?: Record<string, unknown> };

    return {
      data: parsedEnvelope.data,
      meta: parsedEnvelope.meta,
    };
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError('Request timed out or was cancelled.', 0, 'REQUEST_ABORTED');
    }
    throw new ApiClientError(
      err instanceof Error ? err.message : 'Network error communicating with server.',
      0,
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeoutHandle);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
