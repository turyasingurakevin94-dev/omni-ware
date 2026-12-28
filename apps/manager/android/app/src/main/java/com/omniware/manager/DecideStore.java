package com.omniware.manager;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/*
 * What the phone keeps for answering from a push (handover §6 N-4), locked on the phone
 * (EncryptedSharedPreferences):
 *
 *   the sign-in    url, anon key, access token, refresh token, when the access token ends.
 *                  The page gives it on sign-in and each time it renews it; cleared on sign-out.
 *   rotated        the whole new sign-in when the phone renewed it itself, so the page takes it
 *                  over the next time it opens (DecideBridge.pending), and never uses the old one.
 *   answers        each answer made from a push: key, outboxId, action, label, the push's data,
 *                  when, and how it went (held · sending · sent · refused · undone).
 */
final class DecideStore {
    static final String HELD = "held";
    static final String SENDING = "sending";
    static final String SENT = "sent";
    static final String REFUSED = "refused";
    static final String UNDONE = "undone";

    private static final String FILE = "ow_decide";
    private static final long KEEP_MS = 24L * 60 * 60 * 1000;
    private static SharedPreferences prefs;

    private DecideStore() {}

    static synchronized SharedPreferences prefs(Context ctx) {
        if (prefs != null) return prefs;
        Context app = ctx.getApplicationContext();
        try {
            MasterKey key = new MasterKey.Builder(app).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build();
            prefs = EncryptedSharedPreferences.create(app, FILE, key,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
        } catch (Exception e) {
            // A phone whose key store is broken keeps no sign-in at all: an answer then asks to open the app.
            prefs = app.getSharedPreferences(FILE + "_none", Context.MODE_PRIVATE);
            prefs.edit().clear().apply();
        }
        return prefs;
    }

    /* ---------- the sign-in ---------- */

    static void setSession(Context ctx, String url, String anon, String access, String refresh, long expiresAt) {
        prefs(ctx).edit()
            .putString("url", url).putString("anon", anon)
            .putString("access", access).putString("refresh", refresh).putLong("expiresAt", expiresAt)
            .remove("rotated").apply();
    }

    /** The phone renewed the sign-in itself: keep the new one, and the whole of it for the page. */
    static void rotated(Context ctx, JSONObject session) {
        long at = session.optLong("expires_at", 0);
        if (at <= 0) {
            at = System.currentTimeMillis() / 1000 + session.optLong("expires_in", 3600);
            try { session.put("expires_at", at); } catch (JSONException ignored) { }
        }
        prefs(ctx).edit()
            .putString("access", session.optString("access_token"))
            .putString("refresh", session.optString("refresh_token"))
            .putLong("expiresAt", at)
            .putString("rotated", session.toString()).apply();
    }

    /** The new sign-in for the page, once. */
    static String takeRotated(Context ctx) {
        String s = prefs(ctx).getString("rotated", null);
        if (s != null) prefs(ctx).edit().remove("rotated").apply();
        return s;
    }

    static void clear(Context ctx) {
        prefs(ctx).edit().clear().apply();
    }

    static String get(Context ctx, String k) { return prefs(ctx).getString(k, null); }

    static long expiresAt(Context ctx) { return prefs(ctx).getLong("expiresAt", 0); }

    /* ---------- the answers ---------- */

    static synchronized JSONArray answers(Context ctx) {
        try {
            return new JSONArray(prefs(ctx).getString("answers", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static void save(Context ctx, JSONArray all) {
        JSONArray keep = new JSONArray();
        long since = System.currentTimeMillis() - KEEP_MS;
        for (int i = Math.max(0, all.length() - 20); i < all.length(); i++) {
            JSONObject a = all.optJSONObject(i);
            if (a != null && a.optLong("at") > since) keep.put(a);
        }
        prefs(ctx).edit().putString("answers", keep.toString()).apply();
    }

    static synchronized void add(Context ctx, JSONObject a) {
        JSONArray all = answers(ctx);
        all.put(a);
        save(ctx, all);
    }

    static synchronized JSONObject find(Context ctx, String key) {
        JSONArray all = answers(ctx);
        for (int i = 0; i < all.length(); i++) {
            JSONObject a = all.optJSONObject(i);
            if (a != null && key.equals(a.optString("key"))) return a;
        }
        return null;
    }

    /** Sets how an answer went (and the server's words, when it said no). */
    static synchronized void mark(Context ctx, String key, String state, String words) {
        JSONArray all = answers(ctx);
        for (int i = 0; i < all.length(); i++) {
            JSONObject a = all.optJSONObject(i);
            if (a == null || !key.equals(a.optString("key"))) continue;
            try {
                a.put("state", state);
                if (words != null) a.put("words", words);
                a.put("changedAt", System.currentTimeMillis());
            } catch (JSONException ignored) { }
        }
        save(ctx, all);
    }

    /** The page has shown this refusal: it is not shown again. */
    static synchronized void seen(Context ctx, String key) {
        JSONArray all = answers(ctx);
        for (int i = 0; i < all.length(); i++) {
            JSONObject a = all.optJSONObject(i);
            if (a == null || !key.equals(a.optString("key"))) continue;
            try { a.put("seen", true); } catch (JSONException ignored) { }
        }
        save(ctx, all);
    }

    /** Moves an answer from held to sending, only if it is still held (an Undo may have won). */
    static synchronized boolean startSending(Context ctx, String key) {
        JSONObject a = find(ctx, key);
        if (a == null || !HELD.equals(a.optString("state"))) return false;
        mark(ctx, key, SENDING, null);
        return true;
    }

    /** Moves an answer from held to undone, only if it has not started to go. */
    static synchronized boolean undo(Context ctx, String key) {
        JSONObject a = find(ctx, key);
        if (a == null || !HELD.equals(a.optString("state"))) return false;
        mark(ctx, key, UNDONE, null);
        return true;
    }
}
