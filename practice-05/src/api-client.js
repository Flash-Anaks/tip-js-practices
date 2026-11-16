export class ApiError extends Error {
    constructor(
        message,
        {
            kind = "network",
            status = null,
            code = null,
            details = null,
            url = null,
            cause = null,
        } = {}
    ) {
        super(message, cause ? { cause } : undefined);
        this.name = "ApiError";
        this.kind = kind;
        this.status = status;
        this.code = code;
        this.details = details;
        this.url = url;
    }
}

export function buildUrl(baseUrl, path, query = {}) {
    if (typeof baseUrl !== "string") {
        throw new TypeError("baseUrl должен быть строкой.");
    }

    let base;
    try {
        base = new URL(baseUrl);
    } catch {
        throw new TypeError("baseUrl должен быть абсолютным URL.");
    }

    if (!["http:", "https:"].includes(base.protocol) || base.search || base.hash) {
        throw new TypeError("baseUrl должен быть HTTP(S)-адресом без query и hash.");
    }

    if (typeof path !== "string" || !path.trim()) {
        throw new TypeError("path должен быть непустым относительным путём.");
    }

    if (typeof query !== "object" || query === null || Array.isArray(query)) {
        throw new TypeError("query должен быть обычным объектом.");
    }

    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.replace(/^\/+/, "");
    base.pathname = `${basePath}/${relative}`.replace(/\/+/g, "/");

    for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null || value === "") continue;
        base.searchParams.set(key, String(value));
    }

    return base.toString();
}

export function createApiClient({
    baseUrl = process.env.API_URL ?? "http://127.0.0.1:5505/api",
    fetchFn = globalThis.fetch,
    timeoutMs = 2000,
} = {}) {
    if (typeof fetchFn !== "function") {
        throw new TypeError("fetchFn должен быть функцией.");
    }

    // Проверяем адрес заранее, а не во время первого запроса.
    buildUrl(baseUrl, "health");

    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
        throw new TypeError("timeoutMs должен быть положительным числом.");
    }

    async function requestJson(path, { query = {}, signal, timeoutMs: requestTimeout = timeoutMs } = {}) {
        const url = buildUrl(baseUrl, path, query);
        const timeoutSignal = AbortSignal.timeout(requestTimeout);
        const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

        let response;
        try {
            response = await fetchFn(url, {
                method: "GET",
                headers: { Accept: "application/json" },
                signal: combinedSignal,
            });
        } catch (error) {
            const kind = timeoutSignal.aborted ? "timeout" : signal?.aborted ? "aborted" : "network";
            throw new ApiError(
                kind === "timeout"
                    ? "Превышено время ожидания ответа."
                    : kind === "aborted"
                        ? "Запрос отменён."
                        : "Не удалось связаться с сервером.",
                { kind, url, cause: error }
            );
        }

        if (!(response instanceof Response)) {
            throw new ApiError("fetchFn вернула значение, не являющееся Response.", {
                kind: "invalid-response",
                url,
            });
        }

        let payload = null;
        if (!response.ok) {
            try {
                payload = await response.json();
            } catch {
                /* тело ошибки может быть не JSON */
            }
            const data = payload?.error ?? {};
            throw new ApiError(data.message || `HTTP ${response.status}`, {
                kind: "http",
                status: response.status,
                code: data.code ?? null,
                details: data.details ?? null,
                url,
            });
        }

        if (response.status === 204) return null;

        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.toLowerCase().includes("application/json")) {
            throw new ApiError("Сервер вернул ответ не в формате JSON.", {
                kind: "invalid-response",
                status: response.status,
                url,
            });
        }

        try {
            return await response.json();
        } catch (error) {
            throw new ApiError("Сервер вернул некорректный JSON.", {
                kind: "invalid-response",
                status: response.status,
                url,
                cause: error,
            });
        }
    }

    return { requestJson };
}