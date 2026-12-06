import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const port = 5618;
const child = spawn(process.execPath, ['api/server.mjs', String(port)], { cwd: new URL('..', import.meta.url), stdio: 'ignore' });

async function waitForServer() {
  const started = Date.now();
  while (Date.now() - started < 5000) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (response.ok) return;
    } catch { /* сервер ещё запускается */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('API не запустился за 5 секунд.');
}

try {
  await waitForServer();
  const health = await fetch(`http://127.0.0.1:${port}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { data: { status: 'ok' } });

  const response = await fetch(`http://127.0.0.1:${port}/api/tasks?completed=true`);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.ok(payload.data.length > 0);
  assert.ok(payload.data.every((task) => task.completed === true));
  console.log('ПР8 API: 2 проверки пройдены. GET completed=true вернул только завершённые задачи.');
} finally {
  child.kill('SIGTERM');
}
