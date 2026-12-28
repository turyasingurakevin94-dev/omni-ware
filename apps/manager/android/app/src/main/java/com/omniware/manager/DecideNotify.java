package com.omniware.manager;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/*
 * The Manager's decision notifications (handover §6 N-2, N-3): drawn by the app, not by the
 * system, so each can carry its one safe answer as a button.
 *
 *   ask      the title (who asks, what), the evidence (2-3 lines), one button per answer;
 *            a tap opens the app on the decision (pushOpen reads the same data)
 *   held     "{answer} · Undo" for 10 s, then it goes
 *   sent     "{answer} · done", gone by itself after a while
 *   refused  the server's words ("Someone else just did this"); a tap opens the app
 */
final class DecideNotify {
    static final String CHANNEL = "decisions";
    private static final String TAG = "decide";

    private DecideNotify() {}

    /** One notification per push: its outbox id. */
    static int idOf(String outboxId) {
        try { return (int) (Long.parseLong(outboxId) % Integer.MAX_VALUE); } catch (Exception e) { return outboxId.hashCode(); }
    }

    private static void channel(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Decisions", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("What waits for your answer");
        nm.createNotificationChannel(ch);
    }

    /** A tap opens the app with the push's data, the way the push plugin passes a system push on. */
    private static PendingIntent open(Context ctx, int id, Map<String, String> data) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        for (Map.Entry<String, String> e : data.entrySet()) i.putExtra(e.getKey(), e.getValue());
        // The plugin hands an intent to pushNotificationActionPerformed only when it has this key.
        i.putExtra("google.message_id", "decide-" + id);
        return PendingIntent.getActivity(ctx, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static NotificationCompat.Builder base(Context ctx, int id, Map<String, String> data, String title, String body) {
        channel(ctx);
        return new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_ow)
            .setColor(ContextCompat.getColor(ctx, R.color.ow_notify))
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setContentIntent(open(ctx, id, data))
            .setAutoCancel(true);
    }

    private static void post(Context ctx, int id, NotificationCompat.Builder b) {
        try {
            NotificationManagerCompat.from(ctx).notify(TAG, id, b.build());
        } catch (SecurityException e) {
            // Notifications are off for this app: nothing to draw.
        }
    }

    static void cancel(Context ctx, String outboxId) {
        NotificationManagerCompat.from(ctx).cancel(TAG, idOf(outboxId));
    }

    /** The ask itself, with its answer buttons (data.actions, a JSON list of {id, label}). */
    static void ask(Context ctx, Map<String, String> data) {
        String outboxId = data.get("outboxId");
        if (outboxId == null) return;
        int id = idOf(outboxId);
        NotificationCompat.Builder b = base(ctx, id, data, data.get("title"), data.get("body"));
        try {
            JSONArray acts = new JSONArray(data.get("actions") == null ? "[]" : data.get("actions"));
            for (int k = 0; k < acts.length(); k++) {
                JSONObject a = acts.getJSONObject(k);
                Intent i = DecideActionReceiver.answerIntent(ctx, data, a.getString("id"), a.getString("label"));
                PendingIntent pi = PendingIntent.getBroadcast(ctx, id * 8 + k, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                b.addAction(0, a.getString("label"), pi);
            }
        } catch (Exception e) {
            // Bad actions: the ask still shows, and a tap opens it in the app.
        }
        post(ctx, id, b);
    }

    /** "{label} · Undo": the answer waits its 10 s. */
    static void held(Context ctx, Map<String, String> data, String key, String label, boolean signal) {
        int id = idOf(data.get("outboxId"));
        String body = signal ? "Sends in 10 seconds." : "Sends in 10 seconds, or when there is signal.";
        NotificationCompat.Builder b = base(ctx, id, data, label, body)
            .setOnlyAlertOnce(true).setSilent(true).setAutoCancel(false)
            .setTimeoutAfter(60L * 60 * 1000);
        Intent undo = DecideActionReceiver.undoIntent(ctx, key);
        b.addAction(0, "Undo", PendingIntent.getBroadcast(ctx, id * 8 + 7, undo, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        post(ctx, id, b);
    }

    /** It went: "{label} · done", gone by itself. */
    static void sent(Context ctx, Map<String, String> data, String label) {
        int id = idOf(data.get("outboxId"));
        post(ctx, id, base(ctx, id, data, label + " · done", data.get("title"))
            .setSilent(true).setTimeoutAfter(8000));
    }

    /** The server said no: its words, and a tap to open the app. */
    static void refused(Context ctx, Map<String, String> data, String label, String words) {
        int id = idOf(data.get("outboxId"));
        post(ctx, id, base(ctx, id, data, words, label + " was not sent · open the app"));
    }
}
