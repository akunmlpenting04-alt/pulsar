package com.pulsar.solana;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;

/** Ambil data publik (tanpa key) dari sumber yang diizinkan saja. Beberapa respons besar diringkas di sini supaya HP ringan. */
public class Net {
    static final String UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36";
    static final String[] HOSTS = {"api.exchange.coinbase.com", "api.dexscreener.com", "api.geckoterminal.com", "api.rugcheck.xyz", "api.llama.fi", "stablecoins.llama.fi",
            "api.mainnet-beta.solana.com", "translate.googleapis.com", "cointelegraph.com", "decrypt.co",
            "www.coindesk.com", "feeds.finance.yahoo.com", "solana-rpc.publicnode.com", "indodax.com", "open.er-api.com", "pulsar-api.bsvk-news-ai-cloud.workers.dev"};

    static boolean allowed(String url) {
        try { URL u = new URL(url); if (!"https".equals(u.getProtocol())) return false; String h0 = u.getHost().toLowerCase(java.util.Locale.ROOT); for (String h : HOSTS) if (h.equalsIgnoreCase(h0)) return true; } catch (Exception ignored) { }
        return false;
    }

    public static String request(String url, String body, int timeout) throws Exception {
        if (!allowed(url)) throw new Exception("Sumber tidak diizinkan");
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(timeout); c.setReadTimeout(timeout); c.setRequestProperty("User-Agent", UA);
        c.setRequestProperty("Accept", "application/json, application/rss+xml, application/xml, text/xml, */*");
        if (body != null) { c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json");
            OutputStream o = c.getOutputStream(); o.write(body.getBytes("UTF-8")); o.close(); }
        int code = c.getResponseCode();
        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
        ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
        if (in != null) { while ((n = in.read(b)) > 0) { bo.write(b, 0, n); if (bo.size() > 12_000_000) break; } in.close(); }
        String s = bo.toString("UTF-8");
        if (code == 429) throw new Exception("Terlalu banyak permintaan, coba sebentar lagi");
        if (code >= 400) throw new Exception("HTTP " + code);
        return s;
    }

    /** filter: ringkas respons besar sebelum dikirim ke tampilan. */
    static final String[] RPCS = {"https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"};
    static int rpcI = 0;
    /** Node Solana publik sering sibuk/menolak: coba node lain otomatis. */
    static String rpc(String body) throws Exception {
        Exception last = null;
        // data dompet (riwayat lengkap, isi token) dijawab penuh oleh node utama Solana; node lain kadang memangkas/menolak
        boolean wallet = body.contains("getTokenAccountsByOwner"); // node lain menolak daftar token
        // data dompet lewat proxy Pulsar (Helius, kunci di server) -> lengkap & tidak ditolak operator seluler
        if (body.contains("getTokenAccountsByOwner") || body.contains("getSignaturesForAddress") || body.contains("getTransaction") || body.contains("getTokenLargestAccounts")) {
            try { String s = request("https://pulsar-api.bsvk-news-ai-cloud.workers.dev/rpc", body, 20000); if (s.contains("\"result\"")) return s; } catch (Exception e) { last = e; }
        }
        for (int k = 0; k < RPCS.length * 2; k++) {
            int i = wallet ? (1 + k) % RPCS.length : (rpcI + k) % RPCS.length;
            if (k == RPCS.length) Thread.sleep(1200);
            try { String s = request(RPCS[i], body, 20000); if (s.contains("\"error\"") && !s.contains("\"result\"")) throw new Exception(new JSONObject(s).optJSONObject("error").optString("message", "RPC error")); if (!wallet) rpcI = i; return s; }
            catch (Exception e) { last = e; }
        }
        throw last == null ? new Exception("Node Solana tidak menjawab") : last;
    }
    public static String get(String url, String body, String filter) throws Exception {
        String s = url.equals("rpc:") ? rpc(body) : request(url, body, 20000);
        if (filter == null || filter.isEmpty()) return s;
        if (filter.equals("llama")) {           // ringkasan dexs / fees: total + 8 protokol teratas
            JSONObject j = new JSONObject(s), o = new JSONObject();
            for (String k : new String[]{"total24h", "total48hto24h", "total7d", "total30d", "change_1d", "change_7d", "change_1m", "totalAllTime"}) if (j.has(k)) o.put(k, j.opt(k));
            JSONArray ps = j.optJSONArray("protocols"), top = new JSONArray();
            if (ps != null) {
                java.util.ArrayList<JSONObject> l = new java.util.ArrayList<>();
                for (int i = 0; i < ps.length(); i++) { JSONObject p = ps.optJSONObject(i); if (p != null && p.optDouble("total24h", 0) > 0) l.add(p); }
                java.util.Collections.sort(l, new java.util.Comparator<JSONObject>() { public int compare(JSONObject a, JSONObject c) { return Double.compare(c.optDouble("total24h", 0), a.optDouble("total24h", 0)); } });
                for (int i = 0; i < Math.min(8, l.size()); i++) { JSONObject p = l.get(i); top.put(new JSONObject().put("n", p.optString("displayName", p.optString("name"))).put("c", p.optString("category")).put("v", p.optDouble("total24h", 0)).put("ch", p.optDouble("change_1d", 0))); }
            }
            return o.put("top", top).toString();
        }
        if (filter.equals("tvl")) {             // 120 hari terakhir
            JSONArray a = new JSONArray(s), o = new JSONArray();
            for (int i = Math.max(0, a.length() - 120); i < a.length(); i++) { JSONObject p = a.getJSONObject(i); o.put(new JSONArray().put(p.optLong("date")).put(p.optDouble("tvl"))); }
            return o.toString();
        }
        if (filter.equals("stable")) {
            JSONArray a = new JSONArray(s);
            for (int i = 0; i < a.length(); i++) { JSONObject p = a.getJSONObject(i); if ("Solana".equals(p.optString("name"))) return new JSONObject().put("usd", p.optJSONObject("totalCirculatingUSD").optDouble("peggedUSD", 0)).toString(); }
            return "{}";
        }
        if (filter.equals("vote")) {            // ringkas daftar validator
            JSONObject r = new JSONObject(s).getJSONObject("result"); JSONArray cur = r.getJSONArray("current"), del = r.getJSONArray("delinquent");
            double stake = 0, delStake = 0; for (int i = 0; i < cur.length(); i++) stake += cur.getJSONObject(i).optDouble("activatedStake", 0);
            for (int i = 0; i < del.length(); i++) delStake += del.getJSONObject(i).optDouble("activatedStake", 0);
            java.util.ArrayList<Double> st = new java.util.ArrayList<>(); for (int i = 0; i < cur.length(); i++) st.add(cur.getJSONObject(i).optDouble("activatedStake", 0));
            java.util.Collections.sort(st, java.util.Collections.reverseOrder()); double acc = 0; int nak = 0; for (double v : st) { acc += v; nak++; if (acc > stake / 3) break; }
            return new JSONObject().put("active", cur.length()).put("delinquent", del.length()).put("stake", stake / 1e9).put("delStake", delStake / 1e9).put("nakamoto", nak).toString();
        }
        if (filter.equals("rug")) {             // laporan RugCheck lengkap → hanya bagian penting
            JSONObject j = new JSONObject(s), o = new JSONObject();
            for (String k : new String[]{"mint", "creator", "mintAuthority", "freezeAuthority", "score", "score_normalised", "rugged", "totalHolders", "totalMarketLiquidity", "totalLPProviders", "graphInsidersDetected", "launchpad", "deployPlatform", "detectedAt", "price", "creatorBalance"}) if (j.has(k)) o.put(k, j.opt(k));
            JSONObject tm = j.optJSONObject("tokenMeta"); if (tm != null) o.put("name", tm.optString("name")).put("symbol", tm.optString("symbol")).put("mutable", tm.optBoolean("mutable"));
            JSONObject tk = j.optJSONObject("token"); if (tk != null) o.put("supply", tk.optDouble("supply", 0)).put("decimals", tk.optInt("decimals"));
            JSONObject fm = j.optJSONObject("fileMeta"); if (fm != null) o.put("image", fm.optString("image"));
            o.put("risks", j.optJSONArray("risks") == null ? new JSONArray() : j.optJSONArray("risks"));
            JSONArray th = j.optJSONArray("topHolders"), t2 = new JSONArray(); double top10 = 0;
            if (th != null) for (int i = 0; i < th.length(); i++) { JSONObject h = th.getJSONObject(i); if (i < 10) top10 += h.optDouble("pct", 0);
                if (i < 10) t2.put(new JSONObject().put("a", h.optString("owner", h.optString("address"))).put("p", h.optDouble("pct", 0)).put("in", h.optBoolean("insider"))); }
            o.put("top", t2).put("top10", top10);
            JSONArray mk = j.optJSONArray("markets"); double lpl = 0; int mn = 0; JSONArray m2 = new JSONArray();
            if (mk != null) for (int i = 0; i < mk.length(); i++) { JSONObject m = mk.getJSONObject(i); JSONObject lp = m.optJSONObject("lp"); double pct = lp == null ? 0 : lp.optDouble("lpLockedPct", 0);
                if (i < 5) m2.put(new JSONObject().put("t", m.optString("marketType")).put("lock", pct).put("usd", lp == null ? 0 : lp.optDouble("quoteUSD", 0) + lp.optDouble("baseUSD", 0))); lpl += pct; mn++; }
            o.put("markets", m2).put("lpLocked", mn > 0 ? lpl / mn : 0);
            JSONArray ins = j.optJSONArray("insiderNetworks"); o.put("insiderNets", ins == null ? 0 : ins.length());
            return o.toString();
        }
        return s;
    }

    public static String translate(String s) {
        try {
            String body = request("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=id&dt=t&q=" + URLEncoder.encode(s, "UTF-8"), null, 10000);
            JSONArray a = new JSONArray(body).getJSONArray(0); StringBuilder sb = new StringBuilder();
            for (int i = 0; i < a.length(); i++) sb.append(a.getJSONArray(i).optString(0));
            String r = sb.toString().trim(); return r.isEmpty() ? s : r;
        } catch (Exception e) { return s; }
    }
}
