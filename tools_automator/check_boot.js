const automator = require('miniprogram-automator');
function withTimeout(p, ms, tag) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(tag + ' timeout')), ms))]);
}
(async () => {
  const mp = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:9420' });
  console.log('== connected');
  const logs = [];
  mp.on('console', msg => {
    const args = (msg.args || []).map(a => {
      if (typeof a === 'object') { try { return JSON.stringify(a).slice(0, 220); } catch (_) { return '[obj]'; } }
      return String(a).slice(0, 220);
    });
    logs.push({ type: msg.type, args });
  });
  mp.on('exception', err => logs.push({ type: 'exception', args: [String((err && err.message) || err).slice(0, 220)] }));
  await new Promise(r => setTimeout(r, 25000));
  let ev = 'skipped';
  try {
    ev = await withTimeout(mp.evaluate(() => ({
      hasCC: typeof cc !== 'undefined',
      cocosVersion: typeof cc !== 'undefined' && cc.game ? String(cc.ENV_SUPPORT_IDENTITY_ATLAS || '') : '',
      miniGameCommon: typeof GameGlobal !== 'undefined' && !!GameGlobal.miniGameCommon
    })), 8000, 'evaluate');
  } catch (e) { ev = 'evaluate failed: ' + e.message; }
  console.log('== evaluate:', JSON.stringify(ev).slice(0, 400));
  console.log('== console logs (' + logs.length + '):');
  for (const l of logs.slice(0, 120)) console.log('[' + l.type + ']', (l.args || []).join(' | ').slice(0, 260));
  await mp.disconnect();
  process.exit(0);
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
