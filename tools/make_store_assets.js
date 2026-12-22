#!/usr/bin/env node
/**
 * Render the Chrome Web Store images into store/assets/ from the real extension UI.
 * The license API is mocked; the page and the key are examples.
 */
const fs = require('fs');
const path = require('path');
const { launch } = require('./chrome.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'store', 'assets');
const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/icon128.png'), 'base64');
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const uri = (png) => 'data:image/png;base64,' + png.toString('base64');

const ARTICLE = `<h2>Sourdough for beginners</h2><p>A good starter needs <strong>three things</strong>: flour, water and <a href="https://example.com/patience">patience</a>.</p><ol><li>Mix 50 g flour with 50 g water</li><li>Leave it at room temperature</li><li>Feed it every day for a week</li></ol><table><tr><th>Day</th><th>What you see</th></tr><tr><td>1</td><td>Nothing yet</td></tr><tr><td>4</td><td>Small bubbles</td></tr><tr><td>7</td><td>Doubles in size</td></tr></table>`;

const CSS = `
  * { box-sizing: border-box; margin: 0; }
  body { background: #f7f7f5; color: #1c1d1f; font: 17px/1.5 'Liberation Sans', Arial, sans-serif; padding: 56px 64px; overflow: hidden; }
  h1 { font-size: 42px; line-height: 1.15; letter-spacing: -1px; max-width: 1050px; }
  .lead { font-size: 20px; color: #55585c; margin-top: 12px; }
  .panel { background: #fff; border: 1px solid #d8d9d5; border-radius: 8px; padding: 24px 28px; }
  .label { font-size: 15px; font-weight: 700; margin-bottom: 10px; }
  pre { font: 15px/1.55 'DejaVu Sans Mono', monospace; white-space: pre-wrap; }
  img { display: block; }`;
const doc = (body, css = '') => `<!DOCTYPE html><meta charset="utf-8"><style>${CSS}${css}</style>${body}`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const chrome = await launch(ROOT);
  const render = async (name, html, width = 1280, height = 800) => {
    const page = await chrome.open('data:text/html,', width, height);
    const { frameTree } = await page.send('Page.getFrameTree');
    await page.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
    await page.eval('Promise.all([...document.images].map((i) => i.decode()))');
    const overflow = await page.eval('[...document.querySelectorAll("body, body *")].some((e) => e.getBoundingClientRect().bottom > innerHeight || e.getBoundingClientRect().right > innerWidth)');
    if (overflow) throw new Error(name + ': content does not fit');
    fs.writeFileSync(path.join(OUT, name), await page.screenshot());
    console.log(name, `${width}x${height}`);
  };
  const shoot = async (page, selector) => {
    const clip = await page.eval(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 }; })()`);
    return page.screenshot({ clip });
  };

  try {
    // Real popup, Markdown mode, with the paste box open and its real output.
    const popup = await chrome.open(chrome.url('popup.html'), 320, 640, 2);
    await popup.until(`document.querySelector('.mode.active')`);
    await popup.eval(`document.getElementById('mode-markdown').click()`);
    const markdown = await popup.eval(`chrome.runtime.sendMessage({ type: 'process-pasted', mode: 'markdown', text: ${JSON.stringify(ARTICLE)} }).then((r) => r.content)`);
    await chrome.sleep(300); // border transition
    const closed = await shoot(popup, 'body');
    const messy = '<p style="mso-margin:0"><span class="x1"><b>Agenda</b></span></p><ul><li>Budget&nbsp;2027</li><li>New&nbsp;office</li></ul>';
    await popup.eval(`document.getElementById('paste-toggle').click();
      document.getElementById('paste-input').value = ${JSON.stringify(messy)}`);
    const before = await shoot(popup, 'body');
    await popup.eval(`document.getElementById('paste-clean-btn').click()`);
    await popup.until(`document.getElementById('status').textContent.includes('leaned')`);
    const after = await shoot(popup, 'body');

    // Real settings page with an activated example license.
    const options = await chrome.open(chrome.url('options.html'), 640, 900, 1.5);
    await chrome.mockApi(options, () => [200, { ok: true, activated: true }]);
    await options.eval(`document.getElementById('license-key').value = '${'0'.repeat(32)}';
      document.querySelector('#license-form button[type=submit]').click()`);
    await options.until(`document.getElementById('license-status').textContent.includes('Pro active')`);
    await options.eval(`document.getElementById('add-rule').click(); document.getElementById('add-rule').click();
      [['Read more', '', false], ['\\\\[\\\\d+\\\\]', '', true], ['colour', 'color', false]].forEach(([find, replace, regex], i) => {
        const row = document.querySelectorAll('.rule-row')[i];
        row.querySelector('[data-field=find]').value = find;
        row.querySelector('[data-field=replace]').value = replace;
        row.querySelector('[data-field=regex]').checked = regex;
      });
      document.getElementById('save-rules').click()`);
    await options.until(`document.getElementById('rules-status').textContent.includes('saved')`);
    const settings = await shoot(options, 'body');

    await render('screenshot-1-markdown.png', doc(`
      <h1>Copy a web page. Paste clean Markdown.</h1>
      <p class="lead">Headings, lists, links and tables keep their structure. The styling stays behind.</p>
      <div class="grid">
        <div class="panel"><div class="label">On the page</div><div class="web">${ARTICLE}</div></div>
        <div class="panel"><div class="label">On your clipboard</div><pre>${escape(markdown)}</pre></div>
      </div>`, `
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 36px; }
      .panel { height: 500px; }
      .web { font: 16px/1.5 'Liberation Serif', serif; } .web h2 { font-size: 26px; color: #7a3b12; margin-bottom: 8px; }
      .web ol { margin: 12px 0; padding-left: 24px; } .web table { border-collapse: collapse; }
      .web td, .web th { border: 1px solid #cdb9a5; padding: 6px 14px; text-align: left; } .web th { background: #f6ece2; }`));

    await render('screenshot-2-popup.png', doc(`
      <div class="row"><div>
        <h1>Two modes, one click</h1>
        <p class="lead">Clean Text removes styling, smart quotes and extra spaces. Markdown keeps the structure.</p>
        <p class="lead">Select text and right-click, press the shortcut, or open the popup.</p>
        <p class="lead">Nothing you copy leaves your browser.</p>
      </div><img src="${uri(closed)}" width="480"></div>`, `
      .row { display: grid; grid-template-columns: 1fr 480px; gap: 72px; align-items: center; height: 688px; }
      .lead { margin-top: 20px; } img { border-radius: 10px; }`));

    await render('screenshot-3-paste.png', doc(`
      <div class="row"><div><h1>Already copied the mess? Clean it here.</h1>
        <p class="lead">Paste HTML or untidy text into the popup and get it back clean, already on your clipboard.</p></div>
        <figure><figcaption class="label">Before</figcaption><img src="${uri(before)}" width="350"></figure>
        <figure><figcaption class="label">After</figcaption><img src="${uri(after)}" width="350"></figure></div>`, `
      .row { display: grid; grid-template-columns: 1fr 350px 350px; gap: 36px; align-items: center; height: 688px; }
      h1 { font-size: 38px; } figure { align-self: center; } img { border-radius: 10px; }`));

    await render('screenshot-4-pro-rules.png', doc(`
      <div class="row"><div><h1>Your own cleanup rules</h1>
        <p class="lead">Remove footnote marks, fix spelling, drop “Read more”. Rules run on every copy.</p>
        <p class="lead">Part of Clean Copy Pro, $19 a year. Both copy modes and pasting are free.</p></div>
        <img src="${uri(settings)}" width="600"></div>`, `
      .row { display: grid; grid-template-columns: 1fr 600px; gap: 56px; align-items: center; height: 688px; }
      h1 { font-size: 38px; } .lead { margin-top: 20px; } img { border-radius: 10px; }`));

    await render('promo-small-440x280.png', doc(`
      <div class="brand"><img src="${icon}" width="52">Clean Copy</div>
      <h1>Copy web text as clean Markdown</h1>`, `
      body { padding: 40px; } .brand { display: flex; align-items: center; gap: 14px; font-size: 26px; font-weight: 700; }
      h1 { font-size: 33px; margin-top: 40px; }`), 440, 280);
    fs.copyFileSync(path.join(ROOT, 'icons/icon128.png'), path.join(OUT, 'icon-128.png'));
  } finally {
    await chrome.close();
  }
})().catch((err) => { console.error('FAIL ' + (err.stack || err)); process.exit(1); });
