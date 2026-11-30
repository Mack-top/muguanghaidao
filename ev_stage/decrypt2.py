# Decrypt WeChat PC V1MMWX wxapkg (algorithm documented locally in
# docs/local_reference/02_第三方技术与算法出处.md item 1)
# key = PBKDF2-SHA1(appid, 'saltiest', 1000 iters, 32B)
# head: AES-256-CBC decrypt data[6:1030], keep first 1023 bytes; iv = b'the iv: 16 bytes'
# tail: XOR data[1030:] with ord(appid[-2])
import hashlib, os
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

# Repo root = parent of ev_stage/. Override with env MGHD_ROOT if needed.
REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IN  = os.path.join(REPO_ROOT, "ev_stage", "wx40672c6f884bb771_222.wxapkg")
OUT = os.path.join(REPO_ROOT, "ev_stage", "main_decrypted.wxapkg")
appid = "wx40672c6f884bb771"

data = open(IN, "rb").read()
assert data[:6] == b"V1MMWX", "not V1MMWX"
key = hashlib.pbkdf2_hmac("sha1", appid.encode(), b"saltiest", 1000, dklen=32)
iv = b"the iv: 16 bytes"
c = Cipher(algorithms.AES(key), modes.CBC(iv)).decryptor()
head = (c.update(data[6:6 + 1024]) + c.finalize())[0:1023]
xor_key = ord(appid[-2])
tail = bytes(b ^ xor_key for b in data[6 + 1024:])
dec = head + tail
open(OUT, "wb").write(dec)

import struct
# 真实布局（2026-11-30 修正）：14 字节定长头 >BIIIB（magic/ver/idxLen/bodyLen/marker），
# fileCount 是索引区首 4 字节（索引区共 idxLen 字节 = 4 + N 条目），随后为 bodyLen 字节主体。
# 校验式：14 + idxLen + bodyLen == len(dec)（主包实测 14+3914+3214565 = 3218493 ✓）。
be, ver, idx_len, body_len, marker = struct.unpack(">BIIIB", dec[:14])
file_count = struct.unpack(">I", dec[14:18])[0]
total = 14 + idx_len + body_len
print("first byte: 0x%02x (want 0xbe)" % dec[0])
print("ver=%d idx_len=%d body_len=%d marker=0x%02x file_count=%d"
      % (ver, idx_len, body_len, marker, file_count))
print("total_check: %d == dec.len %d -> %s" % (total, len(dec), total == len(dec)))
