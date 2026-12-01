/* Read-only audit reproducers, NOT passing security regression gates.
 * These assertions document defects at baseline 011244f; after fixes they
 * should fail until converted into assertions of the desired behaviour.
 * No real network, engine execution, or persisted resource changes.
 * Run: node audit/review_delivery.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const requests = [], fetches = [], timers = [];
const context = {
  console: { log() {}, warn() {}, error() {} }, WebAssembly,
  document: { getElementById() { return {}; } },
  addEventListener() {},
  localStorage: { getItem() { return null; }, setItem() {} },
  setTimeout(fn) { timers.push(fn); },
  XMLHttpRequest: class {
    open(method, url) { requests.push({ method, url }); }
    send() {}
    setRequestHeader() {}
  },
  // A 404 error body from a STUB; never make external requests.
  fetch(url) {
    fetches.push(url);
    return Promise.resolve({
      ok: false, status: 404,
      arrayBuffer: async () => new ArrayBuffer(3),
      text: async () => 'NOT_FOUND', json: async () => ({ error: 'not found' })
    });
  }
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/wx-polyfill.js'), 'utf8'), context);

async function main() {
  const bypass = '/\\external.invalid/blocked';
  context.wx.request({ url: bypass });
  while (timers.length) timers.shift()();
  assert.equal(requests.length, 1);
  const resolved = new URL(requests[0].url, 'https://local.invalid/').href;
  assert.equal(resolved, 'https://external.invalid/blocked');

  let readError, readValue;
  await new Promise(resolve => context.fsUtils.readText('https://external.invalid/asset.txt', (err, text) => {
    readError = err; readValue = text; resolve();
  }));
  assert.equal(fetches[0], 'https://external.invalid/asset.txt');
  assert.equal(readError, null);
  assert.equal(readValue, 'NOT_FOUND');

  let downloadError, byteLength;
  await new Promise(resolve => context.fsUtils.downloadFile('/missing.bin', (err, buf) => {
    downloadError = err; byteLength = buf.byteLength; resolve();
  }));
  assert.equal(downloadError, null);
  assert.equal(byteLength, 3);
  console.log(JSON.stringify({
    mode: 'known-defect reproduction, not a security pass',
    request_allowlist_backslash_bypass: { input: bypass, browserResolution: resolved },
    fsUtils_external_fetch_not_blocked: fetches[0],
    fsUtils_readText_404_reported_as_success: { error: readError, data: readValue },
    fsUtils_downloadFile_404_reported_as_success: { error: downloadError, byteLength }
  }, null, 2));
}
main().catch(err => { console.error(err); process.exitCode = 1; });
