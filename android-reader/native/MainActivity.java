package local.leaflight.reader;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ConcurrentHashMap;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.io.ByteArrayOutputStream;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.content.ClipData;
import android.content.ClipboardManager;
import org.json.JSONArray;
import org.json.JSONObject;

/** Local reader shell. AI requests use fixed official HTTPS endpoints in native code. */
public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int OPEN_FILE = 301, SAVE_FILE = 302;
    private WebView web;
    private FrameLayout frame;
    private boolean immersive;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] exportBytes;
    private String exportShareUrl;
    private WebView pdfView;
    private String pdfRequest;
    private final android.os.Handler pdfHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private Runnable pdfTimeout;
    private final ExecutorService poolNetwork = Executors.newFixedThreadPool(2);
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private final ConcurrentHashMap<String, HttpsURLConnection> requests = new ConcurrentHashMap<>();
    private volatile boolean destroyed;
    private final ConcurrentHashMap<String, GeminiGateway> generationSessions = new ConcurrentHashMap<>();
    private final java.util.Set<String> pendingRequests = ConcurrentHashMap.newKeySet();
    private final java.util.Set<String> cancelledRequests = ConcurrentHashMap.newKeySet();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(246, 245, 240));
        web = new WebView(this);
        frame.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 30) {
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                // Android 15+ enforces edge-to-edge for this target; older systems use adjustResize.
                int mask = (immersive ? WindowInsets.Type.displayCutout() : WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()) | (Build.VERSION.SDK_INT >= 35 ? WindowInsets.Type.ime() : 0);
                android.graphics.Insets bars = insets.getInsets(mask);
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // Only user-picked SAF documents, delivered through the file chooser.
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setTextZoom(100);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web.addJavascriptInterface(new ExportBridge(), "ReaderNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if ("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost()) && path != null && path.startsWith("/assets/") && !path.contains("..") && !path.contains("\\") && path.indexOf(0) < 0) {
                    String name = path.substring("/assets/".length());
                    try {
                        InputStream stream = getAssets().open("web/" + name);
                        String mime = name.endsWith(".html") ? "text/html" : name.endsWith(".js") ? "text/javascript" : name.endsWith(".css") ? "text/css" : "application/octet-stream";
                        return new WebResourceResponse(mime, "UTF-8", 200, "OK", Collections.singletonMap("X-Content-Type-Options", "nosniff"), stream);
                    } catch (Exception ignored) { }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().equals(ORIGIN + "/assets/index.html");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "application/zip", "application/octet-stream", "text/plain", "application/epub+zip"});
                try { startActivityForResult(intent, OPEN_FILE); }
                catch (Exception e) { fileCallback.onReceiveValue(null); fileCallback = null; }
                return true;
            }
            @Override public boolean onJsConfirm(WebView view, String url, String message, android.webkit.JsResult result) {
                new android.app.AlertDialog.Builder(MainActivity.this).setMessage(message)
                    .setNegativeButton(android.R.string.cancel, (d, w) -> result.cancel())
                    .setPositiveButton(android.R.string.ok, (d, w) -> result.confirm())
                    .setOnCancelListener(d -> result.cancel()).show();
                return true;
            }
        });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        web.loadUrl(ORIGIN + "/assets/index.html");
    }
    private void back() {
        web.evaluateJavascript("typeof readerBack === 'function' && readerBack()", result -> {
            if (!"true".equals(result)) finish();
        });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onResume() {
        super.onResume();
        if (immersive) applyImmersive(true);
    }
    private void applyImmersive(boolean active) {
        immersive = active;
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                int types = WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars();
                if (active) {
                    controller.hide(types);
                    controller.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                } else controller.show(types);
            }
            if (frame != null) frame.requestApplyInsets();
        } else {
            int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
            if (active) flags |= View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
    }
    @Override protected void onPause() {
        web.evaluateJavascript("typeof readerFlush === 'function' && readerFlush()", null);
        super.onPause();
    }
    private void report(String result) {
        runOnUiThread(() -> { if (!isFinishing()) web.evaluateJavascript("window.readerExportResult && window.readerExportResult(" + JSONObject.quote(result) + ")", null); });
    }
    private void pdfResult(String id, String status) {
        if (!destroyed && !isFinishing()) web.evaluateJavascript("window.readerPDFResult && window.readerPDFResult(" + JSONObject.quote(id) + "," + JSONObject.quote(status) + ")", null);
    }
    private void closePDF() {
        if (pdfTimeout != null) pdfHandler.removeCallbacks(pdfTimeout);
        pdfTimeout = null; pdfRequest = null;
        if (pdfView != null) { pdfView.stopLoading(); pdfView.destroy(); pdfView = null; }
    }
    private void printPDF(String id, String title, String html) {
        if (pdfView != null) { pdfResult(id, "busy"); return; }
        if (destroyed || isFinishing()) return;
        pdfRequest = id;
        final WebView printer = new WebView(this); pdfView = printer;
        WebSettings config = printer.getSettings();
        config.setJavaScriptEnabled(false); config.setAllowFileAccess(false); config.setAllowContentAccess(false);
        config.setBlockNetworkLoads(true); config.setDomStorageEnabled(false); config.setTextZoom(100);
        config.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        printer.setWebViewClient(new WebViewClient() {
            private boolean started;
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                // loadDataWithBaseURL supplies its main document through an internal data URL.
                // Allow that document; all external subresources remain blocked.
                if ("data".equals(request.getUrl().getScheme()) || request.isForMainFrame() && (ORIGIN + "/print/").equals(request.getUrl().toString())) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (started || pdfView != printer || destroyed) return;
                started = true;
                if (pdfTimeout != null) pdfHandler.removeCallbacks(pdfTimeout);
                try {
                    android.print.PrintManager manager = (android.print.PrintManager) getSystemService(PRINT_SERVICE);
                    if (manager == null) throw new IllegalStateException();
                    final android.print.PrintDocumentAdapter delegate = printer.createPrintDocumentAdapter(title);
                    android.print.PrintDocumentAdapter adapter = new android.print.PrintDocumentAdapter() {
                        @Override public void onStart() { delegate.onStart(); }
                        @Override public void onLayout(android.print.PrintAttributes oldAttributes, android.print.PrintAttributes newAttributes, android.os.CancellationSignal cancellation, LayoutResultCallback callback, Bundle extras) { delegate.onLayout(oldAttributes, newAttributes, cancellation, callback, extras); }
                        @Override public void onWrite(android.print.PageRange[] pages, android.os.ParcelFileDescriptor destination, android.os.CancellationSignal cancellation, WriteResultCallback callback) { delegate.onWrite(pages, destination, cancellation, callback); }
                        @Override public void onFinish() { try { delegate.onFinish(); } finally { if (pdfView == printer) closePDF(); } }
                    };
                    manager.print(title, adapter, new android.print.PrintAttributes.Builder().setMediaSize(android.print.PrintAttributes.MediaSize.ISO_A4).setColorMode(android.print.PrintAttributes.COLOR_MODE_COLOR).build());
                    // Android's system dialog owns Save-as-PDF and cancellation. Opening it is not a saved-file acknowledgement.
                    pdfResult(id, "opened");
                } catch (Exception error) { closePDF(); pdfResult(id, "failed"); }
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                if (request.isForMainFrame() && pdfView == printer) { closePDF(); pdfResult(id, "failed"); }
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse error) {
                if (request.isForMainFrame() && pdfView == printer) { closePDF(); pdfResult(id, "failed"); }
            }
        });
        pdfTimeout = () -> { if (pdfView == printer) { closePDF(); pdfResult(id, "failed"); } };
        pdfHandler.postDelayed(pdfTimeout, 60000);
        printer.loadDataWithBaseURL(ORIGIN + "/print/", html, "text/html", "UTF-8", null);
    }
    private final class ExportBridge {
        @JavascriptInterface public void hideKeyboard() {
            runOnUiThread(() -> {
                android.view.inputmethod.InputMethodManager input = (android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                if (input != null && web != null) input.hideSoftInputFromWindow(web.getWindowToken(), 0);
            });
        }
        @JavascriptInterface public void exportPDF(String id, String title, String html) {
            if (id == null || !id.matches("[a-zA-Z0-9-]{1,80}")) return;
            if (html == null || html.length() > 24 * 1024 * 1024 || title == null || title.length() > 240) { runOnUiThread(() -> pdfResult(id, "too-large")); return; }
            runOnUiThread(() -> printPDF(id, title.replaceAll("[\\p{Cntrl}/\\\\]", " "), html));
        }
        @JavascriptInterface public void setImmersive(boolean active) { runOnUiThread(() -> applyImmersive(active)); }
        private SecretKey key(boolean create) throws Exception {
            KeyStore store = KeyStore.getInstance("AndroidKeyStore"); store.load(null);
            SecretKey existing = (SecretKey) store.getKey("leaflight-gemini", null);
            if (existing != null || !create) return existing;
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder("leaflight-gemini", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            return generator.generateKey();
        }
        private android.content.SharedPreferences aiPrefs() { return getSharedPreferences("gemini", MODE_PRIVATE); }
        @JavascriptInterface public synchronized boolean migrateAISettings(String legacyModel) {
            android.content.SharedPreferences p = aiPrefs();
            if (p.getInt("version", 0) == 2) return true;
            try {
                String source = GeminiGateway.provider(p.getString("provider", "gemini"));
                String id = legacyModel == null || legacyModel.isEmpty() ? GeminiGateway.defaultModel(source) : GeminiGateway.model(legacyModel);
                android.content.SharedPreferences.Editor edit = p.edit().putInt("version", 2).putString(source + ".model", id);
                if (p.contains("key")) edit.putString(source + ".key", p.getString("key", "")).putString(source + ".iv", p.getString("iv", ""));
                return edit.remove("key").remove("iv").commit();
            } catch (Exception ignored) { return false; }
        }
        @JavascriptInterface public synchronized String getAISettings() {
            try {
                if (!migrateAISettings("")) return "{}";
                JSONObject profiles = new JSONObject();
                for (String source : new String[]{"gemini", "vertex-express", "deepseek", "openai"}) {
                    profiles.put(source, new JSONObject().put("model", aiPrefs().getString(source + ".model", GeminiGateway.defaultModel(source))).put("hasKey", aiPrefs().contains(source + ".key")));
                }
                return new JSONObject().put("provider", getGeminiProvider()).put("profiles", profiles).toString();
            } catch (Exception ignored) { return "{}"; }
        }
        @JavascriptInterface public synchronized boolean saveAISettings(String json) {
            try {
                if (!migrateAISettings("")) return false;
                JSONObject input = new JSONObject(json);
                String source = GeminiGateway.provider(input.getString("provider"));
                String model = GeminiGateway.model(input.getString("model"));
                String value = input.optString("apiKey", "").trim();
                android.content.SharedPreferences.Editor edit = aiPrefs().edit().putString("provider", source).putString(source + ".model", model);
                if (input.optBoolean("clearKey", false)) edit.remove(source + ".iv").remove(source + ".key");
                else if (!value.isEmpty()) {
                    GeminiGateway config = new GeminiGateway(value, source, model);
                    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key(true));
                    edit.putString(source + ".iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP));
                    edit.putString(source + ".key", Base64.encodeToString(cipher.doFinal(config.apiKey.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP));
                }
                return edit.commit();
            } catch (Exception ignored) { return false; }
        }
        @JavascriptInterface public synchronized boolean saveKey(String value) { return saveGeminiSettings(value, getGeminiProvider()); }
        @JavascriptInterface public synchronized String getGeminiProvider() { return GeminiGateway.provider(aiPrefs().getString("provider", "gemini")); }
        @JavascriptInterface public synchronized boolean saveGeminiSettings(String value, String source) {
            try { return saveAISettings(new JSONObject().put("provider", source).put("model", aiPrefs().getString(source + ".model", GeminiGateway.defaultModel(source))).put("apiKey", value == null ? "" : value).toString()); }
            catch (Exception ignored) { return false; }
        }
        @JavascriptInterface public synchronized boolean hasKey() { migrateAISettings(""); return aiPrefs().contains(getGeminiProvider() + ".key"); }
        @JavascriptInterface public synchronized void removeKey() {
            migrateAISettings(""); String source = getGeminiProvider();
            aiPrefs().edit().remove(source + ".iv").remove(source + ".key").commit();
        }
        private synchronized String readKey(String source) {
            try {
                android.content.SharedPreferences p = aiPrefs(); SecretKey secret = key(false);
                if (secret == null || !p.contains(source + ".iv") || !p.contains(source + ".key")) return null;
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, secret, new GCMParameterSpec(128, Base64.decode(p.getString(source + ".iv", ""), Base64.NO_WRAP)));
                return new String(cipher.doFinal(Base64.decode(p.getString(source + ".key", ""), Base64.NO_WRAP)), StandardCharsets.UTF_8);
            } catch (Exception ignored) { return null; }
        }
        @JavascriptInterface public synchronized boolean beginAIRequest(String id, String json) {
            if (id == null || !id.matches("[a-zA-Z0-9-]{1,80}") || destroyed || generationSessions.containsKey(id)) return false;
            try {
                if (!migrateAISettings("")) return false;
                JSONObject input = new JSONObject(json); String source = GeminiGateway.provider(input.getString("provider"));
                String value = input.optString("apiKey", "").trim();
                String secret = value.isEmpty() ? readKey(source) : value;
                generationSessions.put(id, new GeminiGateway(secret, source, input.getString("model"))); return true;
            } catch (Exception ignored) { return false; }
        }
        @JavascriptInterface public synchronized boolean beginGeneration(String id) {
            try { return beginAIRequest(id, new JSONObject().put("provider", getGeminiProvider()).put("model", aiPrefs().getString(getGeminiProvider() + ".model", GeminiGateway.defaultModel(getGeminiProvider()))).toString()); }
            catch (Exception ignored) { return false; }
        }
        @JavascriptInterface public void endGeneration(String id) { if (id != null) generationSessions.remove(id); }
        @JavascriptInterface public void cancelGeneration(String id) {
            if (id == null || !id.matches("[a-zA-Z0-9-]{1,80}")) return;
            if (!pendingRequests.contains(id)) return;
            cancelledRequests.add(id);
            HttpsURLConnection connection = requests.get(id);
            if (connection != null) connection.disconnect();
        }
        @JavascriptInterface public void generate(String id, String model, String body, String session) {
            if (id == null || !id.matches("[a-zA-Z0-9-]{1,80}") || model == null || !model.matches("[a-zA-Z0-9._-]{1,100}") || body == null || body.length() > 500000) { generationResult(id, "invalid", ""); return; }
            final GeminiGateway config = session == null ? null : generationSessions.get(session);
            if (config == null) { generationResult(id, "no-key", ""); return; }
            pendingRequests.add(id);
            network.execute(() -> {
                HttpsURLConnection connection = null;
                try {
                    if (destroyed || cancelledRequests.contains(id) || !generationSessions.containsKey(session)) return;
                    connection = (HttpsURLConnection) new URL(config.endpoint(model)).openConnection();
                    requests.put(id, connection);
                    if (destroyed || cancelledRequests.contains(id) || !generationSessions.containsKey(session)) return;
                    connection.setInstanceFollowRedirects(false); connection.setConnectTimeout(20000); connection.setReadTimeout(120000);
                    connection.setRequestMethod("POST"); connection.setDoOutput(true); connection.setUseCaches(false);
                    connection.setRequestProperty("Content-Type", "application/json");
                    connection.setRequestProperty(config.google() ? "x-goog-api-key" : "Authorization", config.google() ? config.apiKey : "Bearer " + config.apiKey);
                    String payload = config.google() ? body : new JSONObject(body).put("model", config.model == null ? model : config.model).toString();
                    try (OutputStream out = connection.getOutputStream()) { out.write(payload.getBytes(StandardCharsets.UTF_8)); }
                    int status = connection.getResponseCode();
                    if (status != 200) { generationResult(id, "http-" + status, ""); return; }
                    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                    try (InputStream in = connection.getInputStream()) {
                        byte[] buffer = new byte[8192]; int count;
                        while ((count = in.read(buffer)) != -1) { if (bytes.size() + count > 2 * 1024 * 1024) throw new java.io.IOException(); bytes.write(buffer, 0, count); }
                    }
                    generationResult(id, "ok", bytes.toString("UTF-8"));
                } catch (Exception ignored) { generationResult(id, "network", ""); }
                finally { requests.remove(id); pendingRequests.remove(id); cancelledRequests.remove(id); if (connection != null) connection.disconnect(); }
            });
        }
        @JavascriptInterface public void exportBackup(String json) {
            exportDocument("Leaflight-Reader-backup.json", json);
        }
        @JavascriptInterface public void exportStory(String filename, String json) {
            String safeName = (filename != null && filename.matches("[a-zA-Z0-9._-]{3,120}\\.json")) ? filename : "story.leaflight-story.json";
            exportDocument(safeName, json);
        }
        private void exportDocument(String title, String json) {
            if (json == null || json.length() > 30 * 1024 * 1024) { report("failed"); return; }
            runOnUiThread(() -> {
                if (exportBytes != null || isFinishing()) { report("failed"); return; }
                exportBytes = json.getBytes(StandardCharsets.UTF_8);
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, title);
                try { startActivityForResult(intent, SAVE_FILE); }
                catch (Exception e) { exportBytes = null; report("failed"); }
            });
        }
        @JavascriptInterface public boolean copyAndOpenUrl(String text, String url) {
            runOnUiThread(() -> {
                try {
                    if (text != null && !text.isEmpty()) {
                        ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                        if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Leaflight Story Pool", text));
                    }
                    if (url != null && url.startsWith("https://github.com/")) {
                        Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        browser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(browser);
                    }
                } catch (Exception ignored) { }
            });
            return true;
        }
        @JavascriptInterface public void prepareSharePackage(String filename, String json, String url) {
            if (json == null || json.length() > 30 * 1024 * 1024 || filename == null || !filename.matches("[a-zA-Z0-9._-]{3,120}\\.zip") || url == null || !url.startsWith("https://github.com/jayson-sheyue/Leaflight/issues/new?")) { report("failed"); return; }
            writer.execute(() -> {
                try {
                    byte[] source = json.getBytes(StandardCharsets.UTF_8);
                    if (source.length > 30 * 1024 * 1024) throw new java.io.IOException();
                    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                    try (java.util.zip.ZipOutputStream zip = new java.util.zip.ZipOutputStream(buffer)) {
                        zip.putNextEntry(new java.util.zip.ZipEntry("story.leaflight-story.json")); zip.write(source); zip.closeEntry();
                    }
                    byte[] bytes = buffer.toByteArray();
                    if (bytes.length > 25 * 1024 * 1024) throw new java.io.IOException();
                    runOnUiThread(() -> {
                        if (exportBytes != null || isFinishing()) { report("failed"); return; }
                        exportBytes = bytes; exportShareUrl = url;
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT); intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("application/zip"); intent.putExtra(Intent.EXTRA_TITLE, filename);
                        try { startActivityForResult(intent, SAVE_FILE); } catch (Exception e) { exportBytes = null; exportShareUrl = null; report("failed"); }
                    });
                } catch (Exception e) { report("failed"); }
            });
        }
        @JavascriptInterface public void fetchPoolStory(String id, String poolId) {
            if (id == null || !id.matches("[a-zA-Z0-9-]{1,100}") || poolId == null || !poolId.matches("[a-z0-9][a-z0-9._-]{2,80}")) return;
            poolNetwork.execute(() -> {
                String text = readHttps("https://raw.githubusercontent.com/jayson-sheyue/Leaflight/main/community-pool/stories/" + poolId + ".json", 30 * 1024 * 1024);
                runOnUiThread(() -> { if (!destroyed && !isFinishing()) web.evaluateJavascript("window.readerPoolStoryResult && window.readerPoolStoryResult(" + JSONObject.quote(id) + "," + JSONObject.quote(text == null ? "failed" : "ok") + "," + JSONObject.quote(text == null ? "" : text) + ")", null); });
            });
        }
        @JavascriptInterface public void fetchPool(String repo) {
            final String safeRepo = (repo != null && repo.matches("[a-zA-Z0-9._-]+/[a-zA-Z0-9._-]+")) ? repo : "jayson-sheyue/Leaflight";
            poolNetwork.execute(() -> {
                if (destroyed) return;
                boolean online = false;
                JSONArray stories = new JSONArray();
                JSONArray issues = new JSONArray();
                try {
                    String indexText = readHttps("https://raw.githubusercontent.com/" + safeRepo + "/main/community-pool/index.json");
                    if (indexText != null) {
                        online = true;
                        JSONArray entries = indexText.trim().startsWith("[") ? new JSONArray(indexText) : new JSONObject(indexText).optJSONArray("stories");
                        if (entries != null) {
                            for (int i = 0; i < Math.min(entries.length(), 1000); i++) {
                                JSONObject entry = entries.optJSONObject(i);
                                if (entry != null) stories.put(entry);
                            }
                        }
                    }
                } catch (Exception ignored) { }
                if (!online) try {
                    String issuesText = readHttps("https://api.github.com/repos/" + safeRepo + "/issues?state=open&per_page=30");
                    if (issuesText != null) {
                        online = true;
                        JSONArray arr = new JSONArray(issuesText);
                        for (int i = 0; i < arr.length(); i++) {
                            JSONObject iss = arr.optJSONObject(i);
                            if (iss != null && !iss.has("pull_request")) issues.put(iss);
                        }
                    }
                } catch (Exception ignored) { }
                try {
                    JSONObject payload = new JSONObject().put("stories", stories).put("issues", issues);
                    poolResult(online ? "ok" : "offline", payload.toString());
                } catch (Exception ignored) { poolResult("offline", "{}"); }
            });
        }
        private String readHttps(String urlStr) { return readHttps(urlStr, 8 * 1024 * 1024); }
        private String readHttps(String urlStr, int limit) {
            HttpsURLConnection conn = null;
            try {
                conn = (HttpsURLConnection) new URL(urlStr).openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(15000);
                conn.setRequestMethod("GET");
                conn.setUseCaches(false);
                conn.setRequestProperty("Accept", "application/vnd.github+json, application/json");
                conn.setRequestProperty("User-Agent", "Leaflight-Reader-Android");
                if (conn.getResponseCode() != 200) return null;
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                try (InputStream in = conn.getInputStream()) {
                    byte[] buf = new byte[8192]; int count;
                    while ((count = in.read(buf)) != -1) {
                        if (bytes.size() + count > limit) return null;
                        bytes.write(buf, 0, count);
                    }
                }
                return bytes.toString("UTF-8");
            } catch (Exception e) { return null; }
            finally { if (conn != null) conn.disconnect(); }
        }
    }
    private void poolResult(String status, String payload) {
        runOnUiThread(() -> { if (!destroyed && !isFinishing()) web.evaluateJavascript("window.readerPoolResult && window.readerPoolResult(" + JSONObject.quote(status) + "," + JSONObject.quote(payload) + ")", null); });
    }
    private void generationResult(String id, String status, String response) {
        runOnUiThread(() -> { if (!destroyed && !isFinishing()) web.evaluateJavascript("window.readerGenerationResult && window.readerGenerationResult(" + JSONObject.quote(id) + "," + JSONObject.quote(status) + "," + JSONObject.quote(response) + ")", null); });
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == OPEN_FILE && fileCallback != null) {
            ValueCallback<Uri[]> callback = fileCallback;
            fileCallback = null;
            callback.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
        } else if (request == SAVE_FILE) {
            byte[] bytes = exportBytes; exportBytes = null;
            String shareUrl = exportShareUrl; exportShareUrl = null;
            if (result != RESULT_OK || data == null || data.getData() == null) { report("cancelled"); return; }
            Uri uri = data.getData();
            writer.execute(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null || bytes == null) throw new java.io.IOException();
                    out.write(bytes); out.flush(); report(shareUrl == null ? "saved" : "share-saved");
                    if (shareUrl != null) runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(shareUrl))); } catch (Exception ignored) { } });
                } catch (Exception e) {
                    // Do not leave a truncated document that looks like a usable backup.
                    try { android.provider.DocumentsContract.deleteDocument(getContentResolver(), uri); } catch (Exception ignored) { }
                    report("failed");
                }
            });
        }
    }
    @Override protected void onDestroy() {
        destroyed = true;
        closePDF();
        poolNetwork.shutdownNow();
        generationSessions.clear();
        for (HttpsURLConnection connection : requests.values()) connection.disconnect();
        network.shutdownNow();
        if (fileCallback != null) { fileCallback.onReceiveValue(null); fileCallback = null; }
        web.removeJavascriptInterface("ReaderNative"); web.destroy(); writer.shutdown();
        super.onDestroy();
    }
}
