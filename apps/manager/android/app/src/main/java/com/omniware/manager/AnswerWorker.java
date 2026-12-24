package com.omniware.manager;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.json.JSONObject;

/*
 * Sends one answer made from a push (handover §6 N-3): answer_from_push(p_outbox_id, p_action, p_key)
 * over HTTPS, as the signed-in Manager (the sign-in the page gave, DecideStore).
 *
 *   it went        "{answer} · done"
 *   the books say no   the server's words ("Someone else just did this"); a tap opens the app
 *   no signal      the job waits for signal (WorkManager); the network failing midway tries again
 *   signed out     "Open the app to answer": nothing is sent
 *
 * The access token is used while it is good. Once it has run out the phone renews it with the
 * refresh token and keeps the new pair; the page takes that pair over when it next opens
 * (DecideBridge.pending), so the page and the phone never both renew from the same old token.
 */
public class AnswerWorker extends Worker {
    private static final int TRIES = 8;

    public AnswerWorker(@NonNull Context ctx, @NonNull WorkerParameters p) { super(ctx, p); }

    static final class Reply {
        final int status;
        final String body;
        Reply(int status, String body) { this.status = status; this.body = body; }
    }

    static Reply post(String url, String anon, String bearer, String json) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("apikey", anon);
            if (bearer != null) c.setRequestProperty("Authorization", "Bearer " + bearer);
            try (OutputStream o = c.getOutputStream()) { o.write(json.getBytes(StandardCharsets.UTF_8)); }
            int st = c.getResponseCode();
            InputStream in = st < 400 ? c.getInputStream() : c.getErrorStream();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            if (in != null) {
                try (InputStream s = in) { byte[] buf = new byte[4096]; int n; while ((n = s.read(buf)) > 0) b.write(buf, 0, n); }
            }
            return new Reply(st, b.toString("UTF-8"));
        } finally {
            c.disconnect();
        }
    }

    /** A good access token: the stored one while it lasts, else a renewed one. Null when signed out. */
    private String token(Context ctx, boolean renew) throws IOException {
        String access = DecideStore.get(ctx, "access");
        String refresh = DecideStore.get(ctx, "refresh");
        if (access == null || refresh == null) return null;
        if (!renew && DecideStore.expiresAt(ctx) - 60 > System.currentTimeMillis() / 1000) return access;
        Reply r = post(DecideStore.get(ctx, "url") + "/auth/v1/token?grant_type=refresh_token", DecideStore.get(ctx, "anon"), null,
            "{\"refresh_token\":" + JSONObject.quote(refresh) + "}");
        if (r.status >= 500) throw new IOException("auth " + r.status);
        if (r.status >= 400) return null;
        try {
            JSONObject s = new JSONObject(r.body);
            DecideStore.rotated(ctx, s);
            return s.getString("access_token");
        } catch (Exception e) {
            throw new IOException("auth reply");
        }
    }

    /** The server's own words, when the reply is the books saying no; null when it is the network. */
    static String refusal(Reply r) {
        try {
            JSONObject e = new JSONObject(r.body);
            String code = e.optString("code", "");
            String msg = e.optString("message", "");
            if (msg.isEmpty() || code.startsWith("08") || code.startsWith("53") || code.startsWith("57") || code.startsWith("PGRST0")) return null;
            return msg;
        } catch (Exception x) {
            return null;
        }
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        String key = getInputData().getString("key");
        JSONObject a = key == null ? null : DecideStore.find(ctx, key);
        if (a == null) return Result.success();
        String st = a.optString("state");
        if (DecideStore.UNDONE.equals(st) || DecideStore.SENT.equals(st) || DecideStore.REFUSED.equals(st)) return Result.success();
        if (DecideStore.HELD.equals(st) && !DecideStore.startSending(ctx, key)) return Result.success();
        Map<String, String> data = DecideActionReceiver.mapOf(a.optJSONObject("data"));
        String label = a.optString("label");
        try {
            String body = new JSONObject()
                .put("p_outbox_id", Long.parseLong(a.optString("outboxId")))
                .put("p_action", a.optString("action"))
                .put("p_key", key).toString();
            String url = DecideStore.get(ctx, "url") + "/rest/v1/rpc/answer_from_push";
            String bearer = token(ctx, false);
            if (bearer == null) return refuse(ctx, key, data, label, "Open the app to answer");
            Reply r = post(url, DecideStore.get(ctx, "anon"), bearer, body);
            if (r.status == 401) {
                bearer = token(ctx, true);
                if (bearer == null) return refuse(ctx, key, data, label, "Open the app to answer");
                r = post(url, DecideStore.get(ctx, "anon"), bearer, body);
            }
            if (r.status < 300) {
                DecideStore.mark(ctx, key, DecideStore.SENT, null);
                DecideNotify.sent(ctx, data, label);
                return Result.success();
            }
            String words = refusal(r);
            if (words != null) return refuse(ctx, key, data, label, words);
            return again(ctx, key, data, label);
        } catch (IOException e) {
            return again(ctx, key, data, label);
        } catch (Exception e) {
            return refuse(ctx, key, data, label, "Not sent · open the app");
        }
    }

    private Result refuse(Context ctx, String key, Map<String, String> data, String label, String words) {
        DecideStore.mark(ctx, key, DecideStore.REFUSED, words);
        DecideNotify.refused(ctx, data, label, words);
        return Result.success();
    }

    /** The network failed midway: try again later, a few times, then let the app send it. */
    private Result again(Context ctx, String key, Map<String, String> data, String label) {
        if (getRunAttemptCount() + 1 >= TRIES) return refuse(ctx, key, data, label, "Not sent · open the app");
        return Result.retry();
    }
}
