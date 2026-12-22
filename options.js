/**
 * Clean Copy — Options page: license activation + Pro custom rules.
 * The license rules are in license.js, the requests and storage in pro_state.js.
 * Rules apply on every copy when Pro is active.
 */

function setStatus(el, msg, cls) {
  el.textContent = msg;
  el.className = 'status' + (cls ? ' ' + cls : '');
}

/* ── License ──────────────────────────────────────────────────── */

function showLicensed(expiresAt, keyStored, cachedNote) {
  document.getElementById('lic-state').textContent = '✓ active';
  document.getElementById('lic-state').style.color = '#66bb6a';
  document.getElementById('buy-hint').hidden = true;
  const st = document.getElementById('license-status');
  const base = expiresAt ? 'Pro active — valid until ' + String(expiresAt).slice(0, 10) : 'Pro active.';
  setStatus(st, cachedNote ? base + ' ' + cachedNote : base, 'ok');
  document.getElementById('license-key').value = '';
  document.getElementById('deactivate').hidden = !keyStored;
  document.getElementById('rules-list').disabled = false;
}

function showUnlicensed(msg) {
  document.getElementById('lic-state').textContent = 'not active';
  document.getElementById('lic-state').style.color = '';
  document.getElementById('buy-hint').hidden = false;
  const st = document.getElementById('license-status');
  if (msg) setStatus(st, msg, 'error');
  document.getElementById('deactivate').hidden = true;
}

/** Show a decision from CleanCopyPro.check(). */
function showDecision(d, keyStored) {
  if (d.active) showLicensed(d.expiresAt, true, d.cached ? d.message : '');
  else {
    showUnlicensed(d.message);
    // Paused by a long outage: the key is still here and can be removed.
    document.getElementById('deactivate').hidden = !keyStored;
  }
  loadRules(d.active);
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('license-form');
  const keyInput = document.getElementById('license-key');
  const licStatus = document.getElementById('license-status');

  const storedKey = async () => (await CleanCopyPro.read(['proLicense'])).proLicense || '';

  storedKey().then(async (key) => {
    if (!key) { showUnlicensed(); loadRules(false); return; }
    setStatus(licStatus, 'Checking license…');
    showDecision(await CleanCopyPro.check('validate', key), !!(await storedKey()));
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const key = CleanCopyLicense.normalizeKey(keyInput.value);
    if (!key) return;
    if (!CleanCopyLicense.isKeyFormat(key)) {
      setStatus(licStatus, 'A license key is 32 characters, 0-9 and a-f. Check for typos.', 'error');
      return;
    }
    setStatus(licStatus, 'Checking license…');
    const before = await storedKey();
    const d = await CleanCopyPro.check('activate', key);
    if (!d.active && before && before !== key) {
      // A mistyped new key must not hide the license that is already active.
      setStatus(licStatus, d.message, 'error');
      return;
    }
    showDecision(d, !!(await storedKey()));
  });

  document.getElementById('deactivate').addEventListener('click', async () => {
    // The server counts a seat per device, so free the seat before forgetting the key.
    setStatus(licStatus, 'Removing license…');
    const freed = await CleanCopyPro.deactivate();
    showUnlicensed();
    if (freed) setStatus(licStatus, 'License removed here, and this seat is free for another machine.', 'ok');
    else setStatus(licStatus, 'License removed from this device, but the license server did not confirm it, so the seat may still be counted. If another machine reports a device limit, activate here again and remove the license once more.', 'error');
    loadRules(false);
  });

  /* ── Custom rules ─────────────────────────────────────────── */

  const listEl = document.getElementById('rules-list');
  const rulesStatus = document.getElementById('rules-status');

  function ruleRow(rule) {
    const row = document.createElement('div');
    row.className = 'rule-row';

    const find = document.createElement('input');
    find.type = 'text'; find.className = 'find'; find.placeholder = 'Find…';
    find.value = rule.find || '';

    const rep = document.createElement('input');
    rep.type = 'text'; rep.className = 'replace'; rep.placeholder = 'Replace with…';
    rep.value = rule.replace || '';

    const reLbl = document.createElement('label');
    reLbl.className = 'inline'; reLbl.title = 'Treat "Find" as a regular expression';
    const reChk = document.createElement('input');
    reChk.type = 'checkbox'; reChk.checked = !!rule.regex;
    reLbl.appendChild(reChk); reLbl.appendChild(document.createTextNode('regex'));

    const del = document.createElement('button');
    del.type = 'button'; del.textContent = '✕'; del.className = 'danger';
    del.addEventListener('click', () => row.remove());

    row.append(find, rep, reLbl, del);
    find.dataset.field = 'find'; rep.dataset.field = 'replace'; reChk.dataset.field = 'regex';
    return row;
  }

  function collectRules() {
    const rules = [];
    listEl.querySelectorAll('.rule-row').forEach((row) => {
      const get = (f) => row.querySelector(`[data-field="${f}"]`);
      const find = get('find').value.trim();
      if (!find) return;
      rules.push({ find, replace: get('replace').value, regex: get('regex').checked });
    });
    return rules;
  }

  window.loadRules = function (proActive) {
    chrome.storage.local.get(['customRules'], (d) => {
      listEl.innerHTML = '';
      (d.customRules || [{ find: '', replace: '' }]).forEach((r) => listEl.appendChild(ruleRow(r)));
      if (!proActive) {
        listEl.querySelectorAll('input, button.danger').forEach((el) => { el.disabled = true; });
        document.getElementById('save-rules').disabled = true;
        setStatus(rulesStatus, 'Activate Pro to edit rules.', '');
      } else {
        listEl.querySelectorAll('input, button.danger').forEach((el) => { el.disabled = false; });
        document.getElementById('save-rules').disabled = false;
        setStatus(rulesStatus, '');
      }
    });
  };

  document.getElementById('add-rule').addEventListener('click', () => {
    listEl.appendChild(ruleRow({}));
    listEl.querySelector('.rule-row:last-child input.find')?.focus();
  });

  document.getElementById('save-rules').addEventListener('click', () => {
    const rules = collectRules();
    // Client-side validation so bad regexes never reach the copy path.
    for (let i = 0; i < rules.length; i++) {
      if (!rules[i].regex) continue;
      try { new RegExp(rules[i].find); } catch (e) {
        setStatus(rulesStatus, `Rule ${i + 1}: invalid pattern "${rules[i].find}"`, 'error');
        return;
      }
    }
    chrome.storage.local.set({ customRules: rules }, () => {
      setStatus(rulesStatus, rules.length ? `✓ ${rules.length} rule(s) saved.` : 'Rules cleared.', 'ok');
    });
  });
});
