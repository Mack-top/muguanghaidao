/* Offline regression probes for the applied fixes. Only the shim executes,
 * never the game or real networking. Run: node audit/reproduce_polyfill.cjs
 * Assertions confirm the FIXED behaviour (regression guard).
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../web/wx-polyfill.js'), 'utf8');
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

// 2026-11-30: absolute localhost asset URLs are rewritten to origin-relative
// paths, so the page works behind a reverse-proxy preview origin as well.
env = boot();
env.context.wx.request({ url: 'http://127.0.0.1:9234/mix-game/remote/resources/config.1be56.json?v=3', success() {}, complete() {} });
env.flush();
assert.equal(env.calls.requests.length, 1);
assert.equal(env.calls.requests[0].url, '/mix-game/remote/resources/config.1be56.json?v=3');
// localhost variant rewritten too; and origin-relative URLs pass the DEMO allowlist.
env = boot();
env.context.wx.request({ url: 'http://localhost:9234/assets/main/config.73cd7.json', success() {}, complete() {} });
env.flush();
assert.equal(env.calls.requests[0].url, '/assets/main/config.73cd7.json');
results.localhost_asset_urls_rewritten_to_origin_relative = true;

// The DEMO allowlist must still block external hosts while allowing same-origin.
env = boot();
httpFailed = false;
env.context.wx.request({ url: 'https://game-account.easygame2021.com/user/login', fail() { httpFailed = true; }, complete() {} });
env.flush();
assert.equal(httpFailed, true);
assert.equal(env.calls.requests.length, 0);
results.demo_allowlist_still_blocks_real_backends = true;

// 2026-11-30: 外部主机携带 /mix-game/ 路径（如原厂 CDN 全 URL）必须按主机白名单拦截，
// 协议相对 //host 同样拦截（DEMO 白名单漏洞回归）。
env = boot();
httpFailed = false;
env.context.wx.request({ url: 'https://incubator-static.easygame2021.com/mix-game/mr_wx_online/remote/resources/config.1be56.json', fail() { httpFailed = true; }, complete() {} });
env.flush();
assert.equal(httpFailed, true);
assert.equal(env.calls.requests.length, 0);
env = boot();
let prBlocked = false;
env.context.wx.request({ url: '//incubator-static.easygame2021.com/mix-game/x', fail() { prBlocked = true; }, complete() {} });
env.flush();
assert.equal(prBlocked, true);
assert.equal(env.calls.requests.length, 0);
results.demo_allowlist_blocks_external_mixgame_urls = true;

// 2026-11-30 (返修单 GD-01 本地缓解): wx.showModal 必须渲染真实可见模态——
// 标题 + 可读内容（Error/对象转文本）+ 显式确定按钮，而非吞回调。
env = boot();
env.context.document = {
  getElementById() { return {}; },
  createElement(tag) {
    return {
      tag, children: [], style: {}, textContent: '', innerHTML: '',
      setAttribute() {}, addEventListener(ev, fn) { this['on_' + ev] = fn; },
      appendChild(c) { this.children.push(c); }
    };
  },
  body: { appendChild(c) { env.created = c; c.parentNode = { removeChild(x) { if (x === env.created) env.created = null; } }; } },
  documentElement: { appendChild() {} }
};
let modalResult = null;
env.context.wx.showModal({
  title: '提示',
  content: new TypeError('Cannot convert undefined or null to object'),
  showCancel: false,
  success(r) { modalResult = r; }
});
assert.ok(env.created, 'showModal must attach a DOM overlay');
const findNode = (n, pred, acc = []) => {
  if (pred(n)) acc.push(n);
  (n.children || []).forEach(c => findNode(c, pred, acc));
  return acc;
};
const texts = findNode(env.created, n => n.tag === 'div' && n.textContent).map(n => n.textContent);
assert.ok(texts.includes('提示'), 'title rendered');
assert.ok(texts.some(t => t.includes('Cannot convert undefined or null to object')), 'Error content rendered readable');
const btns = findNode(env.created, n => n.tag === 'button');
assert.ok(btns.length >= 1, 'explicit confirm button exists (显式关闭按钮)');
btns[0].on_click();
assert.equal(modalResult.confirm, true);   // 跨 vm realm 对象：逐字段断言
assert.equal(modalResult.cancel, false);
assert.equal(modalResult.errMsg, 'showModal:ok');
// 无内容时渲染兜底文案“（无内容）”，绝不出现空弹层
env = boot();
env.context.document = {
  getElementById() { return {}; },
  createElement(tag) {
    return {
      tag, children: [], style: {}, textContent: '', innerHTML: '',
      setAttribute() {}, addEventListener(ev, fn) { this['on_' + ev] = fn; },
      appendChild(c) { this.children.push(c); }
    };
  },
  body: { appendChild(c) { env.created2 = c; c.parentNode = { removeChild(x) { if (x === env.created2) env.created2 = null; } }; } },
  documentElement: { appendChild() {} }
};
env.context.wx.showModal({ title: '提示', content: null, success() {} });
const texts2 = findNode(env.created2, n => n.tag === 'div' && n.textContent).map(n => n.textContent);
assert.ok(texts2.includes('（无内容）'), 'empty content must render fallback text, never a blank dialog');
results.show_modal_renders_readable_dialog = true;
console.log(JSON.stringify(results, null, 2));
