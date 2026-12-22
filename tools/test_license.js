#!/usr/bin/env node
/**
 * Clean Copy: license tests. Loads the shipped license.js, pro_state.js and
 * background.js against a stubbed chrome.storage and fetch. No network.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const DAY = 24 * 60 * 60 * 1000;
const KEY = 'a'.repeat(32);
const OTHER = 'b'.repeat(32);
const VALID = { ok: true, valid: true, activated: true, expires_at: '2027-12-22T00:00:00Z' };
const RULES = [{ find: 'foo', replace: 'bar' }];

/** respond(url) returns [status, body]; a thrown error means offline. */
function load(store, respond, files = ['license.js', 'pro_state.js']) {
  const requests = [];
  const messageListeners = [];
  const on = { addListener() {} };
  const pick = (keys) => Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, store[k]]));
  const sandbox = {
    console, AbortSignal, crypto: { randomUUID: () => 'dev-1' },
    importScripts: (...names) => names.forEach((f) => vm.runInContext(read(f), sandbox)),
    fetch: async (url, opts) => {
      requests.push({ url, body: JSON.parse(opts.body) });
      const [status, body] = await respond(url);
      return { status, json: async () => { if (typeof body === 'string') return JSON.parse(body); return body; } };
    },
    chrome: {
      storage: {
        local: {
          get: (keys, cb) => cb(pick(keys)),
          set: (obj, cb) => { Object.assign(store, obj); cb(); },
          remove: (keys, cb) => { keys.forEach((k) => delete store[k]); cb(); },
        },
        onChanged: on,
      },
      runtime: { onInstalled: on, onMessage: { addListener: (fn) => messageListeners.push(fn) } },
      contextMenus: { onClicked: on }, commands: { onCommand: on },
    },
  };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  files.forEach((f) => vm.runInContext(read(f), sandbox));
  const send = (msg) => new Promise((resolve) => messageListeners[0](msg, {}, resolve));
  return { pro: sandbox.CleanCopyPro, store, requests, send };
}
const licensed = (age) => ({ proLicense: KEY, proExpires: '', proCheckedAt: Date.now() - age });
const offline = () => { throw new Error('offline'); };

const tests = {
  async 'activate sends key, device and product to mahope.tools'() {
    const t = load({}, () => [200, VALID]);
    assert.equal((await t.pro.check('activate', ` ${KEY.toUpperCase()} `)).active, true);
    assert.equal(t.requests[0].url, 'https://mahope.tools/api/license/activate');
    assert.deepEqual(t.requests[0].body, { license_key: KEY, device_id: 'dev-1', product: 'clean-copy-pro' });
    assert.equal(t.store.proLicense, KEY);
    assert.ok(t.pro.isActive(t.store));
  },
  async 'definitive answers remove a stored license'() {
    for (const status of [400, 403, 404, 409]) {
      const t = load(licensed(DAY), () => [status, { ok: false, error: 'no' }]);
      assert.equal((await t.pro.check('validate', KEY)).active, false, String(status));
      assert.equal(t.store.proLicense, undefined, String(status));
    }
  },
  async 'outages keep Pro for seven days'() {
    for (const respond of [() => [503, {}], () => [429, {}], () => [200, '<html>'], offline]) {
      const t = load(licensed(6 * DAY), respond);
      assert.equal((await t.pro.check('validate', KEY)).active, true);
      assert.ok(t.pro.isActive(t.store));
    }
  },
  async 'a longer outage pauses Pro, keeps the key and resumes'() {
    let up = false;
    const t = load(licensed(8 * DAY), () => (up ? [200, VALID] : [503, {}]));
    assert.equal((await t.pro.check('validate', KEY)).active, false);
    assert.equal(t.store.proLicense, KEY);
    assert.ok(!t.pro.isActive(t.store));
    up = true;
    assert.equal((await t.pro.check('validate', KEY)).active, true);
    assert.ok(t.pro.isActive(t.store));
  },
  async 'the cache of one key does not activate another'() {
    const t = load(licensed(0), () => [503, {}]);
    assert.equal((await t.pro.check('activate', OTHER)).active, false);
    assert.equal(t.store.proLicense, KEY);
  },
  async 'a license removed during a check stays removed'() {
    const t = load(licensed(DAY), () => { delete t.store.proLicense; return [200, VALID]; });
    await t.pro.check('validate', KEY);
    assert.equal(t.store.proLicense, undefined);
  },
  async 'deactivate frees the seat and forgets the key'() {
    const t = load(licensed(0), () => [200, { ok: true }]);
    assert.equal(await t.pro.deactivate(), true);
    assert.equal(t.requests[0].url, 'https://mahope.tools/api/license/deactivate');
    assert.equal(t.requests[0].body.product, 'clean-copy-pro');
    assert.equal(t.store.proLicense, undefined);
    const down = load(licensed(0), () => [503, {}]);
    assert.equal(await down.pro.deactivate(), false);
  },
  async 'service worker: free users never cause a request'() {
    const t = load({ customRules: RULES }, () => [200, VALID], ['background.js']);
    assert.equal((await t.send({ type: 'process-pasted', text: 'foo' })).content, 'foo');
    assert.equal((await t.send({ type: 'get-pro-state' })).active, false);
    assert.equal(t.requests.length, 0);
  },
  async 'service worker: rules apply to the first message after a cold start'() {
    const t = load({ ...licensed(0), customRules: RULES }, () => [200, VALID], ['background.js']);
    assert.equal((await t.send({ type: 'process-pasted', text: 'foo' })).content, 'bar');
    assert.equal(t.requests.length, 0, 'checked less than a day ago');
  },
  async 'service worker: daily re-check, and a stale license stops applying rules'() {
    const daily = load({ ...licensed(2 * DAY), customRules: RULES }, () => [200, VALID], ['background.js']);
    assert.equal((await daily.send({ type: 'process-pasted', text: 'foo' })).content, 'bar');
    assert.equal(daily.requests.length, 1);
    const stale = load({ ...licensed(8 * DAY), customRules: RULES }, () => [503, {}], ['background.js']);
    assert.equal((await stale.send({ type: 'process-pasted', text: 'foo' })).content, 'foo');
  },
  async 'extension pages have no inline scripts (blocked by the CSP)'() {
    for (const f of ['popup.html', 'options.html', 'offscreen.html']) {
      for (const [, attrs, body] of read(f).matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
        assert.ok(/\bsrc=/.test(attrs) && !body.trim(), f);
      }
    }
  },
  async 'buy link carries its source'() {
    const url = new URL(read('options.html').match(/https:\/\/buy\.stripe\.com[^"]+/)[0].replace(/&amp;/g, '&'));
    assert.equal(url.pathname, '/6oU4gy76PgvgdBIdAXbMQ00');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      client_reference_id: 'chrome-extension', utm_source: 'chrome-extension', utm_medium: 'extension' });
  },
};

(async () => {
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { await fn(); console.log('ok   ' + name); }
    catch (err) { failed++; console.log('FAIL ' + name + '\n  ' + err.message); }
  }
  console.log(`\n${Object.keys(tests).length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
