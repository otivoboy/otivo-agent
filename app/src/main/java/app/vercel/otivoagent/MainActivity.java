package app.vercel.otivoagent;

import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
  private static final String APP_HOST = "appassets.androidplatform.net";
  private static final String APP_ORIGIN = "https://" + APP_HOST;
  private WebView webView;

  private static final Map<String, String> MIME_TYPES = new HashMap<>();
  static {
    MIME_TYPES.put("html", "text/html");
    MIME_TYPES.put("htm", "text/html");
    MIME_TYPES.put("css", "text/css");
    MIME_TYPES.put("js", "application/javascript");
    MIME_TYPES.put("mjs", "application/javascript");
    MIME_TYPES.put("json", "application/json");
    MIME_TYPES.put("webmanifest", "application/manifest+json");
    MIME_TYPES.put("svg", "image/svg+xml");
    MIME_TYPES.put("png", "image/png");
    MIME_TYPES.put("jpg", "image/jpeg");
    MIME_TYPES.put("jpeg", "image/jpeg");
    MIME_TYPES.put("webp", "image/webp");
    MIME_TYPES.put("gif", "image/gif");
    MIME_TYPES.put("ico", "image/x-icon");
    MIME_TYPES.put("woff", "font/woff");
    MIME_TYPES.put("woff2", "font/woff2");
    MIME_TYPES.put("ttf", "font/ttf");
    MIME_TYPES.put("otf", "font/otf");
    MIME_TYPES.put("wasm", "application/wasm");
    MIME_TYPES.put("xml", "application/xml");
    MIME_TYPES.put("txt", "text/plain");
    MIME_TYPES.put("mp3", "audio/mpeg");
    MIME_TYPES.put("wav", "audio/wav");
    MIME_TYPES.put("ogg", "audio/ogg");
    MIME_TYPES.put("mp4", "video/mp4");
    MIME_TYPES.put("webm", "video/webm");
    MIME_TYPES.put("pdf", "application/pdf");
  }

  private String guessMimeType(String path) {
    int dot = path.lastIndexOf('.');
    if (dot >= 0 && dot < path.length() - 1) {
      String ext = path.substring(dot + 1).toLowerCase();
      String mime = MIME_TYPES.get(ext);
      if (mime != null) return mime;
    }
    return "application/octet-stream";
  }

  private String sanitizeAssetPath(String rawPath) {
    if (rawPath == null || rawPath.isEmpty() || rawPath.equals("/")) {
      return "index.html";
    }
    String clean = rawPath.replace('\\', '/');
    while (clean.startsWith("/")) {
      clean = clean.substring(1);
    }
    if (clean.isEmpty() || clean.contains("\0")) {
      return "index.html";
    }
    String[] parts = clean.split("/");
    StringBuilder out = new StringBuilder();
    for (String part : parts) {
      if (part.isEmpty() || part.equals(".")) continue;
      if (part.equals("..")) return null;
      if (out.length() > 0) out.append('/');
      out.append(part);
    }
    return out.length() == 0 ? "index.html" : out.toString();
  }

  private WebResourceResponse serveLocalAsset(String rawPath) {
    String assetPath = sanitizeAssetPath(rawPath);
    if (assetPath == null) return null;
    AssetManager assets = getAssets();
    try {
      InputStream stream = assets.open("www/" + assetPath);
      return new WebResourceResponse(guessMimeType(assetPath), "UTF-8", stream);
    } catch (IOException notFound) {
      // SPA fallback: route extension-less paths (e.g. /about, /dashboard) to index.html
      String lastSegment = assetPath.substring(assetPath.lastIndexOf('/') + 1);
      if (!lastSegment.contains(".")) {
        try {
          InputStream indexStream = assets.open("www/index.html");
          return new WebResourceResponse("text/html", "UTF-8", indexStream);
        } catch (IOException ignored) {
          return null;
        }
      }
      return null;
    }
  }

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    webView = new WebView(this);
    setContentView(webView);

    WebSettings settings = webView.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setDatabaseEnabled(true);
    settings.setAllowFileAccess(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);

    webView.setWebChromeClient(new WebChromeClient());
    webView.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (APP_HOST.equalsIgnoreCase(uri.getHost())) {
          WebResourceResponse response = serveLocalAsset(uri.getPath());
          if (response != null) return response;
        }
        return super.shouldInterceptRequest(view, request);
      }

      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        String url = request.getUrl().toString();
        if (url.startsWith("tel:") || url.startsWith("mailto:") || url.startsWith("sms:")) {
          startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
          return true;
        }
        return false;
      }
    });

    webView.loadUrl(APP_ORIGIN + "/index.html");
  }

  @Override
  public boolean onKeyDown(int keyCode, KeyEvent event) {
    if (keyCode == KeyEvent.KEYCODE_BACK && webView != null && webView.canGoBack()) {
      webView.goBack();
      return true;
    }
    return super.onKeyDown(keyCode, event);
  }
}
