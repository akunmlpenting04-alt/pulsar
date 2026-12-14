// Pulsar — perantara CoinGecko API & data dompet. Kunci disimpan sebagai secret CG_KEY di Cloudflare, tidak pernah ada di APK.
const ALLOW = [/^\/onchain\/networks\/solana\/(trending_pools|new_pools|pools)(\/[A-Za-z0-9]+)?$/, /^\/onchain\/networks\/solana\/tokens\/[A-Za-z0-9]+(\/pools)?$/, /^\/onchain\/networks\/solana\/pools\/[A-Za-z0-9]+\/ohlcv\/(minute|hour|day)$/, /^\/simple\/price$/, /^\/coins\/markets$/, /^\/coins\/categories$/, /^\/global$/, /^\/search\/trending$/, /^\/ping$/];
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "content-type" };
// Data dompet (hanya baca) lewat Helius. Kunci disimpan sebagai secret HELIUS_KEY, tidak pernah ada di APK.
const RPC_OK = ["getBalance", "getTokenAccountsByOwner", "getSignaturesForAddress", "getTransaction", "getPriorityFeeEstimate", "getTokenLargestAccounts", "getAccountInfo"];
export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(radarTrack(env)); },
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    const u = new URL(req.url);
    if (u.pathname === "/ws") return live(req, env);
    if (u.pathname === "/radar-track") { const v = env.TRACK ? await env.TRACK.get("track") : null; return new Response(v || '{"signals":[],"updated":0}', { headers: Object.assign({ "content-type": "application/json", "Cache-Control": "public, max-age=60" }, CORS) }); }
    if (req.method === "POST" && u.pathname === "/ai") return ai(req, env);
    if (u.pathname === "/news") return news(env);
    if (req.method === "POST" && u.pathname === "/rpc") {
      if (!env.HELIUS_KEY) return new Response("HELIUS_KEY belum dipasang", { status: 503, headers: CORS });
      let b; try { b = await req.json(); } catch (e) { return new Response("bad json", { status: 400, headers: CORS }); }
      if (!b || Array.isArray(b) || !RPC_OK.includes(b.method)) return new Response("not allowed", { status: 403, headers: CORS });
      const r = await fetch("https://mainnet.helius-rpc.com/?api-key=" + env.HELIUS_KEY, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: b.method, params: b.params || [] }) });
      return new Response(r.body, { status: r.status, headers: Object.assign({ "content-type": "application/json" }, CORS) });
    }
    if (req.method !== "GET") return new Response("method", { status: 405, headers: CORS });
    if (u.pathname === "/") return new Response("Pulsar proxy OK", { headers: CORS });
    if (!ALLOW.some(r => r.test(u.pathname))) return new Response("not allowed", { status: 403, headers: CORS });
    if (!env.CG_KEY) return new Response("CG_KEY belum dipasang", { status: 503, headers: CORS });
    const target = "https://pro-api.coingecko.com/api/v3" + u.pathname + u.search;
    const cache = caches.default, ck = new Request(target, { method: "GET" });
    let r = await cache.match(ck);
    if (!r) {
      const up = await fetch(target, { headers: { "x-cg-pro-api-key": env.CG_KEY, accept: "application/json" } });
      r = new Response(up.body, { status: up.status, headers: { "content-type": "application/json", "Cache-Control": "public, max-age=" + (/^\/(coins\/markets|simple\/price)/.test(u.pathname) ? 10 : /^\/(global|search|coins\/categories)/.test(u.pathname) ? 120 : 30) } });
      if (up.status === 200) ctx.waitUntil(cache.put(ck, r.clone()));
    }
    const out = new Response(r.body, r); Object.entries(CORS).forEach(([k, v]) => out.headers.set(k, v)); out.headers.delete("set-cookie");
    return out;
  }
};

/* Live data: aplikasi tersambung ke /ws, Worker meneruskan ke CoinGecko WebSocket dengan kunci di server.
   Hanya channel & jaringan Solana yang diizinkan, maksimal 6 pool per pesan. */
const WS_CH = ["CGSimplePrice", "OnchainTrade", "OnchainOHLCV", "OnchainNewToken", "OnchainPoolStats"];
function okMsg(t) {
  let m; try { m = JSON.parse(t); } catch (e) { return false; }
  if (!m || !["subscribe", "unsubscribe", "message"].includes(m.command)) return false;
  let id; try { id = JSON.parse(m.identifier); } catch (e) { return false; }
  if (!id || !WS_CH.includes(id.channel)) return false;
  if (m.command !== "message") return true;
  let d; try { d = JSON.parse(m.data); } catch (e) { return false; }
  const pools = d["network_id:pool_addresses"];
  if (pools && (!Array.isArray(pools) || pools.length > 6 || pools.some(x => !/^solana:[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x)))) return false;
  if (d.network_ids && (!Array.isArray(d.network_ids) || d.network_ids.some(n => n !== "solana"))) return false;
  if (d.coin_id && (!Array.isArray(d.coin_id) || d.coin_id.length > 10)) return false;
  return true;
}
async function live(req, env) {
  if (req.headers.get("Upgrade") !== "websocket") return new Response("websocket only", { status: 426, headers: CORS });
  if (!env.CG_KEY) return new Response("CG_KEY belum dipasang", { status: 503, headers: CORS });
  let up; try { up = await fetch("https://stream.coingecko.com/v1", { headers: { Upgrade: "websocket", "x-cg-pro-api-key": env.CG_KEY } }); } catch (e) { return new Response("upstream", { status: 502, headers: CORS }); }
  const us = up.webSocket; if (!us) return new Response("upstream " + up.status, { status: 502, headers: CORS });
  us.accept();
  const pair = new WebSocketPair(), client = pair[0], me = pair[1]; me.accept();
  me.addEventListener("message", e => { if (typeof e.data === "string" && e.data.length < 4000 && okMsg(e.data)) { try { us.send(e.data); } catch (x) {} } });
  us.addEventListener("message", e => { try { me.send(e.data); } catch (x) {} });
  const end = () => { try { me.close(1000, "end"); } catch (x) {} try { us.close(1000, "end"); } catch (x) {} };
  me.addEventListener("close", end); me.addEventListener("error", end); us.addEventListener("close", end); us.addEventListener("error", end);
  return new Response(null, { status: 101, webSocket: client });
}

/* Pulsar Intelligence: pertanyaan pengguna + data TERBARU yang diambil server saat itu juga
   (CoinGecko: pasar, koin yang disebut di pertanyaan, ekosistem & meme Solana, global, trending, kategori;
   Solana RPC: TPS & epoch) -> model AI lewat Vikey. Angka hanya boleh dari DATA. Maks 8 pertanyaan/menit per IP. */
const STOP = new Set("what why how is are the a an of to in on for and or vs versus with today now price harga kenapa apa bagaimana berapa yang dan atau di ke dari ini itu hari sekarang naik turun coin koin token solana sol market pasar crypto kripto me my i you is it does do will can should bisa akan apakah tolong jelaskan explain".split(" "));
async function ai(req, env) {
  const H = Object.assign({ "content-type": "application/json" }, CORS);
  if (!env.VIKEY_KEY || !env.VIKEY_BASE || !env.VIKEY_MODEL) return new Response(JSON.stringify({ error: "AI belum dipasang" }), { status: 503, headers: H });
  const ip = req.headers.get("cf-connecting-ip") || "x", slot = Math.floor(Date.now() / 60000), rk = new Request("https://rl.pulsar/" + ip + "/" + slot);
  const hit = await caches.default.match(rk), n = hit ? +(await hit.text()) : 0;
  if (n >= 8) return new Response(JSON.stringify({ error: "Terlalu banyak pertanyaan, tunggu sebentar" }), { status: 429, headers: H });
  await caches.default.put(rk, new Response(String(n + 1), { headers: { "Cache-Control": "max-age=70" } }));
  let b; try { b = await req.json(); } catch (e) { return new Response(JSON.stringify({ error: "bad json" }), { status: 400, headers: H }); }
  const q = String(b.q || "").slice(0, 500).trim(), en = b.lang === "en", lang = en ? "English" : "Bahasa Indonesia", ctx = b.ctx ? JSON.stringify(b.ctx).slice(0, 5000) : "";
  const hist = Array.isArray(b.h) ? b.h.slice(-3).map(x => ({ q: String(x.q || "").slice(0, 300), a: String(x.a || "").slice(0, 900) })) : [];
  if (!q) return new Response(JSON.stringify({ error: "empty" }), { status: 400, headers: H });
  const cg = p => fetch("https://pro-api.coingecko.com/api/v3" + p, { headers: { "x-cg-pro-api-key": env.CG_KEY, accept: "application/json" } }).then(r => r.ok ? r.json() : null).catch(() => null);
  const rpc = (m, pr) => env.HELIUS_KEY ? fetch("https://mainnet.helius-rpc.com/?api-key=" + env.HELIUS_KEY, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: m, params: pr || [] }) }).then(r => r.json()).then(j => j.result).catch(() => null) : Promise.resolve(null);
  // koin yang disebut di pertanyaan (dan pertanyaan sebelumnya): cari id-nya lewat CoinGecko /search
  // ticker ditulis huruf besar / pakai $ (JUP, $BONK) dicocokkan ke simbol; kata biasa hanya dicocokkan ke NAMA koin besar (peringkat <= 1000)
  const raw = (q + " " + hist.map(x => x.q).join(" ")).replace(/[^\w$.\- ]/g, " ").split(/\s+/).filter(Boolean);
  const words = [...new Map(raw.map(w => { const tick = /^\$/.test(w) || /^[A-Z0-9]{2,8}$/.test(w), c = w.replace(/^\$/, ""); return [c.toLowerCase(), { w: c, tick }]; })).values()]
    .filter(x => x.w.length >= 2 && x.w.length <= 24 && !STOP.has(x.w.toLowerCase())).sort((a, b) => b.tick - a.tick).slice(0, 4);
  const found = (await Promise.all(words.map(x => cg("/search?query=" + encodeURIComponent(x.w))))).map((r, i) => { const x = words[i], lw = x.w.toLowerCase(); if (!r || !r.coins) return null;
    const c = (x.tick && r.coins.find(k => k.symbol && k.symbol.toLowerCase() === lw)) || r.coins.find(k => k.name && k.name.toLowerCase() === lw && k.market_cap_rank && k.market_cap_rank <= 1000); return c ? c.id : null; }).filter(Boolean);
  const base = ["solana", "bitcoin", "ethereum", "jupiter-exchange-solana", "bonk", "dogwifcoin", "jito-governance-token", "raydium", "pyth-network"];
  const ids = [...new Set(found.concat(base))].slice(0, 16).join(",");
  const ts = new Date().toISOString();
  const [mk, eco, meme, gl, tr, cats, perf, ep] = await Promise.all([
    cg("/coins/markets?vs_currency=usd&ids=" + ids + "&price_change_percentage=1h,24h,7d,30d"),
    cg("/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=15&price_change_percentage=24h,7d"),
    cg("/coins/markets?vs_currency=usd&category=solana-meme-coins&order=market_cap_desc&per_page=10&price_change_percentage=24h,7d"),
    cg("/global"), cg("/search/trending"), cg("/coins/categories?order=market_cap_desc"),
    rpc("getRecentPerformanceSamples", [4]), rpc("getEpochInfo")]);
  const row = c => ({ id: c.id, sym: c.symbol, name: c.name, price_usd: c.current_price, mcap: c.market_cap, rank: c.market_cap_rank, vol_24h: c.total_volume, ch_1h: c.price_change_percentage_1h_in_currency, ch_24h: c.price_change_percentage_24h_in_currency != null ? c.price_change_percentage_24h_in_currency : c.price_change_percentage_24h, ch_7d: c.price_change_percentage_7d_in_currency, ch_30d: c.price_change_percentage_30d_in_currency, high_24h: c.high_24h, low_24h: c.low_24h, ath: c.ath, ath_change_pct: c.ath_change_percentage });
  const tps = perf && perf.length ? Math.round(perf.reduce((s, x) => s + x.numTransactions / x.samplePeriodSecs, 0) / perf.length) : null;
  const tpsUser = perf && perf.length && perf[0].numNonVoteTransactions != null ? Math.round(perf.reduce((s, x) => s + (x.numNonVoteTransactions || 0) / x.samplePeriodSecs, 0) / perf.length) : null;
  const data = {
    timestamp_utc: ts,
    coins_asked_or_core: (mk || []).map(row),
    solana_ecosystem_top15: (eco || []).map(c => ({ sym: c.symbol, name: c.name, price_usd: c.current_price, mcap: c.market_cap, ch_24h: c.price_change_percentage_24h_in_currency, ch_7d: c.price_change_percentage_7d_in_currency })),
    solana_meme_top10: (meme || []).map(c => ({ sym: c.symbol, name: c.name, price_usd: c.current_price, mcap: c.market_cap, ch_24h: c.price_change_percentage_24h_in_currency, ch_7d: c.price_change_percentage_7d_in_currency })),
    global: gl && gl.data ? { total_mcap_usd: gl.data.total_market_cap.usd, total_vol_24h_usd: gl.data.total_volume.usd, mcap_change_24h_pct: gl.data.market_cap_change_percentage_24h_usd, btc_dom: gl.data.market_cap_percentage.btc, eth_dom: gl.data.market_cap_percentage.eth, sol_dom: gl.data.market_cap_percentage.sol } : null,
    trending_on_coingecko: tr && tr.coins ? tr.coins.slice(0, 7).map(x => ({ sym: x.item.symbol, name: x.item.name, rank: x.item.market_cap_rank, ch_24h: x.item.data && x.item.data.price_change_percentage_24h ? x.item.data.price_change_percentage_24h.usd : null })) : null,
    solana_categories: (cats || []).filter(c => /solana/.test(c.id)).slice(0, 8).map(c => ({ id: c.id, name: c.name, mcap: c.market_cap, ch_24h: c.market_cap_change_24h, vol_24h: c.volume_24h })),
    solana_network: { tps_total_incl_vote_tx: tps, tps_user_tx_excl_vote: tpsUser, epoch: ep ? ep.epoch : null, epoch_progress_pct: ep ? Math.round(ep.slotIndex / ep.slotsInEpoch * 100) : null }
  };
  const sys = `You are Pulsar Intelligence, the analyst inside Pulsar, a watch-only Solana app. Reply in the same language as the QUESTION (if unclear, ${lang}). Be accurate above all.
RULES:
- Every number, price, percentage, rank or market fact MUST come from DATA (live CoinGecko + Solana RPC, fetched ${ts}) or USER_CONTEXT. Copy numbers exactly; round sensibly. Never invent or recall prices, news, events or dates from memory.
- You MAY use general knowledge to explain concepts (what a rug pull, mint authority, TPS, staking or a memecoin is) — mark such sentences with [general knowledge].
- If DATA does not contain what is needed (e.g. news, a coin not in DATA, the reason behind a move), say clearly what is missing instead of guessing. DATA has prices and market stats, not news.
- Prices are in USD. Never convert to other currencies (no IDR/rupiah, EUR, etc.) because DATA has no exchange rates.
- Do not claim causes you cannot see in DATA; you may point to correlations visible in DATA (e.g. whole market also down).
- No buy/sell instructions, no price targets, no guaranteed predictions. If asked to predict, describe what the data shows and why it is uncertain.
- Questions unrelated to crypto/Solana: answer in one sentence that Pulsar focuses on Solana and crypto markets.
FORMAT (plain text, no markdown headers, no tables, max 170 words):
1) A direct answer in 1–2 sentences.
2) "Why:" (English) or "Alasan:" (Indonesian), then 2–4 short bullets "• ...", each ending with its source in brackets, e.g. [CoinGecko markets], [CoinGecko global], [CoinGecko trending], [CoinGecko categories], [Solana RPC], [Pulsar scan], [general knowledge].
3) "Uncertainty:" (English) or "Ketidakpastian:" (Indonesian) + low/medium/high (rendah/sedang/tinggi) + one short reason.
The "Why:"/"Alasan:" label must match the reply language. Field notes: tps_total_incl_vote_tx counts all transactions including validator votes; tps_user_tx_excl_vote counts user transactions only. ch_* fields are percentages.`;
  const msgs = [{ role: "system", content: sys }];
  hist.forEach(x => { msgs.push({ role: "user", content: x.q }); msgs.push({ role: "assistant", content: x.a }); });
  msgs.push({ role: "user", content: "DATA:\n" + JSON.stringify(data) + (ctx ? "\n\nUSER_CONTEXT:\n" + ctx : "") + "\n\nQUESTION: " + q });
  const body = { model: env.VIKEY_MODEL, temperature: 0.2, max_tokens: 700, messages: msgs };
  let r; try { r = await fetch(env.VIKEY_BASE.replace(/\/$/, "") + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + env.VIKEY_KEY }, body: JSON.stringify(body) }); } catch (e) { return new Response(JSON.stringify({ error: "AI tidak bisa dihubungi" }), { status: 502, headers: H }); }
  const j = await r.json().catch(() => null), text = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  if (!text) return new Response(JSON.stringify({ error: "AI gagal menjawab", status: r.status }), { status: 502, headers: H });
  const src = ["CoinGecko /coins/markets", "CoinGecko /global", "CoinGecko /search/trending", "CoinGecko /coins/categories"].concat(found.length ? ["CoinGecko /search (" + found.join(", ") + ")"] : []).concat(tps != null ? ["Solana RPC (Helius)"] : []).concat(ctx ? ["Pulsar on-chain scan"] : []);
  return new Response(JSON.stringify({ answer: text.trim(), ts, sources: src, coins: found, model: env.VIKEY_MODEL }), { headers: H });
}

/* Berita Solana: RSS Cointelegraph (tag Solana), Decrypt & CoinDesk (difilter kata kunci Solana), dengan gambar. Cache 10 menit. */
const FEEDS = [["Cointelegraph", "https://cointelegraph.com/rss/tag/solana", 0], ["Decrypt", "https://decrypt.co/feed", 1], ["CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/?outputType=xml", 1]];
const SOLKEY = /\b(solana|sol|phantom|jupiter|raydium|pump\.fun|pumpswap|firedancer|alpenglow|bonk|jito|helius|meteora|orca|seeker|saga|wif)\b/i;
const ent = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;|&#8217;|&#8216;/g, "'").replace(/&quot;|&#8220;|&#8221;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
async function news(env) {
  const ck = new Request("https://cache.pulsar/news-v3"), c = await caches.default.match(ck);
  if (c) return new Response(c.body, { headers: Object.assign({ "content-type": "application/json", "Cache-Control": "public, max-age=300" }, CORS) });
  const all = [], seen = new Set();
  await Promise.all(FEEDS.map(async ([name, url, filt]) => {
    try { const x = await (await fetch(url, { headers: { "user-agent": "Mozilla/5.0 PulsarNews" } })).text();
      const items = x.match(/<item[ >][\s\S]*?<\/item>/g) || [];
      for (const it of items.slice(0, 30)) {
        const g = t => { const m = it.match(new RegExp("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">")); return m ? ent(m[1]) : ""; };
        const t = g("title"), u = g("link"), d = g("description"), pd = g("pubDate");
        if (!t || !u) continue; if (filt && !SOLKEY.test(t + " " + d)) continue;
        const k = t.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40); if (seen.has(k)) continue; seen.add(k);
        const im = (it.match(/<media:content[^>]*url="([^"]+)"/) || it.match(/<enclosure[^>]*url="([^"]+)"/) || it.match(/<media:thumbnail[^>]*url="([^"]+)"/) || it.match(/<img[^>]*src="([^"]+)"/) || [])[1] || null;
        const tag = /hack|exploit|breach|drain|stolen|attack|scam|vulnerab/i.test(t) ? "security" : /etf|sec\b|regulat|law|court|government/i.test(t) ? "policy" : /price|rally|surge|drop|fall|plunge|bull|bear|record|high|low/i.test(t) ? "market" : "ecosystem";
        all.push({ id: k, t, d: d.slice(0, 240), u, s: name, at: Date.parse(pd) || 0, img: im ? im.replace(/&amp;/g, "&") : null, tag });
      }
    } catch (e) {}
  }));
  all.sort((a, b) => b.at - a.at);
  const top = all.slice(0, 30);
  // judul berbahasa Indonesia (sekali per 10 menit, lewat AI) supaya aplikasi tidak bergantung pada penerjemah di HP
  if (top.length && env && env.VIKEY_KEY && env.VIKEY_BASE && env.VIKEY_MODEL) try {
    const r = await fetch(env.VIKEY_BASE.replace(/\/$/, "") + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + env.VIKEY_KEY },
      body: JSON.stringify({ model: env.VIKEY_MODEL, temperature: 0, messages: [
        { role: "system", content: "Terjemahkan setiap judul berita kripto ke Bahasa Indonesia yang alami dan singkat. Nama proyek, token, perusahaan, dan angka tetap sama. Balas HANYA array JSON berisi string, urutan dan jumlah sama persis dengan input." },
        { role: "user", content: JSON.stringify(top.map(n => n.t)) }] }) });
    const j = await r.json(); let txt = (((j.choices || [])[0] || {}).message || {}).content || "";
    txt = txt.slice(txt.indexOf("["), txt.lastIndexOf("]") + 1); const arr = JSON.parse(txt);
    if (Array.isArray(arr) && arr.length === top.length) top.forEach((n, i) => { if (typeof arr[i] === "string" && arr[i].trim()) n.ti = arr[i].trim().slice(0, 220); });
  } catch (e) {}
  const body = JSON.stringify({ ok: true, at: Date.now(), items: top });
  if (all.length) await caches.default.put(ck, new Response(body, { headers: { "Cache-Control": "max-age=600" } }));
  return new Response(body, { headers: Object.assign({ "content-type": "application/json", "Cache-Control": "public, max-age=300" }, CORS) });
}

/* Rekam jejak Radar di server (Cron tiap 15 menit, disimpan di KV "TRACK"):
   setiap pool yang skornya "Panas" dicatat SEMUA (tanpa dipilih), lalu dinilai dari candle 15 menit CoinGecko
   pada +15m, +1j, +4j, +24j. Rumus skor sama persis dengan assets/radar.js. */
const RPATHS = ["/onchain/networks/solana/trending_pools?include=base_token&duration=1h", "/onchain/networks/solana/new_pools?include=base_token", "/onchain/networks/solana/pools?include=base_token&sort=h24_volume_usd_desc"];
const HZ = [["m15", 15 * 60e3], ["h1", 3600e3], ["h4", 4 * 3600e3], ["h24", 24 * 3600e3]];
const nn = v => { v = parseFloat(v); return isFinite(v) ? v : 0; };
function rparse(j) {
  const inc = {}; (j.included || []).forEach(t => { inc[t.id] = t.attributes; });
  return (j.data || []).map(d => { const a = d.attributes, bt = d.relationships.base_token.data.id, t = inc[bt] || {}, v = a.volume_usd || {}, pc = a.price_change_percentage || {}, tx = a.transactions || {}, h1 = tx.h1 || {}, m15 = tx.m15 || {};
    return { addr: bt.replace(/^solana_/, ""), pool: a.address, sym: t.symbol || (a.name || "").split(" / ")[0], name: t.name || a.name, price: nn(a.base_token_price_usd), fdv: nn(a.fdv_usd), liq: nn(a.reserve_in_usd),
      vol: { m15: nn(v.m15), h1: nn(v.h1), h24: nn(v.h24) }, ch: { m15: nn(pc.m15), h1: nn(pc.h1), h24: nn(pc.h24) }, tx: { b: nn(h1.buys), s: nn(h1.sells), buyers: nn(h1.buyers), sellers: nn(h1.sellers), traders: nn(h1.unique_traders) }, created: Date.parse(a.pool_created_at) }; });
}
function rscore(p) {
  const accel = p.vol.h24 > 0 && p.vol.h1 > 0 ? p.vol.h1 * 24 / p.vol.h24 : 1, accel15 = p.vol.h1 > 0 && p.vol.m15 > 0 ? p.vol.m15 * 4 / p.vol.h1 : 1;
  const wt = p.tx.buyers + p.tx.sellers, buyW = wt ? p.tx.buyers / wt : .5, ageH = p.created ? (Date.now() - p.created) / 3600e3 : 999, lg = x => Math.log2(Math.max(x, .05));
  let m = 0; m += Math.max(-12, Math.min(16, lg(accel) * 6)); m += Math.max(-6, Math.min(8, lg(accel15) * 5)); m += Math.max(-12, Math.min(12, (buyW - .5) * 40));
  m += Math.max(-10, Math.min(10, Math.sign(p.ch.h1) * Math.log10(1 + Math.abs(p.ch.h1)) * 6)); m += Math.max(-4, Math.min(4, p.ch.m15 / 4)); m += Math.min(6, Math.log10(1 + p.tx.traders) * 2);
  m = 100 / (1 + Math.exp(-m / 18));
  let r = 0; if (p.liq < 15000) r += 35; else if (p.liq < 50000) r += 15; if (ageH < 2) r += 20; else if (ageH < 24) r += 8;
  if (p.fdv && p.liq && p.fdv / p.liq > 40) r += 15; if (buyW < .4 && wt > 20) r += 15; if (p.ch.h1 < -20) r += 15; if (p.ch.h24 > 500) r += 10;
  p.mom = Math.round(Math.max(0, Math.min(100, m))); p.risk = Math.round(Math.min(100, r)); p.kind = p.risk >= 50 ? "waspada" : p.mom >= 65 ? "panas" : "lain"; return p;
}
async function radarTrack(env) {
  if (!env.TRACK || !env.CG_KEY) return;
  const cg = p => fetch("https://pro-api.coingecko.com/api/v3" + p, { headers: { "x-cg-pro-api-key": env.CG_KEY, accept: "application/json" } }).then(r => r.ok ? r.json() : Promise.reject(new Error("cg " + r.status)));
  const now = Date.now(), st = JSON.parse((await env.TRACK.get("track")) || '{"signals":[]}'); let sig = (st.signals || []).filter(x => now - x.t < 7 * 864e5);
  const m = {}; for (const p of RPATHS) { try { rparse(await cg(p)).forEach(x => { m[x.pool] = m[x.pool] || x; }); } catch (e) {} }
  Object.values(m).map(rscore).forEach(p => { if (p.kind === "panas" && p.price > 0 && !sig.some(x => x.a === p.addr && now - x.t < 864e5)) sig.push({ a: p.addr, pool: p.pool, s: p.sym, t: now, p: p.price, m: p.mom, r: {} }); });
  const due = sig.filter(x => HZ.some(([k, ms]) => x.r[k] === undefined && now - x.t >= ms + 5 * 60e3)).slice(0, 18);
  for (const x of due) {
    try {
      const j = await cg(`/onchain/networks/solana/pools/${x.pool}/ohlcv/minute?aggregate=15&limit=200&currency=usd&token=base`);
      const list = (j.data.attributes.ohlcv_list || []).map(c => [c[0] * 1000, +c[4]]).sort((a, b) => a[0] - b[0]);
      HZ.forEach(([k, ms]) => { if (x.r[k] !== undefined || now - x.t < ms + 5 * 60e3) return; const at = x.t + ms; let px = null; for (const c of list) { if (c[0] + 15 * 60e3 <= at) px = c[1]; else break; } if (px == null && list.length) px = list[0][1]; x.r[k] = px > 0 ? +((px / x.p - 1) * 100).toFixed(2) : "gone"; });
    } catch (e) { if (/404/.test(String(e.message))) HZ.forEach(([k, ms]) => { if (x.r[k] === undefined && now - x.t >= ms) x.r[k] = "gone"; }); }
  }
  sig = sig.slice(-400);
  await env.TRACK.put("track", JSON.stringify({ updated: now, since: st.since || now, signals: sig }));
}
