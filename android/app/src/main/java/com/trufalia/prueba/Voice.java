package com.trufalia.prueba;

import android.content.Context;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Presta al juego la voz del móvil: el WebView de Android no trae speechSynthesis. */
class Voice {

    private final TextToSpeech tts;
    private final Map<String, Boolean> known = new ConcurrentHashMap<>();
    private volatile boolean ready = false;

    Voice(Context context, Runnable silent) {
        tts = new TextToSpeech(context, (status) -> ready = status == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String id) {}

            @Override
            public void onDone(String id) {
                silent.run();
            }

            @Override
            public void onError(String id) {
                silent.run();
            }
        });
    }

    /** Devuelve false si no puede con ese idioma: entonces el marrano gruñe. */
    @JavascriptInterface
    public boolean habla(String text, String lang, float volume, float rate, float pitch) {
        if (!ready) return false;
        Locale locale = Locale.forLanguageTag(lang);
        boolean ok = known.computeIfAbsent(lang, (l) -> tts.isLanguageAvailable(locale) >= TextToSpeech.LANG_AVAILABLE);
        if (!ok) return false;
        tts.setLanguage(locale);
        tts.setSpeechRate(rate);
        tts.setPitch(pitch);
        Bundle params = new Bundle();
        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume);
        return tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "marrano") == TextToSpeech.SUCCESS;
    }

    @JavascriptInterface
    public void calla() {
        if (ready) tts.stop();
    }

    void close() {
        ready = false;
        tts.shutdown();
    }
}
