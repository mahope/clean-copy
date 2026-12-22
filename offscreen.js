// Must be an external file: the extension CSP blocks inline scripts.
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'ping-offscreen') {
    sendResponse({ type: 'offscreen-ready' });
    return;
  }
  if (request.type === 'copy') {
    // An offscreen document never has focus, so writeText usually rejects and
    // the execCommand path does the work.
    navigator.clipboard.writeText(request.text)
      .then(() => true, () => fallbackCopy(request.text))
      .then((success) => sendResponse({ success }));
    return true;
  }
});

function fallbackCopy(text) {
  const input = document.createElement('textarea');
  input.value = text;
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(input);
  return ok;
}
