/* Clean Copy: stored Pro state, shared by the service worker and the options page.
 *
 * The rules (what an answer means, the seven-day window) live in license.js.
 * This file does the request and keeps chrome.storage.local in step with it:
 *   proLicense    the key
 *   proExpires    expiry date from the server
 *   proCheckedAt  time of the last positive answer
 */
(function (root) {
  'use strict';

  const L = root.CleanCopyLicense;
  const KEYS = ['proLicense', 'proExpires', 'proCheckedAt'];
  const RECHECK_MS = 24 * 60 * 60 * 1000;
  const TIMEOUT_MS = 5000;

  const read = (keys) => new Promise((resolve) => chrome.storage.local.get(keys, resolve));
  const write = (obj) => new Promise((resolve) => chrome.storage.local.set(obj, resolve));
  const clear = () => new Promise((resolve) => chrome.storage.local.remove(KEYS, resolve));

  /** Non-identifying random token, one per browser profile. */
  async function deviceId() {
    const data = await read(['deviceId']);
    if (data.deviceId) return data.deviceId;
    const id = crypto.randomUUID();
    await write({ deviceId: id });
    return id;
  }

  /** Pro counts as active for seven days after the last positive answer. */
  function isActive(data, now = Date.now()) {
    return !!data.proLicense && data.proCheckedAt > 0 && now - data.proCheckedAt <= L.CACHE_MAX_MS;
  }

  function needsCheck(data, now = Date.now()) {
    return !!data.proLicense && !(data.proCheckedAt > 0 && now - data.proCheckedAt < RECHECK_MS);
  }

  /** One exchange with the license API. Status 0 means "no usable answer". */
  async function request(action, key) {
    const body = JSON.stringify(L.payload(key, await deviceId()));
    try {
      const res = await fetch(L.API_BASE + '/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
      // A captive portal answers 200 with HTML, and 429 says nothing about the
      // license. Neither may cost a customer the key.
      const data = await res.json();
      return { status: res.status === 429 ? 0 : res.status, data };
    } catch (err) {
      return { status: 0, data: {} };
    }
  }

  /** action: 'activate' | 'validate'. Returns the decision from license.js. */
  async function check(action, rawKey) {
    const key = L.normalizeKey(rawKey);
    const { status, data } = await request(action, key);
    const stored = await read(KEYS);
    const same = stored.proLicense === key;
    // The cache vouches only for the key it was earned with.
    const decision = L.decide({
      status, data,
      checkedAt: same ? stored.proCheckedAt : 0,
      expiresAt: same ? stored.proExpires : ''
    });
    if (action === 'validate' && !same) return decision; // removed or replaced meanwhile
    if (decision.active) {
      await write({ proLicense: key, proExpires: decision.expiresAt || '', proCheckedAt: decision.checkedAt });
    } else if (same && !L.isServerError(status)) {
      await clear();
    }
    // An outage past the window pauses Pro but keeps the key, so it resumes by itself.
    return decision;
  }

  /** Free the seat on the server, then forget the key. Returns whether the seat was freed. */
  async function deactivate() {
    const { proLicense } = await read(['proLicense']);
    const { status } = L.isKeyFormat(proLicense)
      ? await request('deactivate', proLicense) : { status: 0 };
    await clear();
    return status >= 200 && status < 300;
  }

  root.CleanCopyPro = { KEYS, read, isActive, needsCheck, check, deactivate };
})(self);
