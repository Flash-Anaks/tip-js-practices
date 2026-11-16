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
    let base;
    try {
        base = new URL(baseUrl);
    } catch {
        throw new TypeError("baseUrl должен быть абсолютным URL.");
    }

    if (!["http:", "https:"].includes(base.protocol) || base.search || base.hash) {
        throw new TypeError("Ожидается HTTP(S) URL без query и hash.");
    }

    if (typeof path !== "string" || !path.trim()) {
        throw new TypeError("path должен быть непустым.");
    }

    if (!query || typeof query !== "object" || Array.isArray(query)) {
        throw new TypeError("query должен быть объектом.");
    }

    base.pathname = `${base.pathname.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`.replace(/\/+/g, "/");

    for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== "") {
            base.searchParams.set(key, String(value));
        }
    }

    return base.toString();
}

export function createApiClient({
    baseUrl = "http://127.0.0.1:5505/api",
    fetchFn = globalThis.fetch,
    timeoutMs = 2500,
} = {}) {
    if (typeof fetchFn !== "function") {
        throw new TypeError("fetchFn должен быть функцией.");
    }
    buildUrl(baseUrl, "health");

    async function requestJson(
        path,
        { method = "GET", body, query = {}, signal, timeoutMs: limit = timeoutMs } = {}
    ) {
        const normalized = String(method).toUpperCase();
        if (!["GET", "POST", "PATCH", "DELETE"].includes(normalized)) {
            throw new TypeError("Недопустимый HTTP-метод.");
        }
        if (normalized === "GET" && body !== undefined) {
            throw new TypeError("GET не должен содержать body.");
        }

        const url = buildUrl(baseUrl, path, query);
        const timeoutSignal = AbortSignal.timeout(limit);
        const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

        const headers = { Accept: "application/json" };
        const options = { method: normalized, headers, signal: combinedSignal };

        if (body !== undefined) {
            headers["Content-Type"] = "application/json";
            options.body = JSON.stringify(body);
        }

        let response;
        try {
            response = await fetchFn(url, options);
        } catch (cause) {
            const kind = timeoutSignal.aborted ? "timeout" : signal?.aborted ? "aborted" : "network";
            throw new ApiError(
                kind === "timeout"
                    ? "Превышено время ожидания ответа."
                    : kind === "aborted"
                        ? "Запрос отменён."
                        : "Не удалось связаться с сервером.",
                { kind, url, cause }
            );
        }

        if (!(response instanceof Response)) {
            throw new ApiError("fetchFn вернула некорректный Response.", { kind: "invalid-response", url });
        }

        if (!response.ok) {
            let payload;
            try {
                payload = await response.json();
            } catch {
                payload = null;
            }
            const e = payload?.error ?? {};
            throw new ApiError(e.message || `HTTP ${response.status}`, {
                kind: "http",
                status: response.status,
                code: e.code ?? null,
                details: e.details ?? null,
                url,
            });
        }

        if (response.status === 204) return null;

        if (!(response.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
            throw new ApiError("Сервер вернул не JSON.", {
                kind: "invalid-response",
                status: response.status,
                url,
            });
        }

        try {
            return await response.json();
        } catch (cause) {
            throw new ApiError("Сервер вернул некорректный JSON.", {
                kind: "invalid-response",
                status: response.status,
                url,
                cause,
            });
        }
    }

    return { requestJson };
}