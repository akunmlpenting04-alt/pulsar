package com.pulsar.solana;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Berita Solana dari beberapa RSS, judul diterjemahkan ke Bahasa Indonesia, disimpan 15 menit. */
public class News {
    static final String[][] FEEDS = {
            {"Cointelegraph", "https://cointelegraph.com/rss/tag/solana", "0"},
            {"Decrypt", "https://decrypt.co/feed", "1"},
            {"CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/?outputType=xml", "1"},
            {"Yahoo Finance", "https://feeds.finance.yahoo.com/rss/2.0/headline?s=SOL-USD&region=US&lang=en-US", "0"}};
    static final Pattern KEY = Pattern.compile("(?i)\\b(solana|sol|phantom|jupiter|raydium|pump\\.fun|pumpswap|firedancer|alpenglow|bonk|jito|helius|meteora|orca)\\b");

    static String tag(String item, String t) {
        Matcher m = Pattern.compile("<" + t + "[^>]*>(.*?)</" + t + ">", Pattern.DOTALL).matcher(item);
        if (!m.find()) return "";
        return m.group(1).replaceAll("<!\\[CDATA\\[|\\]\\]>", "").replaceAll("<[^>]+>", "").replace("&amp;", "&").replace("&#39;", "'").replace("&quot;", "\"").replace("&#8217;", "'").replace("&#8216;", "'").replace("&#8220;", "\"").replace("&#8221;", "\"").trim();
    }

    static String read(java.io.File f) throws Exception { java.io.FileInputStream in = new java.io.FileInputStream(f); java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); in.close(); return o.toString("UTF-8"); }
    public static synchronized String get(Context c, boolean force) {
        java.io.File f = new java.io.File(c.getCacheDir(), "news.json");
        try {
            if (!force && f.exists() && System.currentTimeMillis() - f.lastModified() < 15 * 60000L) return read(f);
            ArrayList<JSONObject> all = new ArrayList<>(); HashSet<String> seen = new HashSet<>();
            for (String[] fd : FEEDS) {
                try {
                    String x = Net.request(fd[1], null, 15000);
                    Matcher m = Pattern.compile("<item[ >](.*?)</item>", Pattern.DOTALL).matcher(x); int n = 0;
                    while (m.find() && n < 25) {
                        String it = m.group(1), ti = tag(it, "title"), ln = tag(it, "link"), ds = tag(it, "description"), pd = tag(it, "pubDate");
                        if (ti.isEmpty() || ln.isEmpty()) continue;
                        if ("1".equals(fd[2]) && !KEY.matcher(ti + " " + ds).find()) continue;
                        String k = ti.toLowerCase().replaceAll("[^a-z0-9]", ""); if (k.length() > 40) k = k.substring(0, 40); if (!seen.add(k)) continue;
                        long t = 0; try { t = new java.text.SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss Z", java.util.Locale.US).parse(pd).getTime(); } catch (Exception ignored) { }
                        if (ds.length() > 260) ds = ds.substring(0, 260) + "…";
                        all.add(new JSONObject().put("t", ti).put("d", ds).put("u", ln).put("s", fd[0]).put("at", t)); n++;
                    }
                } catch (Exception ignored) { }
            }
            java.util.Collections.sort(all, new java.util.Comparator<JSONObject>() { public int compare(JSONObject a, JSONObject b) { return Long.compare(b.optLong("at"), a.optLong("at")); } });
            JSONArray out = new JSONArray();
            for (int i = 0; i < Math.min(30, all.size()); i++) { JSONObject o = all.get(i); o.put("t", Net.translate(o.getString("t"))); if (i < 12 && !o.getString("d").isEmpty()) o.put("d", Net.translate(o.getString("d"))); out.put(o); }
            String r = new JSONObject().put("ok", true).put("items", out).put("at", System.currentTimeMillis()).toString();
            if (out.length() > 0) { java.io.FileOutputStream fo = new java.io.FileOutputStream(f); fo.write(r.getBytes("UTF-8")); fo.close(); }
            return r;
        } catch (Exception e) {
            try { if (f.exists()) return read(f); } catch (Exception ignored) { }
            return "{\"ok\":false}";
        }
    }
}
