package com.pulsar.solana;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;

/** Alarm harga (SOL & token pantauan) dicek berkala walau aplikasi ditutup (Android membatasi minimal ±15 menit). */
public class AlarmJob extends JobService {
    static final int ID = 4401;
    static final String CH = "sol_alarm";

    public static void ensureChannel(Context c) {
        if (android.os.Build.VERSION.SDK_INT < 26) return;
        try { Class<?> k = Class.forName("android.app.NotificationChannel");
            Object ch = k.getConstructor(String.class, CharSequence.class, int.class).newInstance(CH, "Alarm harga", 4);
            k.getMethod("enableVibration", boolean.class).invoke(ch, true);
            NotificationManager.class.getMethod("createNotificationChannel", k).invoke(c.getSystemService(NOTIFICATION_SERVICE), ch);
        } catch (Throwable ignored) { }
    }

    public static void schedule(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(JOB_SCHEDULER_SERVICE); if (js == null) return;
        SharedPreferences sp = c.getSharedPreferences("sol", MODE_PRIVATE);
        String a = sp.getString("alarms", ""); boolean radar = !"0".equals(sp.getString("newsAlert", "1")) || "1".equals(sp.getString("radarAlert", "")) || sp.getString("radarWatch", "[]").length() > 4 || sp.getString("walletWatch", "[]").length() > 4;
        int[] wid = android.appwidget.AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, PriceWidget.class));
        if ((a.isEmpty() || a.equals("[]")) && !radar && (wid == null || wid.length == 0)) { js.cancel(ID); return; }
        js.schedule(new JobInfo.Builder(ID, new ComponentName(c, AlarmJob.class)).setPeriodic(15 * 60 * 1000L)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    public static void notify(Context c, int id, String title, String text) {
        ensureChannel(c);
        PendingIntent pi = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(c);
        if (android.os.Build.VERSION.SDK_INT >= 26) try { Notification.Builder.class.getMethod("setChannelId", String.class).invoke(b, CH); } catch (Throwable ignored) { }
        b.setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true).setContentIntent(pi);
        ((NotificationManager) c.getSystemService(NOTIFICATION_SERVICE)).notify(id, b.build());
    }

    /** Cek semua alarm; alarm yang sudah kena ditandai "done" supaya tidak berbunyi berulang. */
    public static void check(Context c) {
        SharedPreferences sp = c.getSharedPreferences("sol", MODE_PRIVATE);
        try {
            JSONArray a = new JSONArray(sp.getString("alarms", "[]")); boolean ch = false;
            for (int i = 0; i < a.length(); i++) {
                JSONObject al = a.getJSONObject(i); if (al.optBoolean("done")) continue;
                double px;
                if ("SOL".equals(al.optString("k"))) px = new JSONArray(Net.request("https://pulsar-api.bsvk-news-ai-cloud.workers.dev/coins/markets?vs_currency=usd&ids=solana", null, 15000)).getJSONObject(0).getDouble("current_price");
                else { JSONArray p = new JSONArray(Net.request("https://api.dexscreener.com/tokens/v1/solana/" + al.getString("k"), null, 15000)); if (p.length() == 0) continue; px = p.getJSONObject(0).optDouble("priceUsd", 0); }
                if (px <= 0) continue;
                double t = al.getDouble("p"); boolean up = al.optBoolean("up");
                if ((up && px >= t) || (!up && px <= t)) {
                    al.put("done", true).put("hit", px).put("at", System.currentTimeMillis()); ch = true;
                    notify(c, 100 + i, "Alarm " + al.optString("s", "SOL") + (up ? " naik" : " turun"), al.optString("s", "SOL") + " sekarang $" + fmt(px) + " — menembus " + (up ? "ke atas " : "ke bawah ") + "$" + fmt(t));
                }
            }
            if (ch) sp.edit().putString("alarms", a.toString()).apply();
        } catch (Exception ignored) { }
    }
    /* ---- Radar: koin "panas" dengan risiko rendah (data CoinGecko API lewat proxy). Rumus sama dengan radar.js ---- */
    static final String RADAR = "https://pulsar-api.bsvk-news-ai-cloud.workers.dev/onchain/networks/solana/trending_pools?include=base_token&duration=1h";
    static double d(JSONObject o, String k) { try { return Double.parseDouble(o.optString(k, "0")); } catch (Exception e) { return 0; } }
    static double lg(double x) { return Math.log(Math.max(x, .05)) / Math.log(2); }
    static double clamp(double v, double lo, double hi) { return Math.max(lo, Math.min(hi, v)); }
    /** skor sama dengan radar.js: {momentum, risiko, akselerasi volume x10, persen pembeli} */
    static double[] score(JSONObject a, long now) {
        JSONObject v = a.optJSONObject("volume_usd"), pc = a.optJSONObject("price_change_percentage"), tx = a.optJSONObject("transactions");
        if (v == null || pc == null || tx == null || tx.optJSONObject("h1") == null) return null;
        JSONObject h1 = tx.optJSONObject("h1");
        double vh1 = d(v, "h1"), vh24 = d(v, "h24"), vm15 = d(v, "m15"), liq = d(a, "reserve_in_usd"), fdv = d(a, "fdv_usd"), ch1 = d(pc, "h1"), cm15 = d(pc, "m15"), ch24 = d(pc, "h24");
        double accel = vh24 > 0 && vh1 > 0 ? vh1 * 24 / vh24 : 1, accel15 = vh1 > 0 && vm15 > 0 ? vm15 * 4 / vh1 : 1;
        double buyers = h1.optDouble("buyers", 0), sellers = h1.optDouble("sellers", 0), wt = buyers + sellers, buyW = wt > 0 ? buyers / wt : .5, traders = h1.optDouble("unique_traders", 0);
        double ageH = 999; try { java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", java.util.Locale.US); f.setTimeZone(java.util.TimeZone.getTimeZone("UTC")); ageH = (now - f.parse(a.optString("pool_created_at")).getTime()) / 3600e3; } catch (Throwable ignored) { }
        double m = clamp(lg(accel) * 6, -12, 16) + clamp(lg(accel15) * 5, -6, 8) + clamp((buyW - .5) * 40, -12, 12)
                + clamp(Math.signum(ch1) * Math.log10(1 + Math.abs(ch1)) * 6, -10, 10) + clamp(cm15 / 4, -4, 4) + Math.min(6, Math.log10(1 + traders) * 2);
        int mom = (int) Math.round(100 / (1 + Math.exp(-m / 18)));
        int r = 0; if (liq < 15000) r += 35; else if (liq < 50000) r += 15; if (ageH < 2) r += 20; else if (ageH < 24) r += 8;
        if (fdv > 0 && liq > 0 && fdv / liq > 40) r += 15; if (buyW < .4 && wt > 20) r += 15; if (ch1 < -20) r += 15; if (ch24 > 500) r += 10;
        return new double[]{mom, Math.min(100, r), accel, buyW, ch1, liq};
    }
    public static void radar(Context c) {
        SharedPreferences sp = c.getSharedPreferences("sol", MODE_PRIVATE);
        boolean en = "en".equals(sp.getString("rlang", "")); long now = System.currentTimeMillis();
        /* 1) koin yang dipantau (bintang di Radar): skor melonjak atau risiko naik */
        try {
            JSONArray w = new JSONArray(sp.getString("radarWatch", "[]")); boolean changed = false;
            for (int i = 0; i < w.length() && i < 10; i++) {
                JSONObject x = w.getJSONObject(i); String pool = x.optString("p"); if (pool.isEmpty()) continue;
                JSONObject j = new JSONObject(Net.request("https://pulsar-api.bsvk-news-ai-cloud.workers.dev/onchain/networks/solana/pools/" + pool, null, 20000));
                double[] sc = score(j.getJSONObject("data").getJSONObject("attributes"), now); if (sc == null) continue;
                int mom = (int) sc[0], risk = (int) sc[1], m0 = x.optInt("m", mom), r0 = x.optInt("r", risk); String sym = x.optString("s", "?");
                String title = null;
                if (mom - m0 >= 20) title = en ? "Radar: " + sym + " score jumped " + m0 + " → " + mom : "Radar: skor " + sym + " melonjak " + m0 + " → " + mom;
                else if (risk >= 50 && r0 < 50) title = en ? "Radar warning: " + sym + " risk is now high (" + risk + ")" : "Radar waspada: risiko " + sym + " sekarang tinggi (" + risk + ")";
                if (title != null) notify(c, 600 + i, title, String.format(java.util.Locale.US, en ? "Buyers %d%% · %+.1f%% 1h · liquidity $%,.0f\nNot buy advice." : "Pembeli %d%% · %+.1f%% 1j · likuiditas $%,.0f\nBukan saran beli.", Math.round(sc[3] * 100), sc[4], sc[5]));
                if (title != null || Math.abs(mom - m0) >= 10 || risk != r0) { x.put("m", mom); x.put("r", risk); changed = true; }
            }
            if (changed) sp.edit().putString("radarWatch", w.toString()).apply();
        } catch (Exception ignored) { }
        if (!"1".equals(sp.getString("radarAlert", ""))) return;
        /* 2) koin panas baru dari trending CoinGecko */
        try {
            JSONObject j = new JSONObject(Net.request(RADAR, null, 20000)), seen = new JSONObject(sp.getString("radarSeen", "{}"));
            JSONObject syms = new JSONObject(); JSONArray inc = j.optJSONArray("included");
            if (inc != null) for (int i = 0; i < inc.length(); i++) { JSONObject t = inc.getJSONObject(i); syms.put(t.optString("id"), t.optJSONObject("attributes").optString("symbol")); }
            JSONArray data = j.getJSONArray("data"); int sent = 0;
            for (int i = 0; i < data.length() && sent < 3; i++) {
                JSONObject p = data.getJSONObject(i), a = p.getJSONObject("attributes");
                double[] sc = score(a, now); if (sc == null) continue;
                int mom = (int) sc[0], r = (int) sc[1];
                String tok = p.getJSONObject("relationships").getJSONObject("base_token").getJSONObject("data").optString("id");   // satu koin bisa punya banyak pool
                if (mom < 80 || r >= 30 || now - seen.optLong(tok, 0) < 6 * 3600e3) continue;
                seen.put(tok, now); sent++;
                String sym = syms.optString(tok, a.optString("name"));
                String title = (en ? "Radar: " + sym + " is heating up" : "Radar: " + sym + " lagi panas") + " (" + mom + ")";
                String body = (en ? String.format(java.util.Locale.US, "Volume %.1fx avg · buyers %d%% · %+.1f%% 1h · liquidity $%,.0f", sc[2], Math.round(sc[3] * 100), sc[4], sc[5])
                        : String.format(java.util.Locale.US, "Volume %.1fx rata-rata · pembeli %d%% · %+.1f%% 1j · likuiditas $%,.0f", sc[2], Math.round(sc[3] * 100), sc[4], sc[5]))
                        + (en ? "\nNot buy advice — always check token safety." : "\nBukan saran beli — selalu cek keamanan token.");
                notify(c, 500 + (tok.hashCode() & 0xff), title, body);
            }
            java.util.Iterator<String> it = seen.keys(); java.util.List<String> old = new java.util.ArrayList<>();
            while (it.hasNext()) { String k = it.next(); if (now - seen.optLong(k, 0) > 24 * 3600e3) old.add(k); } for (String k : old) seen.remove(k);
            sp.edit().putString("radarSeen", seen.toString()).apply();
        } catch (Exception ignored) { }
    }
    /* Pantau dompet: cek transaksi baru tiap ±15 menit, lalu uraikan yang terbaru jadi Beli / Jual / Terima / Kirim. */
    static final String WSOL = "So11111111111111111111111111111111111111112";
    static boolean stable(String m) { return m.equals(WSOL) || m.equals("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v") || m.equals("Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"); }
    static String symOf(String m) {
        if (m.equals(WSOL)) return "SOL"; if (m.startsWith("EPjFWdd5")) return "USDC"; if (m.startsWith("Es9vMFrz")) return "USDT";
        try { JSONArray p = new JSONArray(Net.request("https://api.dexscreener.com/tokens/v1/solana/" + m, null, 12000)); if (p.length() > 0) return p.getJSONObject(0).getJSONObject("baseToken").optString("symbol", m.substring(0, 4)); } catch (Exception e) {}
        return m.substring(0, 4) + "…";
    }
    static String amt(double v) { v = Math.abs(v); return v >= 1000 ? String.format(java.util.Locale.US, "%,.0f", v) : String.format(java.util.Locale.US, "%.4f", v).replaceAll("0+$", "").replaceAll("\\.$", ""); }
    static String describe(String sig, String owner, boolean en) throws Exception {
        JSONObject t = new JSONObject(Net.rpc("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getTransaction\",\"params\":[\"" + sig + "\",{\"encoding\":\"jsonParsed\",\"maxSupportedTransactionVersion\":0}]}")).optJSONObject("result");
        if (t == null) return null; JSONObject meta = t.getJSONObject("meta"); if (!meta.isNull("err")) return en ? "Failed transaction" : "Transaksi gagal";
        JSONArray keys = t.getJSONObject("transaction").getJSONObject("message").getJSONArray("accountKeys"); int ix = -1;
        for (int i = 0; i < keys.length(); i++) { Object k = keys.get(i); String pk = k instanceof JSONObject ? ((JSONObject) k).optString("pubkey") : k.toString(); if (pk.equals(owner)) { ix = i; break; } }
        java.util.LinkedHashMap<String, Double> ch = new java.util.LinkedHashMap<>();
        if (ix >= 0) { double d = (meta.getJSONArray("postBalances").getLong(ix) - meta.getJSONArray("preBalances").getLong(ix) + (ix == 0 ? meta.optLong("fee") : 0)) / 1e9; if (Math.abs(d) > 1e-6) ch.put(WSOL, d); }
        String[] ks = {"preTokenBalances", "postTokenBalances"};
        for (int q = 0; q < 2; q++) { JSONArray l = meta.optJSONArray(ks[q]); if (l == null) continue;
            for (int i = 0; i < l.length(); i++) { JSONObject b = l.getJSONObject(i); if (!owner.equals(b.optString("owner"))) continue; String m = b.getString("mint");
                double v = b.getJSONObject("uiTokenAmount").optDouble("uiAmount", 0); if (Double.isNaN(v)) v = 0; ch.put(m, (ch.containsKey(m) ? ch.get(m) : 0) + (q == 0 ? -v : v)); } }
        String inM = null, outM = null; for (java.util.Map.Entry<String, Double> e : ch.entrySet()) { if (Math.abs(e.getValue()) < 1e-9) continue; if (e.getValue() > 0 && (inM == null || !stable(e.getKey()))) inM = e.getKey(); if (e.getValue() < 0 && (outM == null || !stable(e.getKey()))) outM = e.getKey(); }
        if (inM != null && outM != null) {
            if (stable(outM) && !stable(inM)) return (en ? "Bought " : "Beli ") + amt(ch.get(inM)) + " " + symOf(inM) + (en ? " for " : " pakai ") + amt(ch.get(outM)) + " " + symOf(outM);
            if (stable(inM) && !stable(outM)) return (en ? "Sold " : "Jual ") + amt(ch.get(outM)) + " " + symOf(outM) + (en ? " for " : " dapat ") + amt(ch.get(inM)) + " " + symOf(inM);
            return (en ? "Swap " : "Tukar ") + amt(ch.get(outM)) + " " + symOf(outM) + " → " + amt(ch.get(inM)) + " " + symOf(inM);
        }
        if (inM != null) return (en ? "Received " : "Terima ") + amt(ch.get(inM)) + " " + symOf(inM);
        if (outM != null) return (en ? "Sent " : "Kirim ") + amt(ch.get(outM)) + " " + symOf(outM);
        return en ? "Other activity" : "Aktivitas lain";
    }
    public static void wallets(Context c) {
        SharedPreferences sp = c.getSharedPreferences("sol", MODE_PRIVATE); boolean en = "en".equals(sp.getString("rlang", ""));
        try {
            JSONArray w = new JSONArray(sp.getString("walletWatch", "[]")); boolean changed = false;
            for (int i = 0; i < w.length() && i < 10; i++) {
                JSONObject o = w.getJSONObject(i); String a = o.getString("a"), last = o.optString("last", "");
                JSONArray sg = new JSONObject(Net.rpc("{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getSignaturesForAddress\",\"params\":[\"" + a + "\",{\"limit\":10}]}")).optJSONArray("result");
                if (sg == null || sg.length() == 0) continue; String top = sg.getJSONObject(0).getString("signature");
                if (last.isEmpty()) { o.put("last", top); changed = true; continue; }
                if (top.equals(last)) continue;
                int n = 0; while (n < sg.length() && !sg.getJSONObject(n).getString("signature").equals(last)) n++;
                o.put("last", top); changed = true;
                String what = null; try { what = describe(top, a, en); } catch (Exception e) {}
                String name = o.optString("n", ""); if (name.isEmpty()) name = a.substring(0, 4) + "…" + a.substring(a.length() - 4);
                notify(c, 700 + i, (en ? "Wallet " : "Dompet ") + name + (n >= sg.length() ? " · 10+" : n > 1 ? " · " + n : "") + (en ? " new tx" : " transaksi baru"), what != null ? what : (en ? "Open Pulsar to see it." : "Buka Pulsar untuk lihat."));
            }
            if (changed) sp.edit().putString("walletWatch", w.toString()).apply();
        } catch (Exception e) {}
    }
    static String fmt(double v) { return v >= 1 ? String.format(java.util.Locale.US, "%,.2f", v) : String.format(java.util.Locale.US, "%.8f", v).replaceAll("0+$", ""); }

    /** Berita Solana baru (dari server Pulsar /news) -> notifikasi. Aktif bawaan; bisa dimatikan di aplikasi. Maks 2 per pemeriksaan. */
    public static void news(Context c) {
        SharedPreferences sp = c.getSharedPreferences("sol", MODE_PRIVATE);
        if ("0".equals(sp.getString("newsAlert", "1"))) return;
        try {
            JSONArray it = new JSONObject(Net.request("https://pulsar-api.bsvk-news-ai-cloud.workers.dev/news", null, 20000)).getJSONArray("items");
            String seen = sp.getString("newsSeen", ""); boolean first = seen.isEmpty(); StringBuilder now = new StringBuilder(); int sent = 0;
            boolean id = !"en".equals(sp.getString("rlang", "id"));
            for (int i = 0; i < it.length() && i < 15; i++) {
                JSONObject n = it.getJSONObject(i); String k = n.optString("id"); now.append(k).append("|");
                if (first || seen.contains(k + "|") || sent >= 2) continue;
                if (System.currentTimeMillis() - n.optLong("at") > 6 * 3600000L) continue;
                String t = n.optString("t"); if (id) { String ti = n.optString("ti", ""); if (!ti.isEmpty()) t = ti; else try { t = Net.translate(t); } catch (Exception ignored) { } }
                notify(c, 7000 + (k.hashCode() & 0xfff), (id ? "Berita Solana · " : "Solana news · ") + n.optString("s"), t); sent++;
            }
            sp.edit().putString("newsSeen", now.toString()).apply();
        } catch (Exception ignored) { }
    }

    @Override public boolean onStartJob(final JobParameters p) {
        new Thread(new Runnable() { public void run() { check(AlarmJob.this); news(AlarmJob.this); radar(AlarmJob.this); wallets(AlarmJob.this); PriceWidget.refresh(AlarmJob.this); jobFinished(p, false); } }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return true; }
}
