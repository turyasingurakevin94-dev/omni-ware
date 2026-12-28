package com.omniware.manager;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

/*
 * A tap on a push's answer button (handover §6 N-3).
 *
 *   ANSWER  the notification becomes "{answer} · Undo"; the answer is kept on the phone and a
 *           job is set to send it in 10 s, once there is signal (AnswerWorker).
 *   UNDO    within those 10 s (or while there is no signal): the job is dropped and the ask
 *           comes back as it was. Nothing was sent.
 *
 * Each answer has its own key, so the same answer sent twice is still one answer
 * (answer_from_push gives the first result back).
 */
public class DecideActionReceiver extends BroadcastReceiver {
    static final String ANSWER = "com.omniware.manager.DECIDE_ANSWER";
    static final String UNDO = "com.omniware.manager.DECIDE_UNDO";
    static final long HOLD_SECONDS = 10;

    static Intent answerIntent(Context ctx, Map<String, String> data, String action, String label) {
        return new Intent(ctx, DecideActionReceiver.class).setAction(ANSWER)
            .putExtra("data", new JSONObject(data).toString())
            .putExtra("action", action).putExtra("label", label);
    }

    static Intent undoIntent(Context ctx, String key) {
        return new Intent(ctx, DecideActionReceiver.class).setAction(UNDO).putExtra("key", key);
    }

    static String work(String key) { return "decide-" + key; }

    static Map<String, String> mapOf(JSONObject o) {
        Map<String, String> m = new HashMap<>();
        if (o == null) return m;
        Iterator<String> it = o.keys();
        while (it.hasNext()) { String k = it.next(); m.put(k, o.optString(k)); }
        return m;
    }

    private static boolean hasSignal(Context ctx) {
        ConnectivityManager cm = ctx.getSystemService(ConnectivityManager.class);
        if (cm == null) return true;
        NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
        return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ANSWER.equals(intent.getAction())) answer(ctx, intent);
        else if (UNDO.equals(intent.getAction())) undo(ctx, intent.getStringExtra("key"));
    }

    private void answer(Context ctx, Intent intent) {
        try {
            JSONObject data = new JSONObject(intent.getStringExtra("data"));
            String action = intent.getStringExtra("action");
            String label = intent.getStringExtra("label");
            String key = UUID.randomUUID().toString();
            JSONObject a = new JSONObject()
                .put("key", key).put("outboxId", data.optString("outboxId")).put("action", action).put("label", label)
                .put("kind", data.optString("kind")).put("data", data)
                .put("at", System.currentTimeMillis()).put("state", DecideStore.HELD);
            DecideStore.add(ctx, a);
            DecideNotify.held(ctx, mapOf(data), key, label, hasSignal(ctx));
            OneTimeWorkRequest job = new OneTimeWorkRequest.Builder(AnswerWorker.class)
                .setInitialDelay(HOLD_SECONDS, TimeUnit.SECONDS)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setInputData(new Data.Builder().putString("key", key).build())
                .build();
            WorkManager.getInstance(ctx).enqueueUniqueWork(work(key), ExistingWorkPolicy.KEEP, job);
        } catch (Exception e) {
            // Nothing kept, nothing sent: the ask stays for the app.
        }
    }

    /** Undo from the notification or from the app (DecideBridge.undo). True when nothing was sent. */
    static boolean undo(Context ctx, String key) {
        if (key == null || !DecideStore.undo(ctx, key)) return false;
        WorkManager.getInstance(ctx).cancelUniqueWork(work(key));
        JSONObject a = DecideStore.find(ctx, key);
        if (a != null) DecideNotify.ask(ctx, mapOf(a.optJSONObject("data")));
        return true;
    }
}
