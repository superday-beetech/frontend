// src/core/api/errors.ts

/**
 * Helper error murni (tanpa dependensi Axios), kompatibel dengan error mock.
 * Menangani RFC 9457, format lama (message string/array/objek), dan validasi Laravel.
 */

export interface NormalizedError {
  status: number
  code: string | null
  message: string | null
  requestId: string | null
  errors: Record<string, string> | null
}

interface ResponseLike {
  status?: number
  data?: unknown
  headers?: Record<string, unknown>
}

interface ErrorLike {
  message?: string
  code?: string
  name?: string
  userMessage?: string | null
  response?: ResponseLike
}

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null
}

/** Satu pesan per field; null jika tidak ada. */
function parseFieldErrors(raw: unknown): Record<string, string> | null {
  const result: Record<string, string> = {}
  for (const [field, value] of Object.entries(asObject(raw))) {
    const message = asText(Array.isArray(value) ? value[0] : value)
    if (message) result[field] = message
  }
  return Object.keys(result).length ? result : null
}

export function normalizeError(response?: ResponseLike): NormalizedError {
  const body = asObject(response?.data)
  // Format lama: { message: { message, errors } }
  const nested = asObject(body.message)
  const errors = parseFieldErrors(body.errors ?? nested.errors)
  const type = asText(body.type)

  const message =
    asText(body.detail) ??
    Object.values(errors ?? {})[0] ??
    (Array.isArray(body.message) ? asText(body.message.join(', ')) : asText(body.message)) ??
    asText(nested.message) ??
    asText(body.title)

  return {
    status: response?.status ?? 0,
    code: asText(body.code) ?? (type && type !== 'about:blank' ? (type.split('/').pop()?.toUpperCase() ?? null) : null),
    message,
    requestId: asText(response?.headers?.['x-request-id']) ?? asText(body.request_id),
    errors,
  }
}

function asErrorLike(error: unknown): ErrorLike {
  return asObject(error) as ErrorLike
}

export function getErrorStatus(error: unknown): number | undefined {
  return asErrorLike(error).response?.status
}

/** Prioritas: userMessage → respons backend → error.message (tanpa respons) → fallback. */
export function getApiErrorMessage(error: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  const e = asErrorLike(error)
  if (e.userMessage) return e.userMessage
  if (e.response) return normalizeError(e.response).message ?? fallback
  return asText(e.message) ?? fallback
}

/** Error per-field (422); objek kosong jika tidak ada. */
export function getFieldErrors(error: unknown): Record<string, string> {
  return normalizeError(asErrorLike(error).response).errors ?? {}
}

/** Request dibatalkan (AbortController / navigasi). */
export function isCancelledError(error: unknown): boolean {
  const e = asErrorLike(error)
  return e.code === 'ERR_CANCELED' || e.name === 'CanceledError'
}
