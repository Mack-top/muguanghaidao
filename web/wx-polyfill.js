/* wx polyfill for Cocos wechatgame build running in a browser.
 * Only implements the surface the engine + game bundle actually touch.
 * This is a local research harness: login returns a fake code on purpose,
 * so the game is expected to stop at the server-authoritative login wall.
 */
(function (global) {
  'use strict';

  // ---------- 演示诊断：抓未处理异常，定位静默失败 ----------
  try {
    global.addEventListener('error', function (e) {
      console.log('[wx-polyfill][ONERROR]', e && e.message, e && e.filename, e && e.lineno);
    });
    global.addEventListener('unhandledrejection', function (e) {
      var r = e && e.reason;
      console.log('[wx-polyfill][REJECTION]', r && (r.stack || r.message || r));
    });
  } catch (e) {}

  // ---------- protect native WebAssembly ----------
  // Emscripten bundles in wechatgame builds declare a local `WebAssembly`
  // that leaks to global scope and breaks other wasm modules. Freeze it.
  if (!global.__nativeWebAssembly) global.__nativeWebAssembly = global.WebAssembly;
  var _wasm = global.__nativeWebAssembly;
  try {
    Object.defineProperty(global, 'WebAssembly', {
      configurable: false,
      get: function () { return _wasm; },
      set: function (v) {
        // Ignore writes from Emscripten bundles; keep the native WebAssembly.
        if (v && typeof v.instantiate === 'function') _wasm = v;
      }
    });
  } catch (e) { console.warn('[wx-polyfill] could not guard WebAssembly:', e.message); }

  // ---------- WXWebAssembly shim ----------
  // wechatgame adapter does: CCWebAssembly = WebAssembly = WXWebAssembly.
  // WXWebAssembly is a WeChat-only API that instantiates a wasm from a FILE PATH.
  // In the browser CCWebAssembly would be undefined -> ND() throws
  // "Cannot read properties of undefined (reading 'instantiate')", Spine wasm
  // init never completes and R1.SkeletonInstance is never assigned.
  // Provide a shim: path strings are fetched and handed to native WebAssembly;
  // ArrayBuffers/Modules pass straight through.
  var nativeWasm = global.__nativeWebAssembly;
  var WXWebAssembly = {
    instantiate: function (src, imports) {
      if (typeof src === 'string') {
        var url = src.charAt(0) === '/' ? src : ('cocos-js/' + src.replace(/^cocos-js\//, ''));
        return fetch(url).then(function (r) {
          if (!r.ok) throw new Error('wasm fetch ' + r.status + ': ' + url);
          return r.arrayBuffer();
        }).then(function (buf) {
          return nativeWasm.instantiate(buf, imports);
        });
      }
      return nativeWasm.instantiate(src, imports);
    }
  };
  // Expose native methods (Module, Memory, instantiateStreaming, etc.) too.
  // Use getOwnPropertyNames so non-enumerable constructors (Module, Memory,
  // Table, Global, Exception, *Error) are copied as well; Object.keys() only
  // yields enumerable members and would leave these shims undefined.
  (nativeWasm ? Object.getOwnPropertyNames(nativeWasm) : []).forEach(function (k) {
    if (!(k in WXWebAssembly)) {
      try { WXWebAssembly[k] = nativeWasm[k]; } catch (e) {}
    }
  });
  global.WXWebAssembly = WXWebAssembly;

  // ---------- module system (WeChat injects define/require) ----------
  var modules = {};
  var cache = {};
  function normalize(id) {
    id = String(id);
    if (id.charAt(0) === '.') id = id.replace(/^(\.\/|\.\.\/)+/, '');
    if (!/\.js$/.test(id)) id += '.js';
    return id;
  }
  global.define = function (id, factory) {
    modules[normalize(id)] = factory;
  };
  global.__modules = modules;
  function doRequire(id) {
    var key = normalize(id);
    if (cache[key]) return cache[key].exports;
    var factory = modules[key];
    if (!factory) {
      // last-resort: unique suffix match (bundle-internal relative paths)
      var hits = Object.keys(modules).filter(function (k) {
        return k === key || k.slice(-key.length) === key || key.slice(-k.length) === k;
      });
      if (hits.length === 1) key = hits[0];
      else {
        var base = key.replace(/^.*\//, '');
        hits = Object.keys(modules).filter(function (k) { return k.replace(/^.*\//, '') === base; });
        if (hits.length) key = hits[0];
      }
      factory = modules[key];
    }
    if (!factory) {
      console.warn('[wx-polyfill] missing module:', id, '->', key);
      return {};
    }
    var mod = { exports: {} };
    cache[key] = mod;
    try {
      factory(doRequire, mod, mod.exports);
    } catch (e) {
      // Drop the half-initialised module so a later require() retries instead
      // of silently returning a broken, half-built exports object.
      if (cache[key] === mod) delete cache[key];
      console.error('[wx-polyfill] factory error in', key, e);
      throw e;
    }
    return mod.exports;
  }
  global.require = doRequire;
  global.__wxRequire = doRequire;
  global.GameGlobal = global;
  global.getApp = function () { return {}; };
  global.__isAdapterInjected = true;

  // ---------- canvas ----------
  var mainCanvas = null;
  function ensureCanvas() {
    if (mainCanvas) return mainCanvas;
    mainCanvas = document.getElementById('gameCanvas');
    if (!mainCanvas) {
      mainCanvas = document.createElement('canvas');
      mainCanvas.id = 'gameCanvas';
      document.body.appendChild(mainCanvas);
    }
    return mainCanvas;
  }
  global.screencanvas = ensureCanvas();
  global.canvas = global.screencanvas;

  // ---------- system info ----------
  function sysInfo() {
    var c = ensureCanvas();
    var w = global.innerWidth || 750;
    var h = global.innerHeight || 1334;
    return {
      platform: 'devtools', system: 'Windows', language: 'zh_CN',
      screenWidth: w, screenHeight: h, windowWidth: w, windowHeight: h,
      pixelRatio: global.devicePixelRatio || 1,
      devicePixelRatio: global.devicePixelRatio || 1,
      safeArea: { top: 0, bottom: h, left: 0, right: w, height: h, width: w },
      brand: 'devtools', model: 'web', version: '8.0.0',
      SDKVersion: '3.18.1', hostName: 'WeChat', benchmarkLevel: 10,
      batteryLevel: 100, wifiSignalStrength: -50,
      appName: '暮光海岛-Web研究环境', appVersion: '1.0.0'
    };
  }

  // ---------- storage ----------
  // All business keys are serialised as ONE JSON object under STORE_KEY. On load
  // we parse that object back into `store` so writes survive a page reload.
  // (Legacy runs that wrote each key as a bare string are ignored, not treated
  // as data, so getStorageSync no longer returns stale strings.)
  var STORE_KEY = '__twilight_webstore';
  var store = {};
  try {
    var rawStore = localStorage.getItem(STORE_KEY);
    if (rawStore) {
      var parsedStore = JSON.parse(rawStore);
      if (parsedStore && typeof parsedStore === 'object') store = parsedStore;
    }
  } catch (e) {}
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
  }

  // ---------- network ----------
  var DEMO_MODE = true;   // 离线演示模式：拦截登录，注入模拟会话，用于 Web 功能验收

  // ---------- URL 归一化（预览代理兼容） ----------
  // 本地化补丁把资源根写死为 http://127.0.0.1:9234/...。当页面从其他源加载
  // （如沙箱预览代理 https://{port}-{id}.e2b.app）时，绝对 127.0.0.1 地址会打到
  // 用户自己的机器而失败。改写为源相对路径后两种场景都成立：本地时 "/" 仍解析到
  // 127.0.0.1:9234；预览代理时解析到代理主机，由代理转发回本服务器。
  function toFetchable(url) {
    var u = String(url == null ? '' : url);
    var m = /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(\/.*)?$/i.exec(u);
    if (m) return m[1] || '/';
    return u;
  }

  function httpRequest(opts) {
    opts = opts || {};
    var url = toFetchable(opts.url || '');
    var method = (opts.method || 'GET').toUpperCase();
    var task = { abort: function () { if (xhr) xhr.abort(); } };
    var xhr = null;

    // ===== 离线演示：平台登录（游戏账号服）注入模拟会话 =====
    if (DEMO_MODE && /\/api\/client\/login/.test(url)) {
      console.log('[wx-polyfill][DEMO] 拦截平台登录 /api/client/login -> 注入游戏会话');
      var mockGame = {
        err_code: 0, errmsg: '',
        data: {
          user: { uid: 100001, openId: 'mock_openid_100001', nickName: '验收账号', avatar: '' },
          token: 'mock_game_token_100001', expireMs: 86400000
        }
      };
      setTimeout(function () {
        var r2 = { statusCode: 200, data: mockGame, header: {}, errMsg: 'request:ok' };
        opts.success && opts.success(r2);
        opts.complete && opts.complete(r2);
      }, 80);
      return task;
    }

    // ===== 离线演示：登录接口直接返回模拟会话 =====
    if (DEMO_MODE && /\/wx\/authorized/.test(url)) {
      console.log('[wx-polyfill][DEMO] 拦截登录请求 -> 注入模拟会话');
      var mockLogin = {
        error_code: 0, error_message: '',
        data: {
          authInfo: {
            uid: 100001, is_new: 0, is_reactive_user: 0, platform: 'wx',
            ad_open: false, openId: 'mock_openid_100001',
            access_token: 'mock_access_token_100001', username: '验收账号',
            is_bind_phone: 1
          },
          payInfo: {}, videoInfo: {}
        }
      };
      setTimeout(function () {
        var res = { statusCode: 200, data: mockLogin, header: {}, errMsg: 'request:ok' };
        opts.success && opts.success(res);
        opts.complete && opts.complete(res);
      }, 100);
      return task;
    }
    // ===== 离线演示：拦截非白名单外部请求，不连真实游戏/第三方服务 =====
    // 仅放行本地回环（含 /mix-game/ 镜像）与 file:/data:/blob: 资源。
    if (DEMO_MODE) {
      // 仅放行：本机回环主机、源相对路径（含 /mix-game/ 本地镜像）、file:/data:/blob:。
      // 锚定正则：外部主机 + /mix-game/ 组合（如原厂 CDN 全 URL）与协议相对 //host 一律拦截。
      var allowedHost =
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url)  // 回环兜底（通常已被 toFetchable 改写为源相对）
        || /^(file:|data:|blob:)/i.test(url)
        || (url.charAt(0) === '/' && url.charAt(1) !== '/');            // 源相对
      if (!allowedHost) {
        console.warn('[wx-polyfill][DEMO] 拦截非白名单请求 ->', url);
        setTimeout(function () {
          var err = { errMsg: 'request:fail demo-blocked ' + url };
          opts.fail && opts.fail(err);
          opts.complete && opts.complete(err);
        }, 0);
        return task;
      }
    }
    setTimeout(function () {
      try {
        xhr = new XMLHttpRequest();
        xhr.open(method, url, true);
        xhr.timeout = opts.timeout || 30000;
        var headers = opts.header || opts.headers || {};
        Object.keys(headers).forEach(function (h) {
          try { xhr.setRequestHeader(h, headers[h]); } catch (e) {}
        });
        if (opts.dataType === 'json' || (opts.data && typeof opts.data === 'object')) {
          try { xhr.setRequestHeader('Content-Type', 'application/json'); } catch (e) {}
        }
        var settled = false;
        function finish(errMsg) {
          if (settled) return; settled = true;
          var err = { errMsg: errMsg };
          opts.fail && opts.fail(err); opts.complete && opts.complete(err);
        }
        function succeed(res) {
          if (settled) return; settled = true;
          opts.success && opts.success(res); opts.complete && opts.complete(res);
        }
        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4 || settled) return;
          var data = xhr.responseText;
          try { data = JSON.parse(data); } catch (e) {}
          var res = { statusCode: xhr.status, data: data, header: {}, errMsg: 'request:ok' };
          try {
            xhr.getAllResponseHeaders().split(/\r?\n/).forEach(function (line) {
              var p = line.split(':'); if (p.length > 1) res.header[p[0].trim().toLowerCase()] = p.slice(1).join(':').trim();
            });
          } catch (e) {}
          // WeChat semantics: any HTTP response (incl. 4xx/5xx) is a success;
          // the caller decides based on statusCode. Only a transport failure
          // (status 0, no response) reaches fail/complete. Each path owns the
          // `settled` flag, so fail/complete fire exactly once even if the
          // browser raises both onreadystatechange(status 0) and onerror.
          if (xhr.status === 0) finish('request:fail');
          else succeed(res);
        };
        xhr.onerror = function () { finish('request:fail'); };
        xhr.ontimeout = function () { finish('request:timeout'); };
        var body = opts.data;
        if (body && typeof body === 'object') body = JSON.stringify(body);
        xhr.send(body || null);
      } catch (e) {
        opts.fail && opts.fail({ errMsg: String(e) });
      }
    }, 0);
    return task;
  }

  function wsConnect(opts) {
    var url = opts.url;
    console.log('[wx-polyfill][WS] connect ->', url);
    // ===== 离线演示：非白名单主机不连真实游戏服 =====
    if (DEMO_MODE && !/^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url)) {
      console.warn('[wx-polyfill][WS] 拦截非白名单 WebSocket ->', url);
      setTimeout(function () { opts.fail && opts.fail({ errMsg: 'connectSocket:fail demo-blocked ' + url }); }, 0);
      return { send: noop, close: noop, onOpen: noop, onMessage: noop, onClose: noop, onError: noop };
    }
    var protocols = opts.protocols || opts.protocol;
    var sock;
    try { sock = protocols ? new WebSocket(url, protocols) : new WebSocket(url); }
    catch (e) { console.log('[wx-polyfill][WS] create failed', String(e)); opts.fail && opts.fail({ errMsg: String(e) }); return { send: noop, close: noop, onOpen: noop, onMessage: noop, onClose: noop, onError: noop }; }
    sock.binaryType = 'arraybuffer';
    var cbsO = [], cbsM = [], cbsC = [], cbsE = [];
    var task = {
      send: function (d) {
        // Accept both WeChat SocketTask.send({data,...}) and a raw payload.
        var payload = (d && typeof d === 'object' && ('data' in d)) ? d.data : d;
        console.log('[wx-polyfill][WS] send', typeof payload, payload && (payload.byteLength || payload.length));
        try { sock.send(payload); if (d && typeof d === 'object' && d.success) d.success({}); }
        catch (e) { console.log('[wx-polyfill][WS] send err', String(e)); if (d && typeof d === 'object' && d.fail) d.fail({ errMsg: String(e) }); }
      },
      close: function (c, r) {
        var code = (c && typeof c === 'object') ? c.code : c;
        var reason = (r && typeof r === 'object') ? r.reason : r;
        try { sock.close(code, reason); } catch (e) {}
      },
      onOpen: function (cb) { cbsO.push(cb); },
      onMessage: function (cb) { cbsM.push(cb); },
      onClose: function (cb) { cbsC.push(cb); },
      onError: function (cb) { cbsE.push(cb); },
      get readyState() { return sock.readyState; }
    };
    function fire(list, arg) { list.forEach(function (f) { try { f(arg); } catch (e) { console.log('[wx-polyfill][WS] cb err', String(e)); } }); }
    sock.onopen = function () { console.log('[wx-polyfill][WS] OPEN'); opts.success && opts.success({ errMsg: 'connectSocket:ok' }); fire(cbsO, {}); };
    sock.onmessage = function (e) { var d = e.data; console.log('[wx-polyfill][WS] recv', typeof d, d && (d.byteLength || d.length)); opts.onMessage && opts.onMessage({ data: d }); fire(cbsM, { data: d }); };
    sock.onerror = function () { console.log('[wx-polyfill][WS] ERROR'); opts.fail && opts.fail({ errMsg: 'connectSocket:fail' }); fire(cbsE, {}); };
    sock.onclose = function (e) { console.log('[wx-polyfill][WS] CLOSE', e.code, e.reason); opts.onClose && opts.onClose({ code: e.code, reason: e.reason }); fire(cbsC, { code: e.code, reason: e.reason }); };
    return task;
  }

  // ---------- subpackage loader ----------
  // In the browser all bundles are already on disk; loading a subpackage
  // means fetching its game.js and executing it in this same JS context.
  var loadedSubpkgs = {};
  function loadSubpackage(opts) {
    var name = opts.name || opts.subpackage || 'script';
    var url = 'subpackages/' + name + '/game.js';
    if (loadedSubpkgs[name]) { opts.success && opts.success({}); return; }
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + url);
      return r.text();
    }).then(function (code) {
      try {
        (0, eval)(code);
        // WeChat runs the subpackage game.js entry at load time, which executes
        // the define() factory containing all System.register() calls. Calling
        // require() here runs that factory so the modules land in SystemJS's
        // registry before the engine calls loadBundle() -> System.import().
        // A throwing factory means the subpackage is NOT ready. Report the
        // failure (instead of marking it loaded) so the engine can retry rather
        // than treating a half-initialised bundle as successfully loaded.
        try {
          doRequire('subpackages/' + name + '/game.js');
        } catch (e) {
          console.error('[wx-polyfill] subpackage entry factory threw:', e && e.message || e);
          loadedSubpkgs[name] = false;
          opts.fail && opts.fail({ errMsg: String(e) });
          return;
        }
        loadedSubpkgs[name] = true;
        var reg = (global.System && (global.System.registerRegistry || global.System.registry)) || {};
        console.log('[wx-polyfill] subpackage evaluated OK, System modules registered:', Object.keys(reg).length);
        opts.success && opts.success({});
      } catch (e) {
        console.error('[wx-polyfill] subpackage eval ERROR:', e && e.stack || e);
        opts.fail && opts.fail({ errMsg: String(e) });
      }
    }).catch(function (e) {
      console.error('[wx-polyfill] loadSubpackage failed:', e && e.stack || e);
      opts.fail && opts.fail({ errMsg: String(e) });
    });
  }

  // ---------- file system (used by engine-adapter) ----------
  // Persistent paths (wxfile://usr/...) live in a memory map so no fake CORS URL is hit.
  var vfs = {};
  function isVirtualPath(p) { return /^(wxfile|wxfs):\/\//.test(String(p)); }
  function vfsRead(path, encoding) {
    var v = vfs[path];
    if (v === undefined) return encoding ? '' : new ArrayBuffer(0);
    return encoding ? v : strToArrayBuffer(v);
  }
  function strToArrayBuffer(s) {
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
    return b.buffer;
  }
  function strFromArrayBuffer(buf) {
    var u = new Uint8Array(buf), out = '';
    for (var i = 0; i < u.length; i++) out += String.fromCharCode(u[i]);
    return out;
  }
  var fs = {
    access: function (o) {
      var p = toFetchable(o.filePath);
      if (isVirtualPath(o.filePath)) { o && o.success && o.success(); return; }
      // Memory map has no real FS; for HTTP paths honour the HTTP status.
      fetch(p).then(function (r) { r.ok ? (o && o.success && o.success()) : (o && o.fail && o.fail({ errMsg: 'access fail ' + r.status })); })
        .catch(function (e) { o && o.fail && o.fail({ errMsg: String(e) }); });
    },
    readFile: function (o) {
      var p = toFetchable(o.filePath), enc = o.encoding;
      if (isVirtualPath(p)) { o.success && o.success({ data: vfsRead(p, enc === 'utf8' || enc === 'utf-8') }); return; }
      fetch(p).then(function (r) {
        if (!r.ok) { o.fail && o.fail({ errMsg: 'readFile fail ' + r.status }); return; }
        return (enc === 'utf8' || enc === 'utf-8') ? r.text() : r.arrayBuffer();
      }).then(function (d) { if (d !== undefined) o.success && o.success({ data: d }); })
        .catch(function (e) { o.fail && o.fail({ errMsg: String(e) }); });
    },
    readFileSync: function (path, encoding) {
      var wantText = (encoding === 'utf8' || encoding === 'utf-8');
      if (isVirtualPath(path)) return vfsRead(path, wantText);
      // Default (no encoding) returns text, matching the previous behaviour;
      // only an explicit non-utf8 encoding requests a binary ArrayBuffer.
      if (wantText || !encoding) {
        var text = syncFetch(toFetchable(path));
        return text === null ? '' : text;
      }
      var buf = syncFetch(toFetchable(path), 'arraybuffer');
      return buf === null ? new ArrayBuffer(0) : buf;
    },
    copyFile: function (o) {
      if (o && isVirtualPath(o.destPath)) vfs[o.destPath] = vfs[o.srcPath] !== undefined ? vfs[o.srcPath] : '';
      o && o.success && o.success();
    },
    writeFile: function (o) {
      if (isVirtualPath(o.filePath)) vfs[o.filePath] = o.data instanceof ArrayBuffer ? strFromArrayBuffer(o.data) : String(o.data == null ? '' : o.data);
      o && o.success && o.success();
    },
    writeFileSync: function (p, data) {
      if (isVirtualPath(p)) vfs[p] = data instanceof ArrayBuffer ? strFromArrayBuffer(data) : String(data == null ? '' : data);
    },
    saveFile: function (o) { o && o.success && o.success({ savedFilePath: o.tempFilePath }); },
    getSavedFileList: function (o) { o && o.success && o.success({ fileList: [] }); },
    mkdir: function (o) { o && o.success && o.success(); },
    mkdirSync: function () {},
    readdir: function (o) { o && o.success && o.success({ files: Object.keys(vfs) }); },
    stat: function (o) { o && o.success && o.success({ stats: { size: 0 } }); },
    unlink: function (o) { o && o.success && o.success(); }
  };

  // ---------- assemble wx ----------
  var noop = function () {};
  var successNoop = function (o) { o && o.success && o.success({}); };
  var wx = {
    env: { USER_DATA_PATH: 'wxfile://usr', SDKVersion: '3.18.1' },
    getSystemInfoSync: sysInfo,
    getSystemInfo: function (o) { o && o.success && o.success(sysInfo()); },
    getAppBaseInfo: sysInfo,
    getDeviceInfo: sysInfo,
    getWindowInfo: sysInfo,
    getEnterOptionsSync: function () { return { scene: 1001, query: {}, referrerInfo: {}, apiCategory: 'game' }; },
    getLaunchOptionsSync: function () { return { scene: 1001, query: {}, referrerInfo: {}, path: '' }; },
    getAccountInfoSync: function () { return { miniProgram: { appId: 'wx40672c6f884bb771', envVersion: 'develop' } }; },

    createCanvas: ensureCanvas,
    createImage: function () { return new Image(); },
    createInnerAudioContext: function () {
      var a = new Audio();
      var audio = {
        autoplay: false, loop: false, volume: 1, duration: 0, currentTime: 0, paused: true,
        play: function () { return a.play(); }, pause: function () { a.pause(); },
        stop: function () { a.pause(); a.currentTime = 0; },
        destroy: function () { a.pause(); },
        onCanplay: function (cb) { a.addEventListener('canplay', cb); },
        onError: function (cb) { a.addEventListener('error', cb); },
        onEnded: function (cb) { a.addEventListener('ended', cb); },
        onPlay: noop, onPause: noop, onStop: noop, onTimeUpdate: noop,
        offCanplay: noop, offError: noop, offEnded: noop
      };
      // Rewrite absolute 127.0.0.1 URLs to origin-relative (preview proxy safe).
      try {
        Object.defineProperty(audio, 'src', {
          get: function () { return a.src; },
          set: function (v) { a.src = toFetchable(v); }
        });
      } catch (e) { audio.src = ''; }
      return audio;
    },

    getStorageSync: function (k) { return store[k] !== undefined ? store[k] : ''; },
    setStorageSync: function (k, v) { store[k] = v; saveStore(); },
    removeStorageSync: function (k) { delete store[k]; saveStore(); },
    clearStorageSync: function () { store = {}; saveStore(); },
    getStorageInfoSync: function () { return { keys: Object.keys(store), currentSize: 0, limitSize: 10240 }; },
    getStorage: function (o) { o && o.success && o.success({ data: store[o.key] }); },
    setStorage: function (o) { wx.setStorageSync(o.key, o.data); o && o.success && o.success(); },

    request: httpRequest,
    connectSocket: wsConnect,
    downloadFile: function (o) {
      var progressCbs = [];
      var req = httpRequest({ url: o.url, success: function (res) {
        o.success && o.success({ tempFilePath: toFetchable(o.url), statusCode: res.statusCode, data: res.data });
      }, fail: o.fail, complete: o.complete });
      req.onProgressUpdate = function (cb) { if (cb) progressCbs.push(cb); return req; };
      req.offProgressUpdate = function (cb) {
        if (!cb) progressCbs.length = 0;
        else { var i = progressCbs.indexOf(cb); if (i >= 0) progressCbs.splice(i, 1); }
      };
      return req;
    },
    uploadFile: function (o) { o && o.success && o.success({ data: '{}', statusCode: 200 }); },
    saveFile: function (o) {
      if (o && o.filePath && isVirtualPath(o.filePath)) vfs[o.filePath] = vfs[o.tempFilePath] || '';
      o && o.success && o.success({ savedFilePath: o.filePath || o.tempFilePath });
    },
    copyFile: function (o) {
      if (o && isVirtualPath(o.destPath)) vfs[o.destPath] = vfs[o.srcPath] !== undefined ? vfs[o.srcPath] : '';
      o && o.success && o.success();
    },
    getFileSystemManager: function () { return fs; },
    loadSubpackage: loadSubpackage,

    // Lifecycle / input: forward DOM events so engine input works
    onShow: function (cb) { global.addEventListener('focus', cb); },
    offShow: noop,
    onHide: function (cb) { global.addEventListener('blur', cb); },
    offHide: noop,
    onAppShow: function (cb) { global.addEventListener('focus', cb); },
    onAppHide: function (cb) { global.addEventListener('blur', cb); },
    onTouchStart: noop, onTouchMove: noop, onTouchEnd: noop, onTouchCancel: noop,
    offTouchStart: noop, offTouchMove: noop, offTouchEnd: noop, offTouchCancel: noop,
    onMouseDown: noop, onMouseMove: noop, onMouseUp: noop, onWheel: noop,
    offMouseDown: noop, offMouseMove: noop, offMouseUp: noop, offWheel: noop,
    onKeyDown: noop, onKeyUp: noop, offKeyDown: noop, offKeyUp: noop,
    onAccelerometerChange: noop, offAccelerometerChange: noop,
    startAccelerometer: successNoop, stopAccelerometer: successNoop,
    onDeviceOrientationChange: noop, offDeviceOrientationChange: noop,
    onNetworkStatusChange: function (cb) { cb && cb({ isConnected: true, networkType: 'wifi' }); },
    getNetworkType: function (o) { o && o.success && o.success({ networkType: 'wifi' }); },

    // Social / ads / payment stubs — login is intentionally fake.
    login: function (o) {
      console.warn('[wx-polyfill] wx.login called — fake code (server will reject with 40029)');
      o && o.success && o.success({ code: 'WEB_RESEARCH_FAKE_CODE', errMsg: 'login:ok' });
    },
    checkSession: successNoop,
    getUserInfo: function (o) { o && o.success && o.success({ userInfo: { nickName: 'WebResearcher', avatarUrl: '' } }); },
    getUserProfile: function (o) { o && o.success && o.success({ userInfo: { nickName: 'WebResearcher', avatarUrl: '' } }); },
    authorize: successNoop,
    requirePrivacyAuthorize: successNoop,
    getSetting: function (o) { o && o.success && o.success({ authSetting: {} }); },
    openSetting: successNoop,
    // 模态弹窗：Web 下以 DOM 覆盖层真实呈现（GD-01 本地缓解：弹层必有可读内容 + 显式关闭按钮，
    // 不再只靠点空白/吞掉）。vendor 传入的 content 可能是 Error 对象等，统一转为可读文本。
    showModal: function (o) {
      o = o || {};
      var title = o.title == null || o.title === '' ? '提示' : String(o.title);
      var raw = o.content;
      var content = raw == null ? '（无内容）'
        : (raw instanceof Error ? (raw.message || String(raw))
        : (typeof raw === 'object' ? (raw.message || raw.errMsg || raw.msg || JSON.stringify(raw)) : String(raw)));
      console.log('[wx.showModal]', title, content);
      try {
        var overlay = document.createElement('div');
        overlay.setAttribute('data-wx-modal', '1');
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(4,8,14,.62);' +
          'display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;';
        var box = document.createElement('div');
        box.style.cssText = 'min-width:280px;max-width:86vw;background:#16202e;color:#e6eefc;' +
          'border:1px solid #2b4266;border-radius:12px;padding:18px 20px;box-shadow:0 12px 40px rgba(0,0,0,.5);';
        var h = document.createElement('div');
        h.textContent = title;
        h.style.cssText = 'font-size:17px;font-weight:600;margin-bottom:10px;color:#f5e1b4;';
        var p = document.createElement('div');
        p.textContent = content;
        p.style.cssText = 'font-size:14px;line-height:1.55;white-space:pre-wrap;word-break:break-all;max-height:46vh;overflow:auto;';
        var btn = document.createElement('button');
        btn.textContent = o.confirmText || '确定';
        btn.style.cssText = 'margin-top:14px;min-width:96px;min-height:36px;font-size:14px;cursor:pointer;' +
          'background:#548235;color:#fff;border:0;border-radius:8px;padding:8px 14px;';
        function done(result) {
          if (!overlay.parentNode) return;
          overlay.parentNode.removeChild(overlay);
          var r = { confirm: !!result, cancel: !result, errMsg: 'showModal:ok' };
          o.success && o.success(r);
          o.complete && o.complete(r);
        }
        btn.addEventListener('click', function () { done(true); });
        var row = document.createElement('div');
        row.style.cssText = 'text-align:right;';
        if (o.showCancel !== false && (o.cancelText !== undefined || o.showCancel === true)) {
          var cancel = document.createElement('button');
          cancel.textContent = o.cancelText || '取消';
          cancel.style.cssText = 'margin-top:14px;margin-right:10px;min-width:96px;min-height:36px;font-size:14px;cursor:pointer;' +
            'background:#2b4266;color:#cfe3ff;border:0;border-radius:8px;padding:8px 14px;';
          cancel.addEventListener('click', function () { done(false); });
          row.appendChild(cancel);
        }
        row.appendChild(btn);
        box.appendChild(h); box.appendChild(p); box.appendChild(row);
        overlay.appendChild(box);
        document.body ? document.body.appendChild(overlay) : document.documentElement.appendChild(overlay);
      } catch (e) {
        // DOM 不可用时退回回调直通，保证不阻塞流程
        var r2 = { confirm: false, cancel: true, errMsg: 'showModal:ok (dom unavailable)' };
        o.success && o.success(r2);
        o.complete && o.complete(r2);
      }
    },
    showToast: function (o) { console.log('[wx.showToast]', o && o.title); o && o.success && o.success(); },
    hideLoading: noop, showLoading: successNoop,
    vibrateShort: noop, vibrateLong: noop,
    setClipboardData: successNoop, getClipboardData: function (o) { o && o.success && o.success({ data: '' }); },
    previewImage: successNoop, saveImageToPhotosAlbum: successNoop,
    shareAppMessage: noop, onShareAppMessage: noop, offShareAppMessage: noop,
    showShareMenu: successNoop, shareMessageToFriend: successNoop,
    onShareMessageToFriend: noop, offShareMessageToFriend: noop,
    onShareTimeline: noop, offShareTimeline: noop,
    onAddToFavorites: noop, offAddToFavorites: noop,
    getUpdateManager: function () { return { onCheckForUpdate: noop, onUpdateReady: noop, onUpdateFailed: noop, applyUpdate: noop }; },
    getLogManager: function () { return { log: noop, info: noop, warn: noop, error: noop, debug: noop }; },
    getRealtimeLogManager: function () { return { info: noop, warn: noop, error: noop, debug: noop, setFilterMsg: noop, addFilterMsg: noop }; },
    createRewardedVideoAd: function () {
      return { load: function () { return Promise.resolve(); }, show: function () { return Promise.resolve({ isEnded: true }); },
        onLoad: noop, offLoad: noop, onPlay: noop, offPlay: noop,
        onClose: noop, offClose: noop, onError: noop, offError: noop, destroy: noop };
    },
    createBannerAd: function () { return { show: noop, hide: noop, destroy: noop, onLoad: noop, offLoad: noop, onError: noop, offError: noop }; },
    checkIsSupportMidasPayment: function (o) { o && o.success && o.success({ support: false }); },
    requestMidasPayment: function (o) { console.warn('[wx-polyfill] midas payment stubbed'); o && o.fail && o.fail({ errMsg: 'requestMidasPayment:fail web' }); },
    getOpenDataContext: function () { return { postMessage: noop }; },
    getSharedCanvas: ensureCanvas,
    createGameClubButton: function () { return { show: noop, hide: noop, destroy: noop, style: {} }; },
    getGameClubData: successNoop,
    navigateToMiniProgram: successNoop,
    openCustomerServiceConversation: successNoop,
    requestSubscribeMessage: successNoop,
    getPhoneNumber: function (o) { o && o.fail && o.fail({ errMsg: 'getPhoneNumber:fail web' }); },
    mmdInitSDK: noop, mmdAd: noop, mmdEvent: noop, mmdPay: noop,
    openPage: noop, restartMiniProgram: noop,
    getDirectAdStatusSync: function () { return { status: 0 }; },
    onDirectAdStatusChange: noop, offDirectAdStatusChange: noop,
    getGameRecorder: function () { return { start: noop, stop: noop, getGameRecorderShareButton: function () { return { show: noop, hide: noop }; } }; },
    operateGameRecorderVideo: successNoop,
    createGameRecorderShareButton: function () { return { show: noop, hide: noop, style: {} }; },
    createUserInfoButton: function () { return { show: noop, hide: noop, destroy: noop, onTap: noop, style: {} }; },
    chooseMedia: successNoop,
    onInteractiveStorageModified: noop, offInteractiveStorageModified: noop,
    onKeyboardInput: noop, offKeyboardInput: noop,
    onKeyboardConfirm: noop, offKeyboardConfirm: noop,
    onKeyboardComplete: noop, offKeyboardComplete: noop,
    hideKeyboard: noop, showKeyboard: noop, updateKeyboard: noop,
    getMenuButtonBoundingClientRect: function () { return { top: 0, left: 0, width: 80, height: 32, bottom: 32, right: 80 }; }
  };
  wx.onKeyboardInput = noop;

  // Catch-all: any wx API not explicitly implemented becomes a safe noop
  // that still fires success callbacks, so the engine never hard-crashes.
  function tolerant(target) {
    return new Proxy(target, {
      get: function (obj, prop) {
        if (prop in obj) return obj[prop];
        if (typeof prop === 'symbol') return undefined;
        return function (a, b, c) {
          var cb = null;
          if (a && typeof a.success === 'function') cb = a.success;
          else if (typeof c === 'function') cb = c;
          else if (typeof b === 'function') cb = b;
          if (cb) { try { cb({}); } catch (e) {} }
          return undefined;
        };
      }
    });
  }
  global.wx = tolerant(wx);

  // ---------- window.fsUtils (consumed by engine-adapter) ----------
  function syncFetch(path, responseType) {
    // Synchronous XHR is required because the Cocos engine calls read*Sync.
    path = toFetchable(path);
    var xhr = new XMLHttpRequest();
    xhr.open('GET', path, false);
    if (responseType) xhr.responseType = responseType;
    try { xhr.send(null); } catch (e) { return null; }
    if (xhr.status >= 200 && xhr.status < 300 || xhr.status === 0) {
      return responseType === 'arraybuffer' ? xhr.response : xhr.responseText;
    }
    return null;
  }

  global.fsUtils = tolerant({
    fs: fs,
    readFileSync: function (path, encoding) {
      var wantText = (encoding === 'utf8' || encoding === 'utf-8');
      if (isVirtualPath(path)) return vfsRead(path, wantText);
      if (wantText || !encoding) {
        var text = syncFetch(toFetchable(path));
        return text === null ? '' : text;
      }
      var buf = syncFetch(toFetchable(path), 'arraybuffer');
      return buf === null ? new ArrayBuffer(0) : buf;
    },
    readJsonSync: function (path) {
      var text = isVirtualPath(path) ? vfsRead(path, true) : syncFetch(toFetchable(path));
      if (text === null || text === '') return isVirtualPath(path) ? {} : new Error('readJsonSync failed: ' + path);
      try { return JSON.parse(text); } catch (e) { return e; }
    },
    makeDirSync: function () {},
    writeFileSync: function () {},
    // engine-adapter destructures copyFile(srcPath, destPath, callback)
    copyFile: function (src, dest, cb) {
      if (isVirtualPath(dest)) vfs[dest] = vfs[src] !== undefined ? vfs[src] : '';
      if (typeof cb === 'function') cb(null);
      return true;
    },
    deleteFile: function (o) { o && o.success && o.success(); },
    rmdirSync: function () {},
    unzip: function (o) { o && o.success && o.success(); },
    isOutOfStorage: function () { return false; },
    // engine-adapter: downloadFile(url, destPath, headers, callback)
    downloadFile: function (url, dest, headers, cb) {
      if (typeof dest === 'function') { cb = dest; dest = null; }
      else if (typeof headers === 'function') { cb = headers; headers = null; }
      fetch(toFetchable(url)).then(function (r) { return r.arrayBuffer(); })
        .then(function (b) {
          if (dest && isVirtualPath(dest)) vfs[dest] = strFromArrayBuffer(b);
          cb && cb(null, b);
        }).catch(function (e) { cb && cb(e); });
    },
    readText: function (path, cb) {
      fetch(toFetchable(path)).then(function (r) { return r.text(); })
        .then(function (t) { cb && cb(null, t); }).catch(function (e) { cb && cb(e); });
    },
    readArrayBuffer: function (path, cb) {
      fetch(toFetchable(path)).then(function (r) { return r.arrayBuffer(); })
        .then(function (b) { cb && cb(null, b); }).catch(function (e) { cb && cb(e); });
    },
    readJson: function (path, cb) {
      fetch(toFetchable(path)).then(function (r) { return r.json(); })
        .then(function (j) { cb && cb(null, j); }).catch(function (e) { cb && cb(e); });
    },
    loadSubpackage: function (name, cb) { loadSubpackage({ name: name, success: function () { cb && cb(null); }, fail: function (e) { cb && cb(e); } }); },
    getUserDataPath: function () { return 'wxfile://usr'; },
    exists: function (path) { return true; },
    writeFile: function (path, data, cb) { cb && cb(null); }
  });

  console.log('[wx-polyfill] ready; modules:', Object.keys(modules).length);
})(window);
