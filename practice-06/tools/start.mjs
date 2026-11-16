import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const apiPort = Number(process.argv[2] ?? 5505);
const webPort = Number(process.argv[3] ?? 5506);

if (apiPort === webPort) throw new Error("Порты API и веб-сервера должны различаться.");

const here = new URL("../", import.meta.url);

const api = spawn(
    process.execPath,
    [fileURLToPath(new URL("./api/server.mjs", here)), String(apiPort)],
    { stdio: "inherit" }
);

const web = spawn(
    process.execPath,
    [fileURLToPath(new URL("./tools/static-server.mjs", here)), String(webPort)],
    { stdio: "inherit" }
);

function stop() {
    api.kill("SIGINT");
    web.kill("SIGINT");
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

api.on("exit", (code) => {
    if (code && code !== 0) {
        console.error("API завершился с ошибкой.");
        stop();
        process.exitCode = code;
    }
});

web.on("exit", (code) => {
    if (code && code !== 0) {
        console.error("Статический сервер завершился с ошибкой.");
        stop();
        process.exitCode = code;
    }
});

console.log(`API: http://127.0.0.1:${apiPort}/api`);
console.log(`Приложение: http://127.0.0.1:${webPort}/`);
console.log(`Проверки: http://127.0.0.1:${webPort}/checks.html`);