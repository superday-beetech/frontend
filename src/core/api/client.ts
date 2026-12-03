import axios, { type AxiosError } from 'axios'
import { env } from '@/core/config/env'
import { normalizeError } from '@/core/api/errors'

declare module 'axios' {
  interface AxiosError {
    userMessage?: string | null
  }
}

let csrfToken: string | null = null
let csrfRequest: Promise<string> | null = null

function readMetaCsrfToken(): string | null {
  return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? null
}

async function getCsrfToken(): Promise<string> {
  const metaToken = readMetaCsrfToken()
  if (metaToken) {
    csrfToken = metaToken
    return metaToken
  }
  if (csrfToken) return csrfToken

  if (!csrfRequest) {
    csrfRequest = axios
      .get('/csrf', {
        baseURL: env.apiBaseUrl,
        withCredentials: true,
        headers: {
          Accept: 'application/json, application/problem+json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      })
      .then((response) => {
        const token = response.data?.csrf_token
        if (typeof token !== 'string' || !token) {
          throw new Error('CSRF token tidak ditemukan pada respons backend.')
        }
        csrfToken = token
        return token
      })
      .finally(() => {
        csrfRequest = null
      })
  }

  return csrfRequest
}

export const http = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  withCredentials: true,
  headers: {
    Accept: 'application/json, application/problem+json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

http.interceptors.request.use(async (config) => {
  const method = (config.method ?? 'get').toLowerCase()
  if (!['get', 'head', 'options'].includes(method)) {
    const token = await getCsrfToken()
    config.headers = config.headers ?? {}
    config.headers['X-CSRF-TOKEN'] = token
  }
  return config
})

type UnauthorizedHandler = () => void
let unauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

const AUTH_PROBE_PATHS = ['/auth/login', '/auth/me']

http.interceptors.response.use(
  (response) => {
    if (response.config.url?.includes('/auth/login')) {
      csrfToken = null
    }
    return response
  },
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response) {
      const status = error.response.status

      // 1. Tangani 401 (Unauthorized)
      if (status === 401) {
        const url = error.config?.url ?? ''
        const isAuthProbe = AUTH_PROBE_PATHS.some((path) => url.includes(path))
        if (!isAuthProbe) unauthorizedHandler?.()
      }

      // 2. Normalisasi pesan error (RFC 9457 / format lama)
      ;(error as AxiosError).userMessage = normalizeError(error.response).message
    }

    return Promise.reject(error)
  }
)

export default http
