# Extract all members from decrypted wxapkg (new 18-byte header variant)
import struct, os, json, hashlib

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO_ROOT, "ev_stage", "main_decrypted.wxapkg")
OUTDIR = os.path.join(REPO_ROOT, "unpacked_main")
dec = open(SRC, "rb").read()

magic = dec[0]
ver = struct.unpack(">I", dec[1:5])[0]
idx_len = struct.unpack(">I", dec[5:9])[0]
body_len = struct.unpack(">I", dec[9:13])[0]
marker = dec[13]
file_count = struct.unpack(">I", dec[14:18])[0]
print(f"magic=0x{magic:02x} ver={ver} idx_len={idx_len} body_len={body_len} marker=0x{marker:02x} file_count={file_count} total={len(dec)}")

pos = 18
entries = []
for i in range(file_count):
    name_len = struct.unpack(">I", dec[pos:pos+4])[0]; pos += 4
    name = dec[pos:pos+name_len].decode("utf-8"); pos += name_len
    offset = struct.unpack(">I", dec[pos:pos+4])[0]; pos += 4
    size = struct.unpack(">I", dec[pos:pos+4])[0]; pos += 4
    entries.append((name, offset, size))

# consistency checks
ok_mono = all(entries[i][2] + entries[i][2+0] <= entries[i+1][2] for i in range(len(entries)-1))
last = entries[-1]
end_ok = last[1] + last[2] == len(dec)
print(f"parsed {len(entries)} entries; monotonic_containment={ok_mono}; last_end==total: {last[1]+last[2]}=={len(dec)} -> {end_ok}")

manifest = []
os.makedirs(OUTDIR, exist_ok=True)
for name, offset, size in entries:
    data = dec[offset:offset+size]
    rel = name.lstrip("/").replace("\\", "_")
    path = os.path.join(OUTDIR, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "wb").write(data)
    manifest.append({"name": name, "offset": offset, "size": size,
                     "sha256": hashlib.sha256(data).hexdigest()})

json.dump({"header": {"magic": magic, "ver": ver, "idx_len": idx_len, "body_len": body_len,
                      "marker": marker, "file_count": file_count, "total": len(dec)},
           "entries": manifest},
          open(os.path.join(OUTDIR, "_manifest.json"), "w"), indent=1)
print("extracted to", OUTDIR)
for m in manifest:
    print(f"{m['size']:>9}  {m['name']}")
