/** Minimal driver for a real Chrome with the extension loaded (DevTools protocol over a pipe). */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

exports.launch = async (extensionPath) => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'clean-copy-chrome-'));
  const proc = spawn(process.env.CHROME || 'google-chrome', [
    '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
    '--no-first-run', '--lang=en-US', '--window-size=1280,900', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

  let nextId = 0;
  let buffer = '';
  const waiting = new Map();
  const handlers = [];
  proc.stdio[4].on('data', (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
      const msg = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (!msg.id) { handlers.forEach((fn) => fn(msg)); continue; }
      const { resolve, reject, timer } = waiting.get(msg.id);
      clearTimeout(timer);
      waiting.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => reject(new Error('timeout: ' + method)), 15000);
    waiting.set(id, { resolve, reject, timer });
    proc.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });

  const attach = async (targetId) => {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = {
      targetId, sessionId,
      send: (method, params) => send(method, params, sessionId),
      async eval(expression) {
        const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      },
      async until(expression) {
        for (let i = 0; i < 100; i++) {
          if (await page.eval(expression).catch(() => false)) return;
          await sleep(50);
        }
        throw new Error('never true: ' + expression);
      },
      async screenshot(params = {}) {
        const { data } = await send('Page.captureScreenshot', { format: 'png', ...params }, sessionId);
        return Buffer.from(data, 'base64');
      },
    };
    return page;
  };
  const targets = async () => (await send('Target.getTargets', { filter: [{}] })).targetInfos;
  const findTarget = async (test) => {
    for (let i = 0; i < 100; i++) {
      const hit = (await targets()).find(test);
      if (hit) return attach(hit.targetId);
      await sleep(50);
    }
    throw new Error('target not found');
  };
  const open = async (url, width = 1280, height = 800, scale = 1) => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const page = await attach(targetId);
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    await page.send('Page.navigate', { url });
    await page.until(`location.href !== 'about:blank' && document.readyState === 'complete'`);
    return page;
  };

  /** Answer requests from this page with respond(request) => [status, body]. */
  const mockApi = async (page, respond) => {
    handlers.push(({ method, params, sessionId }) => {
      if (method !== 'Fetch.requestPaused' || sessionId !== page.sessionId) return;
      const preflight = params.request.method === 'OPTIONS';
      const [status, body] = preflight ? [200, {}] : respond(params.request);
      page.send('Fetch.fulfillRequest', {
        requestId: params.requestId, responseCode: status,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' },
          { name: 'Access-Control-Allow-Headers', value: 'Content-Type' }],
        body: Buffer.from(JSON.stringify(body)).toString('base64'),
      });
    });
    await page.send('Fetch.enable', { patterns: [{ urlPattern: 'https://mahope.tools/*' }] });
  };

  /** Click the toolbar icon on the tab showing url. Grants activeTab, as for a user. */
  const clickAction = async (url) => {
    const tab = (await targets()).find((t) => t.type === 'tab' && t.url.startsWith(url));
    await send('Extensions.triggerAction', { id, targetId: tab.targetId });
  };

  const close = async () => {
    const gone = new Promise((resolve) => proc.once('exit', resolve));
    proc.kill();
    await gone;
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };

  let id;
  try {
    ({ id } = await send('Extensions.loadUnpacked', { path: extensionPath }));
    return { send, sleep, open, findTarget, mockApi, clickAction, close, id, url: (p) => `chrome-extension://${id}/${p}` };
  } catch (err) {
    await close();
    throw err;
  }
};
