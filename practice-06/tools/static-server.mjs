import http from "node:http";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const port = Number(process.argv[2] ?? 5506);

const allowed = new Set([
    "index.html",
    "checks.html",
    "styles.css",
    "src/api-client.js",
    "src/task-api.js",
    "src/form-validation.js",
    "src/task-view.js",
    "src/app-controller.js",
    "src/dom-app.js",
    "src/main.js",
    "src/variant.js",
    "checks/browser.checks.js",
]);

const types = new Map([
    [".html", "text/html; charset=utf-8"],
    [".js", "text/javascript; charset=utf-8"],
    [".css", "text/css; charset=utf-8"],
]);

const server = http.createServer(async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { Allow: "GET, HEAD" });
        res.end("Method not allowed");
        return;
    }

    try {
        const url = new URL(req.url, `http://127.0.0.1:${port}`);
        const name = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));

        if (
            name.includes("\\") ||
            name.split("/").some((part) => part.startsWith(".")) ||
            !allowed.has(name)
        ) {
            res.writeHead(404);
            res.end("Not found");
            return;
        }

        const filename = await realpath(path.join(root, name));
        const relative = path.relative(root, filename);

        if (relative.startsWith("..") || path.isAbsolute(relative)) {
            res.writeHead(403);
            res.end("Forbidden");
            return;
        }

        const content = await readFile(filename);
        res.writeHead(200, {
            "Content-Type": types.get(path.extname(filename)),
            "Content-Length": content.length,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        });
        res.end(req.method === "HEAD" ? undefined : content);
    } catch (e) {
        res.writeHead(e.code === "ENOENT" ? 404 : 500);
        res.end(e.code === "ENOENT" ? "Not found" : "Internal server error");
    }
});

server.listen(port, "127.0.0.1", () => {
    console.log(`Браузерное приложение ПР6: http://127.0.0.1:${port}/`);
});