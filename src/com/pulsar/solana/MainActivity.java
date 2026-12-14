package com.pulsar.solana;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Vibrator;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import org.json.JSONObject;

public class MainActivity extends Activity {
    WebView web;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        w.setStatusBarColor(0x00000000); w.setNavigationBarColor(0xFF05060C);
        w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        w.setFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
        try { // pakai refresh rate tertinggi layar (60/90 Hz) supaya animasi halus
            android.view.Display dp = getWindowManager().getDefaultDisplay(); android.view.Display.Mode cur = dp.getMode(), best = cur;
            for (android.view.Display.Mode m : dp.getSupportedModes()) if (m.getPhysicalWidth() == cur.getPhysicalWidth() && m.getPhysicalHeight() == cur.getPhysicalHeight() && m.getRefreshRate() > best.getRefreshRate()) best = m;
            WindowManager.LayoutParams lp = w.getAttributes(); lp.preferredDisplayModeId = best.getModeId(); w.setAttributes(lp);
        } catch (Throwable ignored) { }
        web = new WebView(this);
        web.setBackgroundColor(0xFF05060C); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(true); s.setTextZoom(100); try { s.setRenderPriority(WebSettings.RenderPriority.HIGH); } catch (Throwable ignored) { }
        try { s.setOffscreenPreRaster(true); } catch (Throwable ignored) { }
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url != null && !url.startsWith("file:")) { open(url); return true; } return false;
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "SOL");
        pending = link(getIntent());
        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);
        AlarmJob.ensureChannel(this); AlarmJob.schedule(this);
    }

    String pending;
    static String link(Intent i) { if (i == null || i.getData() == null) return null; String u = i.getData().toString(); return u.startsWith("pulsar://phantom/") || u.startsWith("pulsar://go/") ? u : null; }
    @Override protected void onActivityResult(int req, int res, Intent data) { super.onActivityResult(req, res, data); if (req == 77) android.util.Log.i("PulsarMWA", "wallet activity result " + res); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String u = link(i); if (u != null) js("window.APP&&APP.onLink&&APP.onLink(" + org.json.JSONObject.quote(u) + ")"); }
    @Override public void onBackPressed() { js("window.APP&&APP.back()?0:0"); }
    void exitApp() { runOnUiThread(new Runnable() { public void run() { MainActivity.super.onBackPressed(); } }); }

    void js(final String code) { if (web == null) return; web.post(new Runnable() { public void run() { web.evaluateJavascript(code, null); } }); }
    void open(String url) { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { } }

    class Bridge {
        @JavascriptInterface public void http(final String id, final String url, final String body, final String filter) {
            new Thread(new Runnable() { public void run() {
                String r; int code;
                try { r = Net.get(url, body == null || body.isEmpty() ? null : body, filter); code = 200; } catch (Throwable t) { r = String.valueOf(t.getMessage()); code = 0; }
                js("window.APP&&APP.onHttp(" + JSONObject.quote(id) + "," + code + "," + JSONObject.quote(r) + ")");
            } }).start();
        }
        @JavascriptInterface public void news(final String id, final boolean force) {
            new Thread(new Runnable() { public void run() {
                String r = News.get(MainActivity.this, force);
                js("window.APP&&APP.onHttp(" + JSONObject.quote(id) + ",200," + JSONObject.quote(r) + ")");
            } }).start();
        }
        @JavascriptInterface public void tr(final String id, final String text) {
            new Thread(new Runnable() { public void run() {
                js("window.APP&&APP.onHttp(" + JSONObject.quote(id) + ",200," + JSONObject.quote(Net.translate(text)) + ")");
            } }).start();
        }
        @JavascriptInterface public void checkAlarms() { new Thread(new Runnable() { public void run() { AlarmJob.check(MainActivity.this); js("window.APP&&APP.onAlarms&&APP.onAlarms()"); } }).start(); }
        /* ---------- versi aplikasi (update = pasang APK baru menimpa) ---------- */
        @JavascriptInterface public int appVersionCode() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; } }
        @JavascriptInterface public String appVersionName() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; } }
        @JavascriptInterface public String getStr(String k) { return getSharedPreferences("sol", MODE_PRIVATE).getString(k, ""); }
        @JavascriptInterface public void setStr(String k, String v) { getSharedPreferences("sol", MODE_PRIVATE).edit().putString(k, v).apply(); if ("alarms".equals(k) || "newsAlert".equals(k) || "radarAlert".equals(k) || "radarWatch".equals(k) || "walletWatch".equals(k)) AlarmJob.schedule(MainActivity.this); }
        @JavascriptInterface public void tlog(String t) { android.util.Log.i("PULSARTEST", String.valueOf(t)); }
        @JavascriptInterface public void setLight(final boolean light) {
            runOnUiThread(new Runnable() { public void run() {
                try { android.view.Window w = getWindow(); int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
                    if (light) { f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR; if (android.os.Build.VERSION.SDK_INT >= 26) f |= 0x00000010; }
                    w.getDecorView().setSystemUiVisibility(f); w.setNavigationBarColor(light ? 0xFFF7F6FC : 0xFF05060C);
                    web.setBackgroundColor(light ? 0xFFF7F6FC : 0xFF0B0B0F);
                } catch (Exception ignored) { }
            } });
        }
        @JavascriptInterface public void toast(String t) { final String x = t; runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, x, Toast.LENGTH_SHORT).show(); } }); }
        @JavascriptInterface public void copy(String t) { try { ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Pulsar", t)); } catch (Exception ignored) { } }
        @JavascriptInterface public String paste() { try { ClipData c = ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).getPrimaryClip(); return c == null || c.getItemCount() == 0 ? "" : String.valueOf(c.getItemAt(0).coerceToText(MainActivity.this)); } catch (Exception e) { return ""; } }
        @JavascriptInterface public void shareImage(final String b64, final String text) {
            new Thread(new Runnable() { public void run() {
                try {
                    byte[] png = android.util.Base64.decode(b64.substring(b64.indexOf(',') + 1), android.util.Base64.DEFAULT);
                    java.io.File d = ShareProvider.dir(MainActivity.this);
                    java.io.File[] old = d.listFiles(); if (old != null) for (java.io.File f : old) if (f.getName().startsWith("pulsar-") && f.getName().endsWith(".png")) f.delete();
                    java.io.File f = new java.io.File(d, "pulsar-" + System.currentTimeMillis() + ".png");
                    java.io.FileOutputStream o = new java.io.FileOutputStream(f); o.write(png); o.close();
                    final android.net.Uri u = ShareProvider.uri(f);
                    runOnUiThread(new Runnable() { public void run() {
                        try {
                            Intent i = new Intent(Intent.ACTION_SEND);
                            i.setType("image/png"); i.putExtra(Intent.EXTRA_STREAM, u); i.putExtra(Intent.EXTRA_TEXT, text);
                            i.setClipData(ClipData.newRawUri("Pulsar", u)); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            Intent c = Intent.createChooser(i, "Bagikan Pulsar"); c.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            startActivity(c);
                        } catch (Exception e) { js("window.APP&&APP.toast('Gagal membuka bagikan')"); }
                    } });
                } catch (Exception e) { js("window.APP&&APP.toast('Gagal membagikan')"); }
            } }).start();
        }
        // Mobile Wallet Adapter: buka dompet Solana yang terpasang (Phantom, Solflare, Seed Vault) lewat skema solana-wallet:
        @JavascriptInterface public boolean openWallet(String uri) {
            if (uri == null || !uri.startsWith("solana-wallet:")) return false;
            // spesifikasi MWA: VIEW + BROWSABLE, diluncurkan dengan startActivityForResult supaya dompet bisa membaca identitas pemanggil
            final Intent it = new Intent(Intent.ACTION_VIEW, Uri.parse(uri)); it.addCategory(Intent.CATEGORY_BROWSABLE);
            if (it.resolveActivity(getPackageManager()) == null) return false;
            runOnUiThread(new Runnable() { public void run() { try { startActivityForResult(it, 77); } catch (Exception e) { android.util.Log.i("PulsarMWA", "start fail " + e); } } });
            return true;
        }
        @JavascriptInterface public void notify(String title, String text) { try { AlarmJob.notify(MainActivity.this, (int) (System.currentTimeMillis() % 100000) + 5000, String.valueOf(title), String.valueOf(text)); } catch (Exception ignored) { } }
        /** Pembaruan aplikasi dari server Pulsar (Cloudflare Pages): unduh APK lalu buka layar pasang Android. */
        @JavascriptInterface public void update(final String url) {
            if (url == null || !url.startsWith("https://pulsar-solana.pages.dev/")) return;
            new Thread(new Runnable() { public void run() {
                try {
                    java.io.File dir = new java.io.File(getCacheDir(), "upd"); dir.mkdirs(); java.io.File f = new java.io.File(dir, "pulsar.apk");
                    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection(); c.setConnectTimeout(20000); c.setReadTimeout(60000);
                    int total = c.getContentLength(); java.io.InputStream in = c.getInputStream(); java.io.FileOutputStream out = new java.io.FileOutputStream(f);
                    byte[] buf = new byte[16384]; int n, got = 0, last = -1; while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); got += n; int pc = total > 0 ? got * 100 / total : -1; if (pc != last) { last = pc; js("window.APP&&APP.onUpd&&APP.onUpd(" + pc + ")"); } }
                    out.close(); in.close();
                    android.net.Uri u = android.net.Uri.parse("content://com.pulsar.solana.apk/pulsar.apk");
                    final Intent i = new Intent(Intent.ACTION_VIEW); i.setDataAndType(u, "application/vnd.android.package-archive"); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    runOnUiThread(new Runnable() { public void run() { try { startActivity(i); } catch (Exception e) { js("window.APP&&APP.onUpd&&APP.onUpd(-2)"); } } });
                    js("window.APP&&APP.onUpd&&APP.onUpd(101)");
                } catch (Exception e) { js("window.APP&&APP.onUpd&&APP.onUpd(-2)"); }
            } }).start();
        }
        @JavascriptInterface public void log(String m) { android.util.Log.i("PulsarMWA", String.valueOf(m)); }
        @JavascriptInterface public String pendingLink() { String u = pending; pending = null; return u; }
        @JavascriptInterface public void openUrl(String u) { if (u != null && u.startsWith("https://")) open(u); }
        @JavascriptInterface public void haptic() { try { ((Vibrator) getSystemService(VIBRATOR_SERVICE)).vibrate(12); } catch (Exception ignored) { } }
        @JavascriptInterface public void exit() { exitApp(); }
        @JavascriptInterface public void askNotif() { if (android.os.Build.VERSION.SDK_INT >= 33) try { requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7); } catch (Exception ignored) { } }
    }
}
