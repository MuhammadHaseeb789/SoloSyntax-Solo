/**
 * Frontend API middleware pipeline.
 *
 *   request  -> [request interceptors]  -> transport (mock | http) -> [response interceptors] -> caller
 *                auth header, request-id,                             error normalisation,
 *                idempotency key, timeout                             401 -> logout, retry (GET)
 */
export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export interface ApiRequest {
  method: HttpMethod
  path: string
  body?: unknown
  headers: Record<string, string>
  query?: Record<string, string | number | undefined>
  signal?: AbortSignal
  /** internal: retry counter */
  attempt?: number
}

export interface ApiResponse<T = unknown> {
  status: number
  data: T
  headers: Record<string, string>
}

export class ApiError extends Error {
  status: number
  code: string
  details?: Record<string, string>
  requestId?: string
  constructor(status: number, code: string, message: string, details?: Record<string, string>, requestId?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.requestId = requestId
  }
  get isNetwork() { return this.status === 0 }
  get isAuth() { return this.status === 401 }
  get isForbidden() { return this.status === 403 }
}

export type Transport = (req: ApiRequest) => Promise<ApiResponse>
export type RequestInterceptor = (req: ApiRequest) => ApiRequest | Promise<ApiRequest>
export type ResponseErrorInterceptor = (err: ApiError, req: ApiRequest, retry: (r: ApiRequest) => Promise<ApiResponse>) => Promise<ApiResponse> | never

export interface ApiClientOptions {
  transport: Transport
  timeoutMs?: number
}

export function createApiClient({ transport, timeoutMs = 15_000 }: ApiClientOptions) {
  const requestInterceptors: RequestInterceptor[] = []
  const errorInterceptors: ResponseErrorInterceptor[] = []

  async function send(input: ApiRequest): Promise<ApiResponse> {
    let req: ApiRequest = { ...input, headers: { ...input.headers } }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs)
    input.signal?.addEventListener('abort', () => controller.abort(input.signal?.reason))

    try {
      // request interceptors run inside try so a rejected request (e.g. expired session) still reaches error interceptors
      for (const ic of requestInterceptors) req = await ic(req)
      return await transport({ ...req, signal: controller.signal })
    } catch (raw) {
      let err = normalizeError(raw, req.headers['X-Request-Id'])
      for (const ic of errorInterceptors) {
        try {
          return await ic(err, req, send)
        } catch (next) {
          err = normalizeError(next, req.headers['X-Request-Id'])
        }
      }
      throw err
    } finally {
      clearTimeout(timer)
    }
  }

  async function request<T>(method: HttpMethod, path: string, body?: unknown, query?: ApiRequest['query']): Promise<T> {
    const res = await send({ method, path, body, query, headers: {} })
    return res.data as T
  }

  return {
    interceptors: {
      request: { use: (fn: RequestInterceptor) => { requestInterceptors.push(fn); return () => remove(requestInterceptors, fn) } },
      error: { use: (fn: ResponseErrorInterceptor) => { errorInterceptors.push(fn); return () => remove(errorInterceptors, fn) } },
    },
    get: <T>(path: string, query?: ApiRequest['query']) => request<T>('GET', path, undefined, query),
    post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
    patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
    send,
  }
}

export type ApiClient = ReturnType<typeof createApiClient>

function remove<T>(arr: T[], item: T) {
  const i = arr.indexOf(item)
  if (i >= 0) arr.splice(i, 1)
}

export function normalizeError(raw: unknown, requestId?: string): ApiError {
  if (raw instanceof ApiError) return raw
  if (raw instanceof DOMException && (raw.name === 'TimeoutError' || raw.name === 'AbortError')) {
    return new ApiError(0, 'TIMEOUT', 'The server took too long to respond. Please retry.', undefined, requestId)
  }
  if (raw instanceof TypeError) return new ApiError(0, 'NETWORK', 'Network error - check your connection.', undefined, requestId)
  if (raw instanceof Error) return new ApiError(500, 'UNKNOWN', raw.message, undefined, requestId)
  return new ApiError(500, 'UNKNOWN', 'Unexpected error', undefined, requestId)
}

/** Real HTTP transport (Day 2 - Vercel Functions under /api). */
export function httpTransport(baseUrl: string): Transport {
  return async (req) => {
    const qs = req.query
      ? '?' + new URLSearchParams(Object.entries(req.query).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString()
      : ''
    const res = await fetch(`${baseUrl}${req.path}${qs}`, {
      method: req.method,
      headers: { 'Content-Type': 'application/json', ...req.headers },
      body: req.body === undefined ? undefined : JSON.stringify(req.body),
      signal: req.signal,
      credentials: 'same-origin',
    })
    const text = await res.text()
    const data = text ? JSON.parse(text) : null
    if (!res.ok) {
      throw new ApiError(res.status, data?.error?.code ?? 'HTTP_ERROR', data?.error?.message ?? res.statusText, data?.error?.details, res.headers.get('x-request-id') ?? undefined)
    }
    return { status: res.status, data, headers: Object.fromEntries(res.headers.entries()) }
  }
}
