const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
// 2026-11-30 审计修复：原为硬编码 D:/Work/... 绝对路径，改为仓库相对 + 命令行覆盖。
const src = process.argv[2] || path.join(__dirname, 'wx40672c6f884bb771_222.wxapkg');
const raw = fs.readFileSync(src);
const wxids = ['wxid_2qnpparlird422_162e','wxid_cdz5kpyfuwxa22_6043','wxid_relmgn8d87kd22_f200'];
const iv = Buffer.from('the iv: 16 bytes');
for (const wxid of wxids) {
  const key = crypto.pbkdf2Sync(wxid, 'saltiest', 1000, 32, 'sha1');
  const d = crypto.createDecipheriv('aes-256-cbc', key, iv);
  const first = d.update(raw.slice(6, 6+1024));
  console.log(wxid, '-> first byte 0x' + first[0].toString(16), first.slice(0,8).toString('hex'));
}
