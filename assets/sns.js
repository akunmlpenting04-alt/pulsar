// .sol -> alamat pemilik (Solana Name Service), dihitung on-chain tanpa layanan pihak ketiga
(function (root) {
  const AL = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const b58e = b => { let d = [], s = ""; for (const x of b) { let c = x; for (let j = 0; j < d.length; j++) { c += d[j] << 8; d[j] = c % 58; c = (c / 58) | 0; } while (c) { d.push(c % 58); c = (c / 58) | 0; } } for (const x of b) { if (x) break; s += "1"; } return s + d.reverse().map(i => AL[i]).join(""); };
  const b58d = s => { const b = []; for (const ch of s) { let c = AL.indexOf(ch); if (c < 0) throw new Error("b58"); for (let j = 0; j < b.length; j++) { c += b[j] * 58; b[j] = c & 255; c >>= 8; } while (c) { b.push(c & 255); c >>= 8; } } for (const ch of s) { if (ch !== "1") break; b.push(0); } return new Uint8Array(b.reverse()); };
  const P = 2n ** 255n - 19n, D = (-121665n * inv(121666n)) % P;
  function pw(b, e) { let r = 1n; b %= P; while (e > 0n) { if (e & 1n) r = r * b % P; b = b * b % P; e >>= 1n; } return r; }
  function inv(x) { return pw((x % P + P) % P, P - 2n); }
  // apakah 32 byte ini titik sah di kurva ed25519 (PDA harus BUKAN titik kurva)
  function onCurve(bytes) {
    const b = bytes.slice(); b[31] &= 0x7f; let y = 0n; for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(b[i]);
    if (y >= P) return false;
    const y2 = y * y % P, u = (y2 - 1n + P) % P, v = (D * y2 + 1n) % P, x2 = u * inv(v) % P;
    if (x2 === 0n) return true;
    return pw(x2, (P - 1n) / 2n) === 1n;
  }
  const sha = async parts => { const len = parts.reduce((a, p) => a + p.length, 0), all = new Uint8Array(len); let o = 0; parts.forEach(p => { all.set(p, o); o += p.length; }); return new Uint8Array(await crypto.subtle.digest("SHA-256", all)); };
  const enc = s => new TextEncoder().encode(s);
  async function pda(seeds, prog) {
    for (let bump = 255; bump >= 0; bump--) { const h = await sha(seeds.concat([new Uint8Array([bump]), prog, enc("ProgramDerivedAddress")])); if (!onCurve(h)) return h; }
    throw new Error("no pda");
  }
  const NAME_PROG = b58d("namesLPneVptA9Z5rqUDD9tMTWEJwofgaYwp8cawRkX"), SOL_TLD = b58d("58PwtjSDuFHuUkYjH9BYnnQKHfwo9reZhC2zMJv9JPkx");
  async function domainKey(name) { const h = await sha([enc("SPL Name Service" + name)]); return b58e(await pda([h, new Uint8Array(32), SOL_TLD], NAME_PROG)); }
  root.SNS = { domainKey, b58e, b58d, onCurve };
})(typeof window !== "undefined" ? window : globalThis);
