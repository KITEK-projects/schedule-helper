export type ApiErrorCode = 'network' | 'timeout' | 'http' | 'parse'

export class ApiError extends Error {
  status?: number
  code: ApiErrorCode

  constructor(message: string, code: ApiErrorCode, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

const REQUEST_TIMEOUT_MS = 15_000

export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...init.headers,
      },
    })

    if (!response.ok) {
      throw new ApiError(
        `Сервер вернул ошибку ${response.status}`,
        'http',
        response.status,
      )
    }

    try {
      return (await response.json()) as T
    } catch {
      throw new ApiError('Не удалось прочитать ответ сервера', 'parse')
    }
  } catch (error) {
    if (error instanceof ApiError) throw error

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('Сервер не ответил вовремя', 'timeout')
    }

    throw new ApiError('Не удалось подключиться к серверу', 'network')
  } finally {
    clearTimeout(timeout)
  }
}
