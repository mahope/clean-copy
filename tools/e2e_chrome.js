#!/usr/bin/env node
/**
 * End-to-end check in a real Chrome (set CHROME to use another binary).
 * The license API is mocked; nothing leaves the machine.
 */
const assert = require('assert');
const http = require('http');
const path = require('path');
const { launch } = require('./chrome.js');

const KEY = 'a'.repeat(32);

(async () => {
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end('<title>t</title><div id="a"><h2>Title</h2><p>Some <b>bold</b> foo</p></div>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const chrome = await launch(path.resolve(process.argv[2] || path.join(__dirname, '..')));
  try {
    const worker = await chrome.findTarget((t) => t.type === 'service_worker' && t.url.includes(chrome.id));

    // License: activate through the options page.
    const options = await chrome.open(chrome.url('options.html'));
    const requests = [];
    await chrome.mockApi(options, (request) => {
      requests.push({ url: request.url, body: JSON.parse(request.postData) });
      return [200, { ok: true, activated: true, expires_at: '2027-12-22T00:00:00Z' }];
    });
    assert.equal(await options.eval(`document.getElementById('buy-hint').hidden`), false);
    await options.eval(`document.getElementById('license-key').value = '${KEY}';
      document.querySelector('#license-form button[type=submit]').click()`);
    await options.until(`document.getElementById('license-status').textContent.includes('valid until 2027-12-22')`);
    assert.equal(requests[0].url, 'https://mahope.tools/api/license/activate');
    assert.equal(requests[0].body.product, 'clean-copy-pro');
    assert.equal(await options.eval(`document.getElementById('buy-hint').hidden`), true);
    console.log('ok   license activates from the options page');

    // Custom rule saved in the page, applied by the service worker.
    await options.eval(`document.querySelector('[data-field=find]').value = 'foo';
      document.querySelector('[data-field=replace]').value = 'bar';
      document.getElementById('save-rules').click()`);
    await options.until(`document.getElementById('rules-status').textContent.includes('1 rule(s) saved')`);
    console.log('ok   custom rule saved');

    // Copies started before the offscreen document exists must all succeed.
    // Not earlier in this file: a call sent while the worker is still starting is lost.
    assert.deepEqual(await worker.eval(`Promise.all([0, 0, 5, 10].map(async (ms) => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      return copyToClipboard('x');
    }))`), [true, true, true, true]);
    console.log('ok   simultaneous first copies all succeed');

    // The toolbar click grants activeTab, exactly as for a user.
    const page = await chrome.open(origin);
    await page.send('Page.bringToFront');
    await page.eval(`getSelection().selectAllChildren(document.getElementById('a'))`);
    await chrome.clickAction(origin);
    await chrome.sleep(500);
    const tabId = await worker.eval(`chrome.tabs.query({}).then((ts) => ts.find((t) => t.url && t.url.startsWith('${origin}')).id)`);
    assert.equal(await worker.eval(`doCopy(${tabId}, 'markdown')`), true);
    assert.ok(await page.eval(`document.body.textContent.includes('✨ Copied as Markdown')`), 'toast is shown');

    await chrome.send('Browser.grantPermissions', { origin, permissions: ['clipboardReadWrite'] });
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    assert.equal(await page.eval('navigator.clipboard.readText()'), '## Title\n\nSome **bold** bar');
    console.log('ok   right-click path puts Markdown on the clipboard, with the Pro rule applied');
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((err) => { console.error('FAIL ' + (err.stack || err)); process.exit(1); });
