# Decrypt WeChat PC V1MMWX wxapkg (authoritative algorithm per public research)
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
be, idx_len, body_len, marker, file_count = struct.unpack(">BIIBI", dec[:14])
total = 14 + idx_len + body_len
print("first byte: 0x%02x (want 0xbe)" % dec[0])
print("idx_len=%d body_len=%d marker=0x%02x file_count=%d" % (idx_len, body_len, marker, file_count))
print("total_check: %d == dec.len %d -> %s" % (total, len(dec), total == len(dec)))
