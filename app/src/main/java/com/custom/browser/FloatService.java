package com.custom.browser;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Jendela mengambang berisi panel, tampil di atas aplikasi lain (mis. Minecraft). */
public class FloatService extends Service {
    private WindowManager wm;
    private WindowManager.LayoutParams lp;
    private LinearLayout box;
    private TextView bubble;
    private WebView web;
    private int winW, winH;
    private View bayang; // garis bantu saat mengubah ukuran

    @Override public IBinder onBind(Intent i) { return null; }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "stop".equals(intent.getAction())) { stopSelf(); return START_NOT_STICKY; }
        notifikasi();
        if (box == null) {
            try { buat(); } catch (Exception e) { stopSelf(); }
        } else {
            tampil(true);
        }
        return START_NOT_STICKY;
    }

    private void notifikasi() {
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel("float", "Jendela mengambang", NotificationManager.IMPORTANCE_LOW));
        }
        int f = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent stop = PendingIntent.getService(this, 1,
            new Intent(this, FloatService.class).setAction("stop"), f);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, "float") : new Notification.Builder(this);
        b.setSmallIcon(R.mipmap.ic_launcher).setContentTitle("Panel mengambang aktif")
         .setContentText("Ketuk untuk menutup").setContentIntent(stop).setOngoing(true);
        startForeground(77, b.build());
    }

    private TextView tombol(String teks) {
        TextView t = new TextView(this);
        t.setText(teks);
        t.setTextColor(Color.WHITE);
        t.setTextSize(18);
        t.setGravity(Gravity.CENTER);
        t.setMinWidth(dp(44));
        t.setMinHeight(dp(38));
        return t;
    }

    private void buat() {
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        DisplayMetrics m = getResources().getDisplayMetrics();
        winW = Math.min(dp(360), (int) (m.widthPixels * 0.9f));
        winH = Math.min(dp(440), (int) (m.heightPixels * 0.8f));
        lp = new WindowManager.LayoutParams(winW, winH,
            Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                                        : WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
            PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.LEFT;
        lp.x = dp(12);
        lp.y = dp(40);
        lp.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE;

        box = new LinearLayout(this) {
            @Override public boolean dispatchTouchEvent(MotionEvent e) {
                // Sentuh di dalam: keyboard boleh muncul. Sentuh di luar: kembalikan fokus ke game.
                if (e.getAction() == MotionEvent.ACTION_OUTSIDE) fokus(false);
                else if (e.getAction() == MotionEvent.ACTION_DOWN) fokus(true);
                return super.dispatchTouchEvent(e);
            }
        };
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundColor(Color.parseColor("#0f172a"));

        LinearLayout bar = new LinearLayout(this);
        bar.setBackgroundColor(Color.parseColor("#1e293b"));
        TextView judul = tombol("≡  Panel");
        judul.setTextSize(14);
        judul.setOnTouchListener(new Geser(null));
        bar.addView(judul, new LinearLayout.LayoutParams(0, dp(38), 1));
        TextView tutup = tombol("✕");
        tutup.setOnClickListener(v -> tampil(false));
        bar.addView(tutup);
        box.addView(bar);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setUserAgentString(s.getUserAgentString().replace("; wv", " CustomBrowser/1.0 ManzFloat"));
        web.setWebViewClient(new WebViewClient());
        web.loadUrl("file:///android_asset/www/index.html");

        FrameLayout isi = new FrameLayout(this);
        isi.addView(web, new FrameLayout.LayoutParams(-1, -1));
        TextView sudut = tombol("◢");
        sudut.setOnTouchListener(new Geser("ukuran"));
        isi.addView(sudut, new FrameLayout.LayoutParams(dp(36), dp(36), Gravity.BOTTOM | Gravity.RIGHT));
        box.addView(isi, new LinearLayout.LayoutParams(-1, 0, 1));
        wm.addView(box, lp);

        bubble = tombol("");
        // Gelembung memakai logo panel (ikon aplikasi), dipotong bulat
        android.graphics.drawable.Drawable ikon = androidx.core.content.ContextCompat.getDrawable(this, R.mipmap.ic_launcher);
        android.graphics.Bitmap logo = android.graphics.Bitmap.createBitmap(dp(50), dp(50), android.graphics.Bitmap.Config.ARGB_8888);
        ikon.setBounds(0, 0, dp(50), dp(50));
        ikon.draw(new android.graphics.Canvas(logo));
        androidx.core.graphics.drawable.RoundedBitmapDrawable bulat =
            androidx.core.graphics.drawable.RoundedBitmapDrawableFactory.create(getResources(), logo);
        bulat.setCircular(true);
        bubble.setBackground(bulat);
        bubble.setOnTouchListener(new Geser("bubble"));
        WindowManager.LayoutParams g = new WindowManager.LayoutParams(dp(50), dp(50), lp.type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        g.gravity = Gravity.TOP | Gravity.LEFT;
        g.x = 0;
        g.y = dp(120);
        wm.addView(bubble, g); // ditambahkan terakhir supaya selalu di atas jendela
        paskan();
    }

    private void fokus(boolean aktif) {
        int f = aktif ? lp.flags & ~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                      : lp.flags | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        if (f != lp.flags && box.isAttachedToWindow()) { lp.flags = f; wm.updateViewLayout(box, lp); }
    }

    /** true = jendela terbuka, false = tersembunyi (panel tetap hidup). Gelembung selalu tampil. */
    private void tampil(boolean penuh) {
        if (!penuh) fokus(false);
        box.setVisibility(penuh ? View.VISIBLE : View.GONE);
        paskan();
    }

    /** Sesuaikan jendela dan gelembung dengan ukuran layar (tegak atau miring). */
    private void paskan() {
        DisplayMetrics m = getResources().getDisplayMetrics();
        boolean terbuka = box.getVisibility() == View.VISIBLE;
        // jendela tersembunyi dibuat 1x1 supaya tidak menghalangi sentuhan
        lp.width = terbuka ? Math.min(winW, m.widthPixels) : 1;
        lp.height = terbuka ? Math.min(winH, m.heightPixels - dp(48)) : 1;
        lp.x = Math.max(0, Math.min(lp.x, m.widthPixels - lp.width));
        lp.y = Math.max(0, Math.min(lp.y, m.heightPixels - lp.height - dp(32)));
        wm.updateViewLayout(box, lp);
        if (bubble.isAttachedToWindow()) {
            WindowManager.LayoutParams g = (WindowManager.LayoutParams) bubble.getLayoutParams();
            g.x = g.x + g.width / 2 < m.widthPixels / 2 ? 0 : m.widthPixels - g.width;
            g.y = Math.max(0, Math.min(g.y, m.heightPixels - g.height - dp(32)));
            wm.updateViewLayout(bubble, g);
        }
    }

    @Override public void onConfigurationChanged(android.content.res.Configuration c) {
        super.onConfigurationChanged(c);
        if (box != null && bubble != null) paskan();
    }

    /** null = geser jendela, "ukuran" = ubah ukuran, "bubble" = geser/ketuk gelembung. */
    private class Geser implements View.OnTouchListener {
        private final String mode;
        private float x0, y0;
        private int a, b;
        private boolean bergerak;
        Geser(String mode) { this.mode = mode; }

        @Override public boolean onTouch(View v, MotionEvent e) {
            boolean isBubble = "bubble".equals(mode), isUkuran = "ukuran".equals(mode);
            WindowManager.LayoutParams p = isBubble ? (WindowManager.LayoutParams) v.getLayoutParams() : lp;
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    x0 = e.getRawX(); y0 = e.getRawY(); bergerak = false;
                    a = isUkuran ? winW : p.x;
                    b = isUkuran ? winH : p.y;
                    return true;
                case MotionEvent.ACTION_MOVE:
                    int dx = (int) (e.getRawX() - x0), dy = (int) (e.getRawY() - y0);
                    if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) bergerak = true;
                    if (!bergerak) return true;
                    if (isUkuran) {
                        DisplayMetrics m = getResources().getDisplayMetrics();
                        garis(Math.min(m.widthPixels, Math.max(dp(240), a + dx)),
                              Math.min(m.heightPixels - dp(48), Math.max(dp(220), b + dy)));
                        return true; // ukuran baru dipasang setelah jari dilepas
                    } else {
                        p.x = a + dx;
                        p.y = Math.max(0, b + dy);
                    }
                    wm.updateViewLayout(isBubble ? v : box, p);
                    return true;
                case MotionEvent.ACTION_UP:
                    if (isUkuran && bayang != null) {
                        winW = bayang.getLayoutParams().width;
                        winH = bayang.getLayoutParams().height;
                        hapusGaris();
                        paskan();
                        web.postDelayed(() -> web.evaluateJavascript("window.dispatchEvent(new Event('resize'))", null), 200);
                    }
                    if (isBubble) {
                        if (bergerak) paskan(); // tempel ke pinggir terdekat
                        else if (e.getEventTime() - e.getDownTime() > 700) stopSelf(); // tahan = matikan
                        else tampil(box.getVisibility() != View.VISIBLE);
                    }
                    return true;
                default:
                    hapusGaris();
                    return true;
            }
        }
    }

    private void garis(int w, int h) {
        WindowManager.LayoutParams g = new WindowManager.LayoutParams(w, h, lp.type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        g.gravity = lp.gravity;
        g.x = lp.x;
        g.y = lp.y;
        if (bayang == null) {
            bayang = new View(this);
            GradientDrawable d = new GradientDrawable();
            d.setColor(Color.parseColor("#332563eb"));
            d.setStroke(dp(2), Color.parseColor("#3b82f6"));
            bayang.setBackground(d);
            wm.addView(bayang, g);
        } else {
            wm.updateViewLayout(bayang, g);
        }
    }

    private void hapusGaris() {
        if (bayang != null) {
            try { wm.removeViewImmediate(bayang); } catch (IllegalArgumentException ignore) { }
        }
        bayang = null;
    }

    @Override public void onDestroy() {
        hapusGaris();
        if (bubble != null && bubble.isAttachedToWindow()) wm.removeView(bubble);
        if (box != null && box.isAttachedToWindow()) wm.removeView(box);
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
