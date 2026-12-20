package com.custom.browser;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.os.Environment;

import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Cek dan pasang update APK di latar belakang (dijalankan WorkManager, walau aplikasi tertutup).
// Logika versi sama dengan halaman App Update: versi = 1000 + nomor build di tag rilis.
public class UpdateWorker extends Worker {
    static final String WORK_NAME = "manz-apk-auto-update";
    static final String REPO = "manz4vps/manz-panel-releases";
    static final String APK_NAME = "Manz4Panel-update.apk";
    static final String ACTION_BG_RESULT = "com.custom.browser.BG_INSTALL_RESULT";

    public UpdateWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        try {
            long installed = installedVersionCode(ctx);
            JSONObject rel = fetchLatest();
            if (rel == null) return Result.retry();

            Matcher m = Pattern.compile("(\\d+)\\s*$").matcher(rel.optString("tag_name", ""));
            if (!m.find()) return Result.success();
            String build = m.group(1);
            long latest = 1000L + Long.parseLong(build);
            if (latest <= installed) return Result.success();

            String url = pickApkUrl(rel.optJSONArray("assets"), build);
            if (url == null) return Result.success();

            File dir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir == null) return Result.retry();
            File apk = new File(dir, APK_NAME);
            if (!download(url, apk)) return Result.retry();

            if (apkVersionCode(ctx, apk) <= installed) {
                apk.delete();
                return Result.success();
            }
            install(ctx, apk);
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }

    static long installedVersionCode(Context ctx) throws Exception {
        PackageInfo info = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    static long apkVersionCode(Context ctx, File apk) {
        try {
            PackageInfo info = ctx.getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
            if (info == null) return 0;
            return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    static JSONObject fetchLatest() throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL("https://api.github.com/repos/" + REPO + "/releases/latest").openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "Manz4Panel-APK");
        c.setRequestProperty("Accept", "application/vnd.github+json");
        try {
            if (c.getResponseCode() != 200) return null;
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            }
            return new JSONObject(bo.toString("UTF-8"));
        } finally {
            c.disconnect();
        }
    }

    // Pilih file APK yang namanya memuat ".<build>.apk"; kalau tidak ada, ambil APK pertama
    static String pickApkUrl(JSONArray assets, String build) throws Exception {
        if (assets == null) return null;
        String fallback = null;
        for (int i = 0; i < assets.length(); i++) {
            JSONObject a = assets.getJSONObject(i);
            String name = a.optString("name", "");
            if (!name.toLowerCase().endsWith(".apk")) continue;
            String url = a.optString("browser_download_url", null);
            if (name.contains("." + build + ".apk")) return url;
            if (fallback == null) fallback = url;
        }
        return fallback;
    }

    static boolean download(String url, File out) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(60000);
        c.setInstanceFollowRedirects(true);
        try {
            if (c.getResponseCode() != 200) return false;
            File tmp = new File(out.getParentFile(), out.getName() + ".part");
            try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(tmp)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            }
            if (out.exists()) out.delete();
            return tmp.renameTo(out);
        } finally {
            c.disconnect();
        }
    }

    static void install(Context ctx, File apk) throws Exception {
        PackageInstaller installer = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
            new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(ctx.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) {
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int id = installer.createSession(params);
        PackageInstaller.Session session = installer.openSession(id);
        try {
            try (InputStream in = new FileInputStream(apk);
                 OutputStream out = session.openWrite("update.apk", 0, apk.length())) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                session.fsync(out);
            }
            Intent cb = new Intent(ACTION_BG_RESULT).setPackage(ctx.getPackageName());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, id, cb, flags);
            session.commit(pi.getIntentSender());
        } catch (Exception e) {
            session.abandon();
            throw e;
        } finally {
            session.close();
        }
    }
}
