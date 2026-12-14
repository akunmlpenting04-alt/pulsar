package com.pulsar.solana;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widget layar utama: harga SOL + perubahan 24 jam + grafik 7 hari (CoinGecko lewat proxy Pulsar). */
public class PriceWidget extends AppWidgetProvider {
    @Override public void onUpdate(final Context c, AppWidgetManager m, int[] ids) {
        AlarmJob.schedule(c);
        final PendingResult pr = goAsync();
        new Thread(new Runnable() { public void run() { try { refresh(c); } finally { pr.finish(); } } }).start();
    }

    public static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, PriceWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 7, open, PendingIntent.FLAG_UPDATE_CURRENT | 67108864));
        try {
            JSONObject s = new JSONArray(Net.request("https://pulsar-api.bsvk-news-ai-cloud.workers.dev/coins/markets?vs_currency=usd&ids=solana&sparkline=true", null, 15000)).getJSONObject(0);
            double px = s.getDouble("current_price"), ch = s.optDouble("price_change_percentage_24h", 0);
            v.setTextViewText(R.id.w_px, "$" + String.format(java.util.Locale.US, px >= 100 ? "%,.2f" : "%.2f", px));
            v.setTextViewText(R.id.w_ch, (ch >= 0 ? "▲ " : "▼ ") + String.format(java.util.Locale.US, "%.2f%%", Math.abs(ch)));
            v.setTextColor(R.id.w_ch, ch >= 0 ? 0xFF14F195 : 0xFFFF5C7A);
            JSONArray sp = s.getJSONObject("sparkline_in_7d").getJSONArray("price");
            v.setImageViewBitmap(R.id.w_chart, chart(sp, ch >= 0 ? 0xFF14F195 : 0xFFFF5C7A));
            v.setTextViewText(R.id.w_t, "7d · " + new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new java.util.Date()) + " · Data by Coingecko API");
        } catch (Exception e) { v.setTextViewText(R.id.w_t, "offline"); }
        m.updateAppWidget(ids, v);
    }

    static Bitmap chart(JSONArray a, int col) throws Exception {
        int w = 600, h = 160, n = a.length(); Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); Canvas cv = new Canvas(b);
        double mn = Double.MAX_VALUE, mx = -Double.MAX_VALUE; for (int i = 0; i < n; i++) { double x = a.getDouble(i); mn = Math.min(mn, x); mx = Math.max(mx, x); }
        double r = mx - mn == 0 ? 1 : mx - mn; Path p = new Path(), f = new Path();
        for (int i = 0; i < n; i++) { float x = (float) i * (w - 4) / (n - 1) + 2, y = (float) (h - 8 - (a.getDouble(i) - mn) / r * (h - 16)); if (i == 0) { p.moveTo(x, y); f.moveTo(x, h); f.lineTo(x, y); } else { p.lineTo(x, y); f.lineTo(x, y); } }
        f.lineTo(w - 2, h); f.close();
        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG); fill.setShader(new LinearGradient(0, 0, 0, h, (col & 0x00FFFFFF) | 0x55000000, col & 0x00FFFFFF, Shader.TileMode.CLAMP)); cv.drawPath(f, fill);
        Paint ln = new Paint(Paint.ANTI_ALIAS_FLAG); ln.setStyle(Paint.Style.STROKE); ln.setStrokeWidth(4); ln.setColor(col); ln.setStrokeJoin(Paint.Join.ROUND); cv.drawPath(p, ln);
        return b;
    }
}
