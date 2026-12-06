export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = null, url = '', kind = 'http' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
    this.kind = kind;
  }
}

export function createApiClient(baseUrl, fetchImpl = fetch) {
  async function requestJson(path, { method = 'GET', query = {}, body, signal } = {}) {
    const url = new URL(`${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        signal,
        headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      throw new ApiError('Не удалось связаться с сервером.', { kind: 'network', url: url.toString() });
    }
    if (response.status === 204) return null;
    let payload;
    try { payload = await response.json(); }
    catch { throw new ApiError('Сервер вернул некорректный JSON.', { status: response.status, code: 'INVALID_RESPONSE', url: url.toString(), kind: 'invalid-response' }); }
    if (!response.ok) {
      throw new ApiError(payload?.error?.message || `HTTP ${response.status}`, {
        status: response.status,
        code: payload?.error?.code || 'HTTP_ERROR',
        details: payload?.error?.details ?? null,
        url: url.toString(),
      });
    }
    return payload;
  }
  return { requestJson };
}
