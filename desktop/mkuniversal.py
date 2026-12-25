# Merge the Intel (x64) and Apple silicon (arm64) Mac builds into one universal app, like Apple's lipo would.
import os, shutil, struct, sys, hashlib
X, A, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
MH64 = b'\xcf\xfa\xed\xfe'  # 64-bit Mach-O, little-endian
def is_macho(p):
    with open(p, 'rb') as f: return f.read(4) == MH64
def fat(paths, out):
    blobs = [open(p, 'rb').read() for p in paths]
    hdr_len = 8 + 20 * len(blobs); align = 14; off = hdr_len; arch = []; body = b''
    for b in blobs:
        cpu, sub = struct.unpack_from('<ii', b, 4)
        pad = (-off) % (1 << align); off += pad; body += b'\0' * pad
        arch.append(struct.pack('>iiIII', cpu, sub, off, len(b), align)); body += b; off += len(b)
    data = struct.pack('>II', 0xCAFEBABE, len(blobs)) + b''.join(arch)
    with open(out, 'wb') as f: f.write(data + body[0:])  # body already includes the padding after the header
if os.path.exists(OUT): shutil.rmtree(OUT)
shutil.copytree(X, OUT, symlinks=True)
merged = differ = 0
for root, dirs, files in os.walk(OUT):
    for fn in files:
        p = os.path.join(root, fn)
        if os.path.islink(p): continue
        rel = os.path.relpath(p, OUT); a = os.path.join(A, rel)
        if not os.path.exists(a): print('only in x64:', rel); continue
        if open(p, 'rb').read() == open(a, 'rb').read(): continue
        if is_macho(p) and is_macho(a):
            mode = os.stat(p).st_mode; fat([os.path.join(X, rel), a], p); os.chmod(p, mode); merged += 1
        else:
            differ += 1; print('differs (not a program):', rel)
for root, dirs, files in os.walk(A):
    for fn in files:
        a = os.path.join(root, fn); rel = os.path.relpath(a, A); p = os.path.join(OUT, rel)
        if not os.path.lexists(p):
            os.makedirs(os.path.dirname(p), exist_ok=True); shutil.copy2(a, p, follow_symlinks=False); print('added from arm64:', rel)
print('merged programs:', merged, 'other differences:', differ)
