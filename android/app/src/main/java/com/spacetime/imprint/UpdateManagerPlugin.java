package com.spacetime.imprint;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * 应用内更新原生能力：
 * - fetchText：拉取 updates/version.json（原生 HTTP，避免 WebView CORS）
 * - downloadFile：下载内容包 / APK，并做 sha256 校验
 * - installContentPack：把 zip 解到应用私有目录 filesDir/content/<version>
 * - readContentFile：按相对路径读取当前内容包文件
 * - getContentState：读取当前已安装内容版本
 * - installApk：通过 FileProvider + 系统安装器安装 APK（不绕过系统确认）
 *
 * 内容包 zip 内部路径与站点 static/ 对齐：quiz/…、config/…、cards/…、story-intros/…
 */
@CapacitorPlugin(name = "AppUpdater")
public class UpdateManagerPlugin extends Plugin {

    private static final int TIMEOUT_MS = 15000;
    private static final long MAX_TEXT_BYTES = 2L * 1024 * 1024;      // version.json 上限 2 MB
    private static final long MAX_DOWNLOAD_BYTES = 512L * 1024 * 1024; // 单个下载上限 512 MB
    private static final long MAX_UNZIP_BYTES = 1024L * 1024 * 1024;   // 解包总量上限 1 GB
    private static final int MAX_UNZIP_ENTRIES = 20000;

    // 下载进度事件：字段 loaded/total/phase，total 为 0 表示服务端未返回 Content-Length
    private static final String EVENT_PROGRESS = "downloadProgress";
    private static final long PROGRESS_INTERVAL_MS = 120L;

    // 同一时间只跑一个下载：每次下载领一个代号，取消时让代号失效。
    // 用代号而不是布尔量，避免「取消后立刻重试」时旧任务把新任务也一起取消。
    private volatile int downloadGeneration = 0;
    private volatile HttpURLConnection downloadConn = null;

    private static final ExecutorService IO = Executors.newFixedThreadPool(2);

    // ==================== 网络 ====================

    private static HttpURLConnection open(String url) throws IOException {
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme();
        if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) {
            throw new IOException("仅支持 http/https 更新地址");
        }
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(TIMEOUT_MS);
        conn.setReadTimeout(TIMEOUT_MS);
        conn.setInstanceFollowRedirects(true);
        conn.setRequestProperty("Accept-Encoding", "identity");
        conn.setRequestProperty("Cache-Control", "no-cache");
        return conn;
    }

    @PluginMethod
    public void fetchText(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) {
            call.reject("缺少 url");
            return;
        }
        IO.execute(() -> {
            HttpURLConnection conn = null;
            try {
                conn = open(url);
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    call.reject("HTTP " + code);
                    return;
                }
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream in = new BufferedInputStream(conn.getInputStream())) {
                    byte[] buf = new byte[8192];
                    int n;
                    long total = 0;
                    while ((n = in.read(buf)) > 0) {
                        total += n;
                        if (total > MAX_TEXT_BYTES) throw new IOException("响应过大");
                        out.write(buf, 0, n);
                    }
                }
                JSObject ret = new JSObject();
                ret.put("text", out.toString("UTF-8"));
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "网络请求失败" : e.getMessage());
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    @PluginMethod
    public void downloadFile(PluginCall call) {
        String url = call.getString("url");
        String sha256 = call.getString("sha256", "");
        String fileName = call.getString("fileName", "");
        if (url == null || url.isEmpty()) {
            call.reject("缺少 url");
            return;
        }
        if (sha256 == null || sha256.isEmpty()) {
            call.reject("缺少 sha256，拒绝下载未校验文件");
            return;
        }
        // 每次下载领取新代号；取消会让当前代号失效
        final int gen = ++downloadGeneration;
        IO.execute(() -> {
            File part = null;
            HttpURLConnection conn = null;
            try {
                String safeName = safeFileName(fileName, url);
                File dir = new File(getContext().getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new IOException("无法创建缓存目录");
                File dest = new File(dir, safeName);
                part = new File(dir, safeName + ".part");

                conn = open(url);
                downloadConn = conn;
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) throw new IOException("HTTP " + code);

                // 服务端不返回 Content-Length 时从响应头拿不到长度：total 保持 0，前端只显示已下载字节数
                long contentLength = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                        ? conn.getContentLengthLong() : conn.getContentLength();
                if (contentLength < 0) contentLength = 0;
                emitProgress(0, contentLength, "downloading");

                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                long total = 0;
                long lastNotify = 0;
                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(part)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        if (gen != downloadGeneration) throw new IOException("已取消下载");
                        total += n;
                        if (total > MAX_DOWNLOAD_BYTES) throw new IOException("下载文件过大");
                        digest.update(buf, 0, n);
                        out.write(buf, 0, n);
                        long now = SystemClock.elapsedRealtime();
                        if (now - lastNotify >= PROGRESS_INTERVAL_MS) {
                            lastNotify = now;
                            emitProgress(total, contentLength, "downloading");
                        }
                    }
                }
                if (gen != downloadGeneration) throw new IOException("已取消下载");
                // 字节已收完，开始比对 digest 并落盘：这是真实的「校验中」阶段
                emitProgress(total, contentLength, "verifying");

                String actual = toHex(digest.digest());
                if (sha256 != null && !sha256.isEmpty() && !sha256.equalsIgnoreCase(actual)) {
                    throw new IOException("sha256 校验失败");
                }
                if (dest.exists() && !dest.delete()) throw new IOException("无法替换旧文件");
                if (!part.renameTo(dest)) throw new IOException("无法保存下载文件");
                part = null;

                JSObject ret = new JSObject();
                ret.put("path", dest.getAbsolutePath());
                ret.put("bytes", total);
                ret.put("sha256", actual);
                call.resolve(ret);
            } catch (Exception e) {
                // 取消或失败都删掉 .part，绝不把半个安装包留给下次
                if (part != null && part.exists()) part.delete();
                if (gen != downloadGeneration) {
                    call.reject("已取消下载", "CANCELLED");
                } else {
                    call.reject(e.getMessage() == null ? "下载失败" : e.getMessage(), "DOWNLOAD_FAILED");
                }
            } finally {
                downloadConn = null;
                if (conn != null) conn.disconnect();
            }
        });
    }

    /** 取消当前下载：让代号失效并断开连接，阻塞中的 read() 会立即抛错 */
    @PluginMethod
    public void cancelDownload(PluginCall call) {
        downloadGeneration++;
        HttpURLConnection conn = downloadConn;
        if (conn != null) {
            try {
                conn.disconnect();
            } catch (Exception ignored) { /* 已断开 */ }
        }
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        call.resolve(ret);
    }

    private void emitProgress(long loaded, long total, String phase) {
        try {
            JSObject data = new JSObject();
            data.put("loaded", loaded);
            data.put("total", total);
            data.put("phase", phase);
            notifyListeners(EVENT_PROGRESS, data);
        } catch (Exception ignored) { /* 没有前端监听时不影响下载 */ }
    }

    // ==================== 内容包 ====================

    @PluginMethod
    public void installContentPack(PluginCall call) {
        String zipPath = call.getString("zipPath");
        String version = call.getString("version", "");
        if (zipPath == null || zipPath.isEmpty() || version == null || version.isEmpty()) {
            call.reject("缺少 zipPath 或 version");
            return;
        }
        IO.execute(() -> {
            File tmp = null;
            try {
                File zip = new File(zipPath);
                if (!zip.isFile()) throw new IOException("内容包不存在");

                File root = contentRoot();
                if (!root.exists() && !root.mkdirs()) throw new IOException("无法创建内容目录");

                String dirName = "v" + safeSegment(version);
                File target = new File(root, dirName);
                tmp = new File(root, "tmp-" + UUID.randomUUID().toString());

                long total = 0;
                int count = 0;
                try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zip)))) {
                    ZipEntry entry;
                    byte[] buf = new byte[16384];
                    while ((entry = zis.getNextEntry()) != null) {
                        count++;
                        if (count > MAX_UNZIP_ENTRIES) throw new IOException("内容包条目过多");
                        String name = entry.getName().replace('\\', '/');
                        if (name.startsWith("/") || name.contains("../") || name.matches("^[A-Za-z]:.*")) {
                            throw new IOException("内容包包含非法路径");
                        }
                        File out = new File(tmp, name);
                        String tmpPath = tmp.getCanonicalPath();
                        if (!out.getCanonicalPath().startsWith(tmpPath + File.separator)) {
                            throw new IOException("内容包路径越界");
                        }
                        if (entry.isDirectory()) {
                            if (!out.exists() && !out.mkdirs()) throw new IOException("无法创建目录");
                            continue;
                        }
                        File parent = out.getParentFile();
                        if (parent != null && !parent.exists() && !parent.mkdirs()) throw new IOException("无法创建目录");
                        try (FileOutputStream fos = new FileOutputStream(out)) {
                            int n;
                            while ((n = zis.read(buf)) > 0) {
                                total += n;
                                if (total > MAX_UNZIP_BYTES) throw new IOException("内容包解压后过大");
                                fos.write(buf, 0, n);
                            }
                        }
                    }
                }

                // 原子替换：先删除旧版本目录，再把临时目录改名成正式版本目录
                if (target.exists()) deleteRecursive(target);
                if (!tmp.renameTo(target)) throw new IOException("无法启用内容包");
                tmp = null;

                // 只保留当前版本，避免私有目录无限增长
                File[] olds = root.listFiles();
                if (olds != null) {
                    for (File f : olds) {
                        if (!f.equals(target)) deleteRecursive(f);
                    }
                }
                writeCurrent(version, dirName);

                JSObject ret = new JSObject();
                ret.put("version", version);
                ret.put("dir", target.getAbsolutePath());
                call.resolve(ret);
            } catch (Exception e) {
                if (tmp != null && tmp.exists()) deleteRecursive(tmp);
                call.reject(e.getMessage() == null ? "安装内容包失败" : e.getMessage());
            }
        });
    }

    @PluginMethod
    public void readContentFile(PluginCall call) {
        String path = call.getString("path");
        if (path == null || path.isEmpty()) {
            call.reject("缺少 path");
            return;
        }
        IO.execute(() -> {
            try {
                File current = currentDir();
                if (current == null) {
                    call.resolve(new JSObject().put("data", JSONObject.NULL));
                    return;
                }
                String clean = path.replace('\\', '/');
                if (clean.startsWith("/") || clean.contains("../")) {
                    call.reject("非法路径");
                    return;
                }
                File file = new File(current, clean);
                if (!file.getCanonicalPath().startsWith(current.getCanonicalPath() + File.separator)) {
                    call.reject("路径越界");
                    return;
                }
                if (!file.isFile()) {
                    call.resolve(new JSObject().put("data", JSONObject.NULL));
                    return;
                }
                String text = readText(file);
                call.resolve(new JSObject().put("data", text));
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "读取内容失败" : e.getMessage());
            }
        });
    }

    @PluginMethod
    public void getContentState(PluginCall call) {
        JSObject ret = new JSObject();
        File current = currentDir();
        if (current == null) {
            ret.put("version", "");
            ret.put("active", false);
            call.resolve(ret);
            return;
        }
        String version = "";
        JSONObject meta = readCurrent();
        if (meta != null) version = meta.optString("version", "");
        ret.put("version", version);
        ret.put("active", !version.isEmpty());
        ret.put("dir", current.getAbsolutePath());
        call.resolve(ret);
    }

    @PluginMethod
    public void clearContent(PluginCall call) {
        IO.execute(() -> {
            try {
                File root = contentRoot();
                deleteRecursive(root);
                JSObject ret = new JSObject();
                ret.put("cleared", true);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "清理失败" : e.getMessage());
            }
        });
    }

    // ==================== APK ====================

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            String pkg = getContext().getPackageName();
            JSObject ret = new JSObject();
            ret.put("versionName", pm.getPackageInfo(pkg, 0).versionName);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                ret.put("versionCode", pm.getPackageInfo(pkg, 0).getLongVersionCode());
            } else {
                ret.put("versionCode", pm.getPackageInfo(pkg, 0).versionCode);
            }
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "读取应用信息失败" : e.getMessage());
        }
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        String path = call.getString("path");
        if (path == null || path.isEmpty()) {
            call.reject("缺少 path");
            return;
        }
        try {
            File apk = new File(path);
            if (!apk.isFile()) {
                call.reject("安装包不存在");
                return;
            }
            File cache = getContext().getCacheDir();
            File files = getContext().getFilesDir();
            String canonical = apk.getCanonicalPath();
            if (!canonical.startsWith(cache.getCanonicalPath() + File.separator)
                    && !canonical.startsWith(files.getCanonicalPath() + File.separator)) {
                call.reject("安装包路径不在应用目录内");
                return;
            }

            String pkg = getContext().getPackageName();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                    Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + pkg));
                    settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(settings);
                    JSObject ret = new JSObject();
                    ret.put("launched", false);
                    ret.put("needsPermission", true);
                    call.resolve(ret);
                    return;
                }
            }

            Uri uri = FileProvider.getUriForFile(getContext(), pkg + ".fileprovider", apk);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);

            JSObject ret = new JSObject();
            ret.put("launched", true);
            ret.put("needsPermission", false);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "调起安装器失败" : e.getMessage());
        }
    }

    // ==================== 文件工具 ====================

    private File contentRoot() {
        return new File(getContext().getFilesDir(), "content");
    }

    private JSONObject readCurrent() {
        File meta = new File(contentRoot(), "current.json");
        if (!meta.isFile()) return null;
        try {
            JSONObject obj = new JSONObject(readText(meta));
            return obj;
        } catch (Exception e) {
            return null;
        }
    }

    private File currentDir() {
        JSONObject meta = readCurrent();
        if (meta == null) return null;
        String dir = meta.optString("dir", "");
        if (dir.isEmpty()) return null;
        File root = contentRoot();
        File target = new File(root, dir);
        try {
            if (!target.isDirectory()) return null;
            if (!target.getCanonicalPath().startsWith(root.getCanonicalPath() + File.separator)) return null;
            return target;
        } catch (IOException e) {
            return null;
        }
    }

    private void writeCurrent(String version, String dirName) throws Exception {
        JSONObject obj = new JSONObject();
        obj.put("version", version);
        obj.put("dir", dirName);
        obj.put("installedAt", System.currentTimeMillis());
        try (FileOutputStream out = new FileOutputStream(new File(contentRoot(), "current.json"))) {
            out.write(obj.toString().getBytes(StandardCharsets.UTF_8));
        }
    }

    private static String readText(File file) throws IOException {
        try (FileInputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        }
    }

    private static String safeSegment(String value) {
        String s = value.replaceAll("[^0-9A-Za-z._-]", "_");
        if (s.isEmpty()) s = "unknown";
        return s.length() > 64 ? s.substring(0, 64) : s;
    }

    private static String safeFileName(String fileName, String url) {
        String name = fileName;
        if (name == null || name.trim().isEmpty()) {
            String path = Uri.parse(url).getLastPathSegment();
            name = path == null ? "download.bin" : path;
        }
        name = new File(name).getName();
        name = name.replaceAll("[^0-9A-Za-z._-]", "_");
        if (name.isEmpty()) name = "download.bin";
        return name.length() > 120 ? name.substring(name.length() - 120) : name;
    }

    private static String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    private static void deleteRecursive(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) deleteRecursive(child);
            }
        }
        file.delete();
    }
}
