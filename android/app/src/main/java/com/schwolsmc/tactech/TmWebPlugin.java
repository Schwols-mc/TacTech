package com.schwolsmc.tactech;

import android.annotation.SuppressLint;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

// Transfermarkt sayfalarını görünmez, gerçek bir tarayıcıda (WebView) açar.
// Site doğrudan isteklere bot kontrol sayfası gönderdiği için sayfa tarayıcıda yüklenir,
// doğrulama kendiliğinden geçer ve hazır sayfanın HTML'i uygulamaya döndürülür.
@CapacitorPlugin(name = "TmWeb")
public class TmWebPlugin extends Plugin {
    private WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private PluginCall cur;
    private String curUrl;
    private long started;
    private String pendingForm; // TFF kulüp sayfası: yüklenince form gönderilir (JSON)
    private int seq = 0;
    private static final long TIMEOUT_MS = 25000, POLL_MS = 700;
    // Sayfa hazır mı: Transfermarkt içeriği (oyuncu/kulüp bağlantısı, tablo, profil başlığı) ya da arama sonucu yoksa bile arama kutusu
    // Sayfa hazır mı: istenen adres yüklendi ve Transfermarkt / TFF içeriği göründü (önceki sayfa yanlışlıkla okunmasın)
    private static String readyJs(String target) {
        return "(function(){try{if(document.readyState!=='complete')return '';" +
            "if(window.__ttOld)return '';" +
            "var ok=document.querySelector('a[href*=\"/profil/spieler/\"],a[href*=\"/startseite/verein/\"],table.items,.data-header,.info-table,.vereinsfarbe,form[action*=\"schnellsuche\"],.fiksturListesiTable,span[id$=\"lblTarih\"],a[href*=\"kulupI\"],a[href*=\"kulupi\"]');" +
            "return ok?document.documentElement.outerHTML:'';}catch(e){return '';}})()";
    }

    // Alanları doldurup düğmeye basar (ASP.NET sayfaları sonucu form gönderimiyle getirir)
    private static String submitJs(String formJson) {
        return "(function(f){try{var F=document.forms[0];if(!F)return 0;var c=null;for(var k in f){if(k==='__click'){c=f[k];continue;}var e=F.elements[k];if(e&&!e.tagName&&e.length)e=e[0];if(!e||e.type==='submit'){e=document.createElement('input');e.type='hidden';e.name=k;F.appendChild(e);}e.value=String(f[k]);}window.__ttOld=1;var b=c&&F.elements[c];if(b&&!b.tagName&&b.length)b=b[0];if(b&&b.click)b.click();else F.submit();return 1;}catch(x){return 0;}})(" + formJson + ")";
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void ensureWeb() {
        if (web != null) return;
        web = new WebView(getActivity());
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadsImagesAutomatically(false);
        s.setBlockNetworkImage(true);
        // Uygulama içi tarayıcı işaretini kaldır: sıradan Chrome gibi görünsün
        String ua = s.getUserAgentString().replace("; wv)", ")").replaceAll("Version/\\d+\\.\\d+ ", "");
        s.setUserAgentString(ua);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setWebViewClient(new WebViewClient());
        // Ekranda görünmez (1×1 px, saydam) ama gerçek bir tarayıcı gibi çalışır
        web.setAlpha(0f);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(1, 1);
        ((ViewGroup) getActivity().getWindow().getDecorView()).addView(web, lp);
    }

    @PluginMethod
    public void fetch(PluginCall call) {
        final String url = call.getString("url");
        String form0 = call.getString("form");
        if (form0 != null) { try { form0 = new org.json.JSONObject(form0).toString(); } catch (Exception e) { call.reject("Geçersiz form"); return; } }
        final String form = form0;
        if (form != null && (url == null || !url.startsWith("https://www.tff.org/") || form.length() > 8000 || !form.trim().startsWith("{"))) { call.reject("Geçersiz form"); return; }
        if (url == null || !(url.startsWith("https://www.transfermarkt.com.tr/") || url.startsWith("https://www.tff.org/"))) { call.reject("İzin verilmeyen adres"); return; }
        ui.post(() -> {
            try {
                ensureWeb();
                if (cur != null) { JSObject r = new JSObject(); r.put("ok", false); r.put("error", "iptal"); cur.resolve(r); }
                cur = call; curUrl = url; pendingForm = form; started = System.currentTimeMillis(); final int my = ++seq;
                // Eski sayfayı işaretle: yeni sayfa yüklenene kadar eski içerik okunmaz
                final boolean[] loaded = {false};
                Runnable go = () -> { if (my == seq && !loaded[0]) { loaded[0] = true; web.loadUrl(url); } };
                web.evaluateJavascript("window.__ttOld=1", v0 -> go.run());
                ui.postDelayed(go, 1000); // işaretleme yanıt vermezse yine de yükle
                ui.postDelayed(() -> poll(my), POLL_MS);
            } catch (Exception e) { finish(false, "", String.valueOf(e.getMessage())); }
        });
    }

    private void poll(final int my) {
        if (my != seq || cur == null) return;
        web.evaluateJavascript(readyJs(curUrl), v -> {
            if (my != seq || cur == null) return;
            String html = decode(v);
            if (html.length() > 0) {
                if (pendingForm == null) { finish(true, html, null); return; }
                String f = pendingForm; pendingForm = null; started = System.currentTimeMillis();
                web.evaluateJavascript(submitJs(f), v2 -> { if (my != seq || cur == null) return; if ("0".equals(v2)) finish(false, "", "Sayfadaki form gönderilemedi"); });
                ui.postDelayed(() -> poll(my), POLL_MS);
                return;
            }
            if (System.currentTimeMillis() - started > TIMEOUT_MS) {
                // Süre doldu: elde ne varsa gönder (uygulama içeriğe bakıp karar verir)
                web.evaluateJavascript("document.documentElement?document.documentElement.outerHTML:''", v2 -> finish(true, decode(v2), null));
                return;
            }
            ui.postDelayed(() -> poll(my), POLL_MS);
        });
    }

    private String decode(String v) {
        if (v == null || v.equals("null")) return "";
        try { return new JSONArray("[" + v + "]").getString(0); } catch (Exception e) { return ""; }
    }

    private void finish(boolean ok, String html, String err) {
        PluginCall c = cur; if (c == null) return; cur = null; seq++;
        JSObject r = new JSObject();
        r.put("ok", ok && html.length() > 0);
        r.put("status", 200);
        r.put("text", html);
        if (!ok || html.length() == 0) r.put("error", err != null ? err : "Sayfa yüklenemedi");
        c.resolve(r);
    }
}
