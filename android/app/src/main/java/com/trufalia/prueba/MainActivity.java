package com.trufalia.prueba;

import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private Voice voice;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Los turnos del rival se miran sin tocar la pantalla: que no se apague.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        fullScreen();
        if (getBridge() == null) return;
        WebView web = getBridge().getWebView();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                web.evaluateJavascript("!!(window.marranosAtras && window.marranosAtras())", (handled) -> {
                    if (!"true".equals(handled)) moveTaskToBack(true);
                });
            }
        });
    }

    /** Aquí el WebView ya existe y aún no ha cargado nada: la voz tiene que estar antes que el juego. */
    @Override
    protected void load() {
        WebView web = findViewById(com.getcapacitor.android.R.id.webview);
        voice = new Voice(getApplicationContext(), () -> web.post(() -> web.evaluateJavascript("window.marranosCallado && window.marranosCallado()", null)));
        web.addJavascriptInterface(voice, "MarranosVoz");
        super.load();
    }

    @Override
    public void onDestroy() {
        if (voice != null) voice.close();
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullScreen();
    }

    private void fullScreen() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }
}
