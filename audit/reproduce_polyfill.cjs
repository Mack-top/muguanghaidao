/* Offline regression probes for the applied fixes. Only the shim executes,
 * never the game or real networking. Run: node audit/reproduce_polyfill.cjs
 * Assertions confirm the FIXED behaviour (regression guard).
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../web_run/wx-polyfill.js'), 'utf8');
const disk = new Map();
function boot() {
  const calls = { requests: [], sockets: [], sent: [], timers: [] };
  class XHR {
    open(method, url) { calls.requests.push({ method, url }); }
    setRequestHeader() {}
    getAllResponseHeaders() { return ''; }
    send() {}
  }
  class WS {
    constructor(url) { calls.sockets.push(url); }
    send(value) { calls.sent.push(value); }
    close() {}
  }
  const context = {
    console: { log() {}, warn() {}, error() {} }, WebAssembly,
    addEventListener() {},
    document: { getElementById() { return {}; } },
    localStorage: {
      get length() { return disk.size; },
      key(index) { return [...disk.keys()][index]; },
      getItem(key) { return disk.get(key) ?? null; },
      setItem(key, value) { disk.set(key, value); }
    },
    setTimeout(fn) { calls.timers.push(fn); return calls.timers.length; },
    XMLHttpRequest: XHR, WebSocket: WS
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return { context, calls, flush() { while (calls.timers.length) calls.timers.shift()(); } };
}
const results = {};
assert.equal(boot().context.wx.env.SDKVersion, '3.18.1'); // sanity: shim booted

// Fix 2: DEMO_MODE blocks non-whitelisted external HTTP and WebSocket.
let env = boot();
let httpFailed = false;
env.context.wx.request({ url: 'https://external.invalid/not-a-mock', fail() { httpFailed = true; }, complete() {} });
env.flush();
assert.equal(env.calls.requests.length, 0); // never opened an XHR to the external host
assert.equal(httpFailed, true);

env = boot();
let wsFailed = false;
env.context.wx.connectSocket({ url: 'wss://external.invalid/socket', fail() { wsFailed = true; } });
env.flush();
assert.equal(env.calls.sockets.length, 0); // never created a WebSocket to the external host
assert.equal(wsFailed, true);
results.demo_mode_blocks_unmatched_external_http_and_ws = true;

// Fix 4: WebSocket.send unpacks {data} and invokes success; close ignores options.
env = boot();
const socket = env.context.wx.connectSocket({ url: 'ws://127.0.0.1:9999/test' });
const payload = new ArrayBuffer(4);
let success = false;
socket.send({ data: payload, success() { success = true; } });
assert.deepEqual(env.calls.sent[0], payload);
assert.equal(success, true);
results.websocket_sends_payload_and_calls_success = true;

// Fix 5: business keys persist across a reload via __twilight_webstore JSON.
env = boot();
env.context.wx.setStorageSync('audit_key', { level: 7 });
env = boot(); // simulate page reload: fresh shim, same localStorage
assert.strictEqual(JSON.stringify(env.context.wx.getStorageSync('audit_key')), JSON.stringify({ level: 7 }));
results.persisted_key_restored_after_reload = true;

// Fix 6: a transport failure fires fail/complete exactly once (no double). 4xx -> success.
const net = boot();
let transport;
net.context.XMLHttpRequest = class { constructor() { transport = this; } open() {} send() {} getAllResponseHeaders() { return ''; } };
let failures = 0, completes = 0;
net.context.wx.request({ url: 'http://127.0.0.1:9234/mix-game/test', fail() { failures++; }, complete() { completes++; } });
net.flush();
Object.assign(transport, { readyState: 4, status: 0, responseText: '' });
transport.onreadystatechange();
transport.onerror();
assert.equal(failures, 1);
assert.equal(completes, 1);
results.transport_error_callbacks_fire_once = { failures, completes };

const resp = boot();
let r2;
resp.context.XMLHttpRequest = class { constructor() { r2 = this; } open() {} send() {} getAllResponseHeaders() { return ''; } };
let ok404 = 0, fail404 = 0;
resp.context.wx.request({ url: 'http://127.0.0.1:9234/mix-game/missing', success() { ok404++; }, fail() { fail404++; }, complete() {} });
resp.flush();
Object.assign(r2, { readyState: 4, status: 404, responseText: '{}' });
r2.onreadystatechange();
assert.equal(ok404, 1); // WeChat semantics: HTTP 404 is a success with statusCode
assert.equal(fail404, 0);
results.http_404_dispatched_to_success = { ok404, fail404 };

// Fix 9: WXWebAssembly exposes non-enumerable native constructors (Module/Memory/...).
env = boot();
assert.ok(typeof env.context.WXWebAssembly.Module === 'function');
assert.ok(typeof env.context.WXWebAssembly.Memory === 'function');
results.wxwasm_exposes_native_constructors = true;
console.log(JSON.stringify(results, null, 2));
