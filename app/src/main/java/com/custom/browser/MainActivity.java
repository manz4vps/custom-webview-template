package com.custom.browser;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.RequiresApi;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * MainActivity — Production-ready WebView with full hardware access,
 * dual-mode landing page architecture, offline-first caching,
 * and complete CORS/Security bypass for trusted web applications.
 */
public class MainActivity extends AppCompatActivity {

    private static final String TAG = "CustomBrowser";
    private static final int PERMISSION_REQUEST_CODE = 100;
    private static final String LANDING_FILE = "file:///android_asset/www/landing.html";
    private static final String LOCAL_INDEX = "file:///android_asset/www/index.html";
    private static final String ERROR_PAGE = "file:///android_asset/error.html";
    private static final String CONFIG_FILE = "config.json";
    private static final long LANDING_DELAY_MS = 3000;
    private static final String ACTION_INSTALL_RESULT = "com.manz4panel.remote.INSTALL_RESULT";
    private static final String UPDATE_FILE_NAME = "Manz4Panel-update.apk";

    private WebView webView;
    private FrameLayout webViewContainer;
    private ProgressBar progressBar;
    private ValueCallback<Uri[]> filePathCallback;
    private ValueCallback<Uri> filePathCallbackLegacy;
    private Uri cameraImageUri;
    private String launchUrl = null;
    private Handler handler;
    private boolean isFirstLaunchWithoutInternet = false;

    // Auto update
    private long updDownloadId = -1;
    private String updDownloadUrl = null;
    // APK update yang sudah diunduh disimpan sampai terpasang; dihapus otomatis jika lebih dari 24 jam
    private static final long UPDATE_FILE_MAX_AGE_MS = 24L * 60 * 60 * 1000;
    private String pendingUpdateUrl = null;
    // true selama jendela konfirmasi Android (Batal / Update) sedang tampil
    private boolean awaitingInstallConfirm = false;

    // Hasil pemasangan dari PackageInstaller (dikirim sistem Android)
    private final BroadcastReceiver installReceiver = new BroadcastReceiver() {
        @Override
        @SuppressWarnings("deprecation")
        public void onReceive(Context context, Intent intent) {
            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                // Android meminta konfirmasi (biasanya hanya pada update pertama lewat aplikasi ini)
                Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm != null) {
                    jsCall("__updConfirm()");
                    confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    try {
                        awaitingInstallConfirm = true;
                        startActivity(confirm);
                    } catch (Exception e) {
                        awaitingInstallConfirm = false;
                        jsCall("__updFail('Gagal membuka konfirmasi pemasangan')");
                    }
                }
            } else if (status == PackageInstaller.STATUS_SUCCESS) {
                awaitingInstallConfirm = false;
                cleanupUpdateFile();
                jsCall("__updOk()");
            } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
                // Pengguna menekan Batal pada jendela konfirmasi Android
                awaitingInstallConfirm = false;
                jsCall("__updCancelled()");
            } else {
                awaitingInstallConfirm = false;
                String msg;
                switch (status) {
                    case PackageInstaller.STATUS_FAILURE_BLOCKED:
                        msg = "Pemasangan diblokir oleh HP. Periksa pengaturan keamanan lalu coba lagi"; break;
                    case PackageInstaller.STATUS_FAILURE_INVALID:
                        cleanupUpdateFile();
                        msg = "File update rusak. Coba lagi untuk mengunduh ulang"; break;
                    case PackageInstaller.STATUS_FAILURE_CONFLICT:
                        cleanupUpdateFile();
                        msg = "Update bentrok dengan aplikasi yang terpasang. Coba lagi"; break;
                    case PackageInstaller.STATUS_FAILURE_STORAGE:
                        msg = "Penyimpanan HP penuh. Kosongkan ruang lalu coba lagi"; break;
                    case PackageInstaller.STATUS_FAILURE_INCOMPATIBLE:
                        cleanupUpdateFile();
                        msg = "Update tidak cocok dengan HP ini"; break;
                    default:
                        cleanupUpdateFile();
                        msg = "Pemasangan gagal (kode " + status + "). Coba lagi";
                }
                jsCall("__updFail('" + msg + "')");
            }
        }
    };

    // ActivityResultLauncher for file chooser (Android 5.0+)
    private ActivityResultLauncher<Intent> fileChooserLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        handler = new Handler(Looper.getMainLooper());
        scheduleBackgroundUpdate();

        // Hapus sisa file update yang pernah diunduh, dan siap menerima hasil pemasangan
        cleanupStaleUpdateFile();
        ContextCompat.registerReceiver(this, installReceiver,
            new IntentFilter(ACTION_INSTALL_RESULT), ContextCompat.RECEIVER_NOT_EXPORTED);

        // Initialize views
        webViewContainer = findViewById(R.id.webview_container);
        progressBar = findViewById(R.id.progress_bar);

        // Register file chooser launcher
        fileChooserLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                    handleFileChooserResult(result.getResultCode(), result.getData());
                } else if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                    filePathCallback = null;
                }
            }
        );

        // Create and configure WebView
        createWebView();
        configureWebViewSettings();
        configureWebViewClients();

        // Decide what to load
        determineAndLoadContent();
    }

    // ──────────────────────────────────────────────
    //  WebView Creation & Configuration
    // ──────────────────────────────────────────────

    @SuppressLint("SetJavaScriptEnabled")
    private void createWebView() {
        webView = new WebView(this);
        webViewContainer.addView(webView, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Tombol "Jendela mengambang" di menu panel
        webView.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface
            public void open() {
                runOnUiThread(() -> bukaJendelaMengambang());
            }
        }, "AndroidFloat");

        // Jembatan JavaScript -> Android (dipanggil dari manz_panel-apk.html)
        webView.addJavascriptInterface(new Object() {
            // Tutup aplikasi sampai benar-benar mati (seperti di-kill)
            @android.webkit.JavascriptInterface
            public void exit() {
                MainActivity.this.getSharedPreferences("app", MODE_PRIVATE)
                    .edit().putBoolean("cold", true).commit();
                MainActivity.this.runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= 21) MainActivity.this.finishAndRemoveTask();
                    else MainActivity.this.finish();
                    new Handler(Looper.getMainLooper()).postDelayed(
                        () -> android.os.Process.killProcess(android.os.Process.myPid()), 300);
                });
            }

            // Kembali 1x di halaman awal: sembunyikan aplikasi (tidak dimatikan)
            @android.webkit.JavascriptInterface
            public void minimize() {
                MainActivity.this.runOnUiThread(() -> MainActivity.this.moveTaskToBack(true));
            }

            // ── Auto update ──
            @android.webkit.JavascriptInterface
            public int getVersionCode() {
                try {
                    return MainActivity.this.getPackageManager()
                        .getPackageInfo(MainActivity.this.getPackageName(), 0).versionCode;
                } catch (Exception e) { return 0; }
            }

            @android.webkit.JavascriptInterface
            public String getVersionName() {
                try {
                    String v = MainActivity.this.getPackageManager()
                        .getPackageInfo(MainActivity.this.getPackageName(), 0).versionName;
                    return v == null ? "" : v;
                } catch (Exception e) { return ""; }
            }

            // true kalau izin "Pasang aplikasi tidak dikenal" sudah aktif (dipakai update otomatis,
            // supaya tidak tiba-tiba membuka halaman Pengaturan)
            @android.webkit.JavascriptInterface
            public boolean canInstallUpdates() {
                try {
                    return Build.VERSION.SDK_INT < 26
                        || MainActivity.this.getPackageManager().canRequestPackageInstalls();
                } catch (Exception e) { return false; }
            }

            @android.webkit.JavascriptInterface
            public void installUpdate(String url) {
                MainActivity.this.runOnUiThread(() -> MainActivity.this.startUpdate(url));
            }

            // Autofill (saran sandi/email/nama dari Google) hanya dinyalakan di halaman login
            @android.webkit.JavascriptInterface
            public void setAutofill(boolean on) {
                MainActivity.this.runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= 26) MainActivity.this.applyAutofill(on);
                });
            }

            // Apakah aplikasi sebelumnya ditutup lewat exit() -> mulai dari awal di dashboard
            @android.webkit.JavascriptInterface
            public boolean consumeCold() {
                SharedPreferences sp = MainActivity.this.getSharedPreferences("app", MODE_PRIVATE);
                boolean c = sp.getBoolean("cold", false);
                if (c) sp.edit().putBoolean("cold", false).commit();
                return c;
            }
        }, "AndroidApp");

        // Awalnya autofill mati; dinyalakan lewat setAutofill(true) hanya di halaman login
        if (Build.VERSION.SDK_INT >= 26) applyAutofill(false);
    }

    // Cek update di latar belakang tiap 15 menit (walau aplikasi tertutup), saat ada internet
    private void scheduleBackgroundUpdate() {
        androidx.work.Constraints c = new androidx.work.Constraints.Builder()
            .setRequiredNetworkType(androidx.work.NetworkType.CONNECTED).build();
        androidx.work.PeriodicWorkRequest req = new androidx.work.PeriodicWorkRequest.Builder(
                UpdateWorker.class, 15, java.util.concurrent.TimeUnit.MINUTES)
            .setConstraints(c).build();
        androidx.work.WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            UpdateWorker.WORK_NAME, androidx.work.ExistingPeriodicWorkPolicy.KEEP, req);
    }

    // ──────────────────────────────────────────────
    //  Auto Update (unduh APK lalu buka pemasang)
    // ──────────────────────────────────────────────

    private void jsCall(String js) {
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript("try{window." + js + "}catch(e){}", null);
            }
        });
    }

    private void startUpdate(String url) {
        if (url == null || !url.startsWith("https://")) {
            jsCall("__updFail('Link update tidak valid')");
            return;
        }
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            // Butuh izin "Pasang aplikasi tidak dikenal" untuk aplikasi ini
            pendingUpdateUrl = url;
            jsCall("__updNeedPerm()");
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getPackageName())));
            } catch (Exception e) {
                pendingUpdateUrl = null;
                jsCall("__updFail('Buka Pengaturan lalu izinkan pasang aplikasi dari sumber ini')");
            }
            return;
        }
        downloadAndInstall(url);
    }

    private void downloadAndInstall(String url) {
        try {
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm == null) {
                jsCall("__updFail('Pengunduh tidak tersedia di HP ini')");
                return;
            }
            // Sudah pernah diunduh (misalnya tadi menekan Batal)? Langsung pasang, tidak perlu unduh lagi.
            File cached = cachedUpdateFile(url);
            if (cached != null) {
                installApkInBackground(cached);
                return;
            }
            updDownloadUrl = url;
            if (updDownloadId != -1) {
                try { dm.remove(updDownloadId); } catch (Exception ignored) { }
            }
            File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            File old = new File(dir, UPDATE_FILE_NAME);
            if (old.exists()) old.delete();

            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
            req.setMimeType("application/vnd.android.package-archive");
            req.setTitle("Update Manz4Panel");
            req.setDescription("Mengunduh pembaruan...");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
            req.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, UPDATE_FILE_NAME);
            updDownloadId = dm.enqueue(req);
            watchDownload(dm, updDownloadId);
        } catch (Exception e) {
            Log.e(TAG, "Update download error: " + e.getMessage());
            jsCall("__updFail('Gagal memulai unduhan')");
        }
    }

    private void watchDownload(final DownloadManager dm, final long id) {
        final Runnable[] task = new Runnable[1];
        task[0] = () -> {
            Cursor c = null;
            try {
                c = dm.query(new DownloadManager.Query().setFilterById(id));
                if (c != null && c.moveToFirst()) {
                    int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    long done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                    long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                    if (status == DownloadManager.STATUS_SUCCESSFUL) {
                        installDownloaded(dm, id);
                        return;
                    }
                    if (status == DownloadManager.STATUS_FAILED) {
                        jsCall("__updFail('Unduhan gagal. Periksa koneksi lalu coba lagi')");
                        return;
                    }
                    int pct = total > 0 ? (int) (done * 100 / total) : 0;
                    jsCall("__updProgress(" + pct + "," + done + "," + total + ")");
                } else {
                    jsCall("__updFail('Unduhan dibatalkan')");
                    return;
                }
            } catch (Exception e) {
                jsCall("__updFail('Gagal memantau unduhan')");
                return;
            } finally {
                if (c != null) c.close();
            }
            handler.postDelayed(task[0], 500);
        };
        handler.post(task[0]);
    }

    private File updateFile() {
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        return dir == null ? null : new File(dir, UPDATE_FILE_NAME);
    }

    private void cleanupUpdateFile() {
        try {
            File f = updateFile();
            if (f != null && f.exists()) f.delete();
            getSharedPreferences("app", MODE_PRIVATE).edit()
                .remove("upd_url").remove("upd_size").remove("upd_time").apply();
        } catch (Exception ignored) { }
    }

    // versionCode dari file APK (0 jika file bukan APK yang valid)
    @SuppressWarnings("deprecation")
    private long apkVersionCode(File apk) {
        try {
            PackageInfo info = getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
            if (info == null) return 0;
            return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    @SuppressWarnings("deprecation")
    private long installedVersionCode() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception e) {
            return Long.MAX_VALUE;
        }
    }

    // Dipanggil saat aplikasi dibuka: hapus APK update yang sudah terpasang atau lebih dari 24 jam
    private void cleanupStaleUpdateFile() {
        new Thread(() -> {
            try {
                File f = updateFile();
                if (f == null || !f.exists()) return;
                SharedPreferences sp = getSharedPreferences("app", MODE_PRIVATE);
                long t = sp.getLong("upd_time", f.lastModified());
                boolean tooOld = System.currentTimeMillis() - t > UPDATE_FILE_MAX_AGE_MS;
                long fileVer = apkVersionCode(f);
                boolean alreadyInstalled = fileVer == 0 || fileVer <= installedVersionCode();
                if (tooOld || alreadyInstalled) cleanupUpdateFile();
            } catch (Exception ignored) { }
        }).start();
    }

    // APK yang sudah diunduh sebelumnya untuk URL yang sama, masih utuh, masih baru, dan lebih baru dari aplikasi ini
    private File cachedUpdateFile(String url) {
        try {
            File f = updateFile();
            if (f == null || !f.exists() || f.length() <= 0) return null;
            SharedPreferences sp = getSharedPreferences("app", MODE_PRIVATE);
            boolean same = url != null && url.equals(sp.getString("upd_url", null))
                && f.length() == sp.getLong("upd_size", -1);
            boolean fresh = System.currentTimeMillis() - sp.getLong("upd_time", 0) <= UPDATE_FILE_MAX_AGE_MS;
            long ver = apkVersionCode(f);
            if (same && fresh && ver > installedVersionCode()) return f;
            cleanupUpdateFile();
        } catch (Exception ignored) { }
        return null;
    }

    // File sudah diunduh: pasang lewat PackageInstaller (di latar belakang). File TIDAK dihapus di sini,
    // supaya kalau pemasangan dibatalkan, "Update" berikutnya tidak perlu mengunduh ulang.
    private void installDownloaded(DownloadManager dm, long id) {
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        File apk = dir == null ? null : new File(dir, UPDATE_FILE_NAME);
        if (apk != null && apk.exists() && apk.length() > 0) {
            getSharedPreferences("app", MODE_PRIVATE).edit()
                .putString("upd_url", updDownloadUrl)
                .putLong("upd_size", apk.length())
                .putLong("upd_time", System.currentTimeMillis())
                .apply();
            installApkInBackground(apk);
        } else {
            // Cadangan: pemasang bawaan Android
            jsCall("__updDone()");
            openInstaller(dm, id);
        }
    }

    private void installApkInBackground(final File apk) {
        jsCall("__updInstalling()");
        new Thread(() -> {
            PackageInstaller.Session session = null;
            try {
                PackageInstaller installer = getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams params =
                    new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(getPackageName());
                if (Build.VERSION.SDK_INT >= 31) {
                    // Android 12+: update tanpa konfirmasi bila syarat sistem terpenuhi
                    params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                }
                int sessionId = installer.createSession(params);
                session = installer.openSession(sessionId);

                try (InputStream in = new FileInputStream(apk);
                     OutputStream out = session.openWrite("update.apk", 0, apk.length())) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                    }
                    session.fsync(out);
                }

                Intent cb = new Intent(ACTION_INSTALL_RESULT).setPackage(getPackageName());
                int flags = PendingIntent.FLAG_UPDATE_CURRENT
                    | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                PendingIntent pi = PendingIntent.getBroadcast(this, sessionId, cb, flags);
                session.commit(pi.getIntentSender());
                // File dibiarkan: dihapus setelah update terpasang, atau otomatis setelah 24 jam
            } catch (Exception e) {
                Log.e(TAG, "Install session error: " + e);
                if (session != null) {
                    try { session.abandon(); } catch (Exception ignored) { }
                }
                apk.delete();
                jsCall("__updFail('Gagal memasang di latar belakang. Coba lagi')");
            } finally {
                if (session != null) {
                    try { session.close(); } catch (Exception ignored) { }
                }
            }
        }).start();
    }

    private void openInstaller(DownloadManager dm, long id) {
        Uri uri = dm.getUriForDownloadedFile(id);
        if (uri == null) {
            jsCall("__updFail('File update tidak ditemukan')");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(intent);
        } catch (Exception e) {
            jsCall("__updFail('Gagal membuka pemasang. Coba lagi')");
        }
    }

    @RequiresApi(api = Build.VERSION_CODES.O)
    private void applyAutofill(boolean on) {
        if (webView == null) return;
        webView.setImportantForAutofill(on
            ? View.IMPORTANT_FOR_AUTOFILL_YES
            : View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebViewSettings() {
        WebSettings settings = webView.getSettings();

        // ── JavaScript & DOM ──
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);

        // ── Full CORS Bypass & File Access ──
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);

        // ── Cache Strategy: aturan HTTP normal (file pustaka tersimpan, data panel selalu divalidasi ke server) ──
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // ── Performance & Compatibility ──
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setSupportZoom(true);
        settings.setSaveFormData(true);
        settings.setGeolocationEnabled(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        // ── User Agent ──
        String userAgent = settings.getUserAgentString()
            .replace("; wv", " CustomBrowser/1.0");
        settings.setUserAgentString(userAgent);

        // ── Enable third-party cookies ──
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        // Allow debugging in debug builds
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
    }

    private void bukaJendelaMengambang() {
        if (Build.VERSION.SDK_INT >= 23 && !android.provider.Settings.canDrawOverlays(this)) {
            android.widget.Toast.makeText(this, "Aktifkan izin tampil di atas aplikasi lain, lalu tekan tombolnya lagi",
                android.widget.Toast.LENGTH_LONG).show();
            startActivity(new android.content.Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                android.net.Uri.parse("package:" + getPackageName())));
            return;
        }
        android.content.Intent i = new android.content.Intent(this, FloatService.class);
        if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i);
        moveTaskToBack(true);
    }

    private void configureWebViewClients() {
        // ── WebViewClient ──
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String scheme = url.getScheme();

                // Handle non-http schemes (tel:, mailto:, intent:, etc.)
                if (scheme != null && !scheme.equals("http") && !scheme.equals("https")
                    && !scheme.equals("file") && !scheme.equals("javascript")) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, url);
                        startActivity(intent);
                    } catch (ActivityNotFoundException e) {
                        Log.w(TAG, "No activity found to handle: " + url);
                    }
                    return true;
                }
                return false;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                progressBar.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                // In production, you should validate certificates. For trusted internal apps, proceed.
                handler.proceed();
            }

            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                Log.e(TAG, "WebView error [" + errorCode + "]: " + description);
                if (!isNetworkAvailable() && !hasCachedContent()) {
                    loadErrorPage();
                }
            }

            @Override
            @RequiresApi(api = Build.VERSION_CODES.M)
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                Log.w(TAG, "HTTP error " + errorResponse.getStatusCode() + " for: " + request.getUrl());
            }
        });

        // ── WebChromeClient ──
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                if (newProgress == 100) {
                    progressBar.setVisibility(View.GONE);
                }
            }

            // Tolak permintaan kamera, mikrofon, dan lokasi dari halaman web
            @Override
            @RequiresApi(api = Build.VERSION_CODES.LOLLIPOP)
            public void onPermissionRequest(final PermissionRequest request) {
                Log.d(TAG, "Web permission denied: " + request.getResources());
                request.deny();
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                Log.d(TAG, "Permission request canceled");
            }

            // File upload
            @Override
            @RequiresApi(api = Build.VERSION_CODES.LOLLIPOP)
            public boolean onShowFileChooser(
                WebView webView,
                ValueCallback<Uri[]> filePathCallback,
                WebChromeClient.FileChooserParams fileChooserParams
            ) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }

                MainActivity.this.filePathCallback = filePathCallback;

                Intent intent = fileChooserParams.createIntent();
                intent.addCategory(Intent.CATEGORY_OPENABLE);

                try {
                    fileChooserLauncher.launch(intent);
                } catch (ActivityNotFoundException e) {
                    MainActivity.this.filePathCallback = null;
                    Toast.makeText(MainActivity.this,
                        "No file chooser available", Toast.LENGTH_SHORT).show();
                    return false;
                }

                return true;
            }

            // Legacy File Chooser
            @SuppressWarnings("unused")
            public void openFileChooser(
                ValueCallback<Uri> uploadMsg,
                String acceptType,
                String capture
            ) {
                if (filePathCallbackLegacy != null) {
                    filePathCallbackLegacy.onReceiveValue(null);
                }

                filePathCallbackLegacy = uploadMsg;

                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");

                try {
                    startActivityForResult(
                        Intent.createChooser(intent, "Select File"),
                        PERMISSION_REQUEST_CODE
                    );
                } catch (ActivityNotFoundException e) {
                    filePathCallbackLegacy = null;
                    Toast.makeText(MainActivity.this,
                        "No file chooser available", Toast.LENGTH_SHORT).show();
                }
            }

            @Override
            public boolean onJsAlert(
                WebView view, String url, String message, JsResult result
            ) {
                result.confirm();
                return true;
            }

            @Override
            public boolean onJsConfirm(
                WebView view, String url, String message, JsResult result
            ) {
                result.confirm();
                return true;
            }
        });

        // ── Download Listener ──
        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                handleDownload(url, userAgent, contentDisposition, mimetype, contentLength);
            }
        });
    }

    // ──────────────────────────────────────────────
    //  Content Loading Logic
    // ──────────────────────────────────────────────

    private void determineAndLoadContent() {
        boolean landingExists = assetFileExists("www/landing.html");
        boolean indexExists = assetFileExists("www/index.html");

        if (landingExists) {
            // ── Landing Page Flow ──
            Log.d(TAG, "Landing page found. Loading with " + LANDING_DELAY_MS + "ms delay...");
            webView.loadUrl(LANDING_FILE);

            handler.postDelayed(() -> {
                if (indexExists) {
                    Log.d(TAG, "Loading local index.html after landing delay");
                    webView.loadUrl(LOCAL_INDEX);
                } else {
                    String remoteUrl = getLaunchUrlFromConfig();
                    if (remoteUrl != null && !remoteUrl.isEmpty() && !remoteUrl.equals("PLACEHOLDER_URL")) {
                        Log.d(TAG, "Loading remote URL after landing delay: " + remoteUrl);
                        webView.loadUrl(remoteUrl);
                    } else {
                        Log.d(TAG, "No valid remote URL configured. Staying on landing.");
                        Toast.makeText(this, "No content source configured.", Toast.LENGTH_LONG).show();
                    }
                }
            }, LANDING_DELAY_MS);

        } else if (indexExists) {
            // ── Direct Local Load ──
            Log.d(TAG, "Loading local index.html");
            webView.loadUrl(LOCAL_INDEX);

        } else {
            // ── Remote Load ──
            String remoteUrl = getLaunchUrlFromConfig();
            if (remoteUrl != null && !remoteUrl.isEmpty() && !remoteUrl.equals("PLACEHOLDER_URL")) {
                if (isNetworkAvailable()) {
                    Log.d(TAG, "Loading remote URL: " + remoteUrl);
                    webView.loadUrl(remoteUrl);
                } else {
                    // No internet + no cache → show error page
                    if (!hasCachedContent()) {
                        Log.d(TAG, "No network and no cache. Loading error page.");
                        isFirstLaunchWithoutInternet = true;
                        loadErrorPage();
                    } else {
                        // Has cache → let WebView use cache
                        Log.d(TAG, "No network but cache exists. Attempting cached load.");
                        webView.loadUrl(remoteUrl);
                    }
                }
            } else {
                // No URL configured → show error page
                Log.d(TAG, "No launch URL configured. Loading error page.");
                loadErrorPage();
            }
        }
    }

    private void loadErrorPage() {
        Log.d(TAG, "Loading embedded error page.");
        runOnUiThread(() -> {
            webView.loadUrl(ERROR_PAGE);
        });
    }

    // ──────────────────────────────────────────────
    //  Config Parsing
    // ──────────────────────────────────────────────

    private String getLaunchUrlFromConfig() {
        if (launchUrl != null && !launchUrl.isEmpty()) {
            return launchUrl;
        }

        try {
            AssetManager assetManager = getAssets();
            InputStream inputStream = assetManager.open(CONFIG_FILE);
            int size = inputStream.available();
            byte[] buffer = new byte[size];
            inputStream.read(buffer);
            inputStream.close();
            String json = new String(buffer, "UTF-8");

            // Simple JSON parsing without external library
            // Extract "launch_url" value
            String key = "\"launch_url\"";
            int keyIndex = json.indexOf(key);
            if (keyIndex != -1) {
                int colonIndex = json.indexOf(':', keyIndex);
                int valueStart = json.indexOf('"', colonIndex + 1);
                int valueEnd = json.indexOf('"', valueStart + 1);
                if (valueStart != -1 && valueEnd != -1) {
                    launchUrl = json.substring(valueStart + 1, valueEnd);
                    Log.d(TAG, "Parsed launch_url from config: " + launchUrl);
                    return launchUrl;
                }
            }
        } catch (IOException e) {
            Log.e(TAG, "Failed to read config.json: " + e.getMessage());
        }

        return null;
    }

    // ──────────────────────────────────────────────
    //  Asset Helpers
    // ──────────────────────────────────────────────

    private boolean assetFileExists(String path) {
        try {
            AssetManager assetManager = getAssets();
            InputStream inputStream = assetManager.open(path);
            inputStream.close();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    // ──────────────────────────────────────────────
    //  Network & Cache Detection
    // ──────────────────────────────────────────────

    private boolean isNetworkAvailable() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return false;
        NetworkInfo activeNetwork = cm.getActiveNetworkInfo();
        return activeNetwork != null && activeNetwork.isConnectedOrConnecting();
    }

    private boolean hasCachedContent() {
        // Check if any WebView cache exists
        try {
            File cacheDir = new File(getCacheDir(), "WebView");
            if (!cacheDir.exists()) return false;

            // Check for Chromium HTTP cache
            File chromiumCache = new File(cacheDir, "Default/HTTP Cache");
            if (chromiumCache.exists()) {
                File cacheDataDir = new File(chromiumCache, "Cache_Data");
                if (cacheDataDir.exists() && cacheDataDir.isDirectory()) {
                    String[] files = cacheDataDir.list();
                    if (files != null && files.length > 0) return true;
                }
                // Check the HTTP Cache directory itself
                String[] files = chromiumCache.list();
                if (files != null && files.length > 0) return true;
            }

            // Check for any files in the WebView directory
            File[] cacheFiles = cacheDir.listFiles();
            if (cacheFiles != null && cacheFiles.length > 0) return true;

            // Also check app cache
            File appCache = new File(cacheDir, "Application Cache");
            if (appCache.exists()) {
                String[] appCacheFiles = appCache.list();
                if (appCacheFiles != null && appCacheFiles.length > 0) return true;
            }

        } catch (Exception e) {
            Log.w(TAG, "Error checking cache: " + e.getMessage());
        }
        return false;
    }

    // ──────────────────────────────────────────────
    //  Download Handler
    // ──────────────────────────────────────────────

    private void handleDownload(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // Scoped storage — use DownloadManager
            downloadUsingManager(url, userAgent, contentDisposition, mimetype);
        } else {
            // Request write permission before downloading
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this,
                    new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE, Manifest.permission.READ_EXTERNAL_STORAGE},
                    PERMISSION_REQUEST_CODE + 1);
                Toast.makeText(this, "Storage permission needed for downloads.", Toast.LENGTH_SHORT).show();
            } else {
                downloadUsingManager(url, userAgent, contentDisposition, mimetype);
            }
        }
    }

    private void downloadUsingManager(String url, String userAgent, String contentDisposition, String mimetype) {
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
        request.setMimeType(mimetype);
        request.addRequestHeader("User-Agent", userAgent);
        request.addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url));
        request.setDescription("Downloading file...");
        request.setTitle(URLUtil.guessFileName(url, contentDisposition, mimetype));
        request.allowScanningByMediaScanner();
        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
            URLUtil.guessFileName(url, contentDisposition, mimetype));

        DownloadManager downloadManager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        if (downloadManager != null) {
            downloadManager.enqueue(request);
            Toast.makeText(this, "Download started...", Toast.LENGTH_SHORT).show();
        }
    }

    // ──────────────────────────────────────────────
    //  File Chooser Result Handling
    // ──────────────────────────────────────────────

    private void handleFileChooserResult(int resultCode, Intent data) {
        if (filePathCallback == null) return;

        Uri[] results = null;

        if (resultCode == Activity.RESULT_OK && data != null) {
            String dataString = data.getDataString();
            ClipData clipData = data.getClipData();

            if (clipData != null) {
                // Multiple files selected
                results = new Uri[clipData.getItemCount()];
                for (int i = 0; i < clipData.getItemCount(); i++) {
                    results[i] = clipData.getItemAt(i).getUri();
                }
            } else if (dataString != null) {
                // Single file selected
                results = new Uri[]{Uri.parse(dataString)};
            } else if (cameraImageUri != null) {
                // Photo from camera
                results = new Uri[]{cameraImageUri};
            }
        }

        filePathCallback.onReceiveValue(results);
        filePathCallback = null;
        cameraImageUri = null;
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        // Handle legacy file chooser (pre-Lollipop)
        if (requestCode == PERMISSION_REQUEST_CODE) {
            if (filePathCallbackLegacy != null) {
                Uri result = (data != null && resultCode == Activity.RESULT_OK) ? data.getData() : null;
                filePathCallbackLegacy.onReceiveValue(result);
                filePathCallbackLegacy = null;
            }
        }
    }

    // ──────────────────────────────────────────────
    //  Permissions
    // ──────────────────────────────────────────────

    private void requestAllPermissions() {
        String[] permissions = {
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.READ_EXTERNAL_STORAGE,
            Manifest.permission.READ_MEDIA_IMAGES,
            Manifest.permission.READ_MEDIA_VIDEO,
            Manifest.permission.READ_MEDIA_AUDIO,
        };

        // Filter for ungranted permissions
        java.util.ArrayList<String> needed = new java.util.ArrayList<>();
        for (String perm : permissions) {
            if (ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED) {
                needed.add(perm);
            }
        }

        if (!needed.isEmpty()) {
            ActivityCompat.requestPermissions(this, needed.toArray(new String[0]), PERMISSION_REQUEST_CODE);
        }

        // For Android 11+ manage external storage
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (!Environment.isExternalStorageManager()) {
                // Optionally guide the user to grant this — uncomment for full file access:
                // Intent intent = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                //     Uri.parse("package:" + getPackageName()));
                // startActivity(intent);
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PERMISSION_REQUEST_CODE) {
            for (int grantResult : grantResults) {
                if (grantResult == PackageManager.PERMISSION_DENIED) {
                    Log.w(TAG, "Some permissions were denied by user.");
                    // App continues to function — WebView WebChromeClient auto-grants web requests
                }
            }
        }
    }

    // ──────────────────────────────────────────────
    //  Back Button Handling
    // ──────────────────────────────────────────────

    // Semua tombol kembali diteruskan ke halaman (HTML) yang menghitung ketukan 1x/2x/3x.
    // Android tidak lagi menutup/menyembunyikan aplikasi sendiri, supaya ketukan cepat tidak "bocor".
    private void handleBack() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        if (webView.canGoBack()) {
            webView.goBack();
            return;
        }
        webView.evaluateJavascript(
            "(function(){try{if(window.__nativeBack){window.__nativeBack();return true;}}catch(e){}return false;})()",
            value -> {
                // Kalau halaman tidak punya penangan (misalnya halaman error), pakai perilaku bawaan
                if (!"true".equals(value)) {
                    super.onBackPressed();
                }
            }
        );
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            handleBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    // ──────────────────────────────────────────────
    //  Lifecycle
    // ──────────────────────────────────────────────

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
        // Jendela konfirmasi Android ditutup: kalau tadi menekan Update, pemasangan sedang berjalan.
        // (Kalau tadi menekan Batal, hasilnya datang lewat receiver dan menimpa tampilan ini.)
        if (awaitingInstallConfirm) {
            awaitingInstallConfirm = false;
            jsCall("__updWorking()");
        }
        // Kembali dari halaman izin "Pasang aplikasi tidak dikenal": lanjutkan update
        if (pendingUpdateUrl != null) {
            String u = pendingUpdateUrl;
            pendingUpdateUrl = null;
            if (Build.VERSION.SDK_INT >= 26 && getPackageManager().canRequestPackageInstalls()) {
                downloadAndInstall(u);
            } else {
                jsCall("__updFail('Izin belum diberikan. Ketuk Coba lagi, lalu aktifkan izinnya')");
            }
        }
    }

    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        try { unregisterReceiver(installReceiver); } catch (Exception ignored) { }
        if (webView != null) {
            webViewContainer.removeView(webView);
            webView.loadUrl("about:blank");
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        if (handler != null) {
            handler.removeCallbacksAndMessages(null);
        }
        super.onDestroy();
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onRestoreInstanceState(@NonNull Bundle savedInstanceState) {
        super.onRestoreInstanceState(savedInstanceState);
        // Setelah ditutup lewat kembali 3x, jangan pulihkan halaman lama
        if (getSharedPreferences("app", MODE_PRIVATE).getBoolean("cold", false)) return;
        if (webView != null) {
            webView.restoreState(savedInstanceState);
        }
    }
}
