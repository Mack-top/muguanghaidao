// Decrypt WeChat PC V1MMWX-encrypted wxapkg (per public research; algorithm
// documented locally in docs/local_reference/02_第三方技术与算法出处.md item 1;
// runnable Python reference: ev_stage/decrypt2.py)
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// 2026-11-30 审计修复：原为硬编码 D:/Work/... 绝对路径，改为仓库相对 + 命令行覆盖。
// 用法: node decrypt.js [输入.wxapkg] [输出.wxapkg]
const REPO = path.resolve(__dirname, '..');
const src = process.argv[2] || path.join(__dirname, 'wx40672c6f884bb771_222.wxapkg');
const outDefault = path.join(__dirname, 'main_decrypted.wxapkg');
const wxidCandidates = ['wxid_relmgn8d87kd22_f200'];

function tryDecrypt(buf, wxid, xorVariant) {
  const key = crypto.pbkdf2Sync(wxid, 'saltiest', 1000, 32, 'sha1');
  const iv = Buffer.from('the iv: 16 bytes');
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  let firstChunk = decipher.update(buf.slice(6, 6 + 1024));
  try { firstChunk = Buffer.concat([firstChunk, decipher.final()]); } catch (e) { /* padding mismatch: keep update() output only */ }
  const rest = buf.slice(6 + 1024);
  const out = Buffer.alloc(rest.length);
  for (let i = 0; i < rest.length; i++) {
    if (xorVariant === 'key31') out[i] = rest[i] ^ key[1023 % 32];
    else if (xorVariant === 'key0') out[i] = rest[i] ^ key[0];
    else if (xorVariant === 'keyrep') out[i] = rest[i] ^ key[i % 32];
    else if (xorVariant === 'wxid') out[i] = rest[i] ^ wxid.charCodeAt(i % wxid.length) & 0xff;
  }
  return Buffer.concat([firstChunk, out]);
}

function validate(dec) {
  if (dec[0] !== 0xBE) return null;
  const idxLen = dec.readUInt32BE(1);
  const bodyLen = dec.readUInt32BE(5);
  const fileCount = dec.readUInt32BE(10);
  if (idxLen + bodyLen + 14 !== dec.length) return { idxLen, bodyLen, fileCount, ok: false, size: dec.length };
  return { idxLen, bodyLen, fileCount, ok: true, size: dec.length };
}

const raw = fs.readFileSync(src);
console.log('input size:', raw.length, 'magic:', raw.slice(0, 6).toString());
for (const wxid of wxidCandidates) {
  for (const variant of ['key31', 'key0', 'keyrep', 'wxid']) {
    const dec = tryDecrypt(raw, wxid, variant);
    const v = validate(dec);
    if (dec[0] === 0xBE) {
      console.log('WXID', wxid, 'variant', variant, '->', JSON.stringify(v));
      const out = process.argv[3] || outDefault;
      fs.writeFileSync(out, dec);
      console.log('written:', out, dec.length, 'bytes');
      process.exit(0);
    }
    console.log('WXID', wxid, 'variant', variant, '-> first byte 0x' + dec[0].toString(16));
  }
}
console.log('ALL VARIANTS FAILED');
