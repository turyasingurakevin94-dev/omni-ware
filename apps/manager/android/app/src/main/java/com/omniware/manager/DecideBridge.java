package com.omniware.manager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

/*
 * The page and the phone, for answers made from a push (handover §6 N-4, N-5).
 *
 *   setSession  the page's sign-in, for the phone to send answers with (on sign-in and each renewal)
 *   clear       signed out: the phone forgets the sign-in and every answer
 *   pending     what the page shows on open: the answers made in the last 10 s, the ones the
 *               books said no to and the page has not shown yet, and the sign-in when the phone
 *               renewed it itself (the page takes it over)
 *   undo        the page's Undo on an answer still waiting its 10 s
 */
@CapacitorPlugin(name = "DecideBridge")
public class DecideBridge extends Plugin {
    private static final long RECENT_MS = 10000;

    @PluginMethod
    public void setSession(PluginCall call) {
        String url = call.getString("url"), anon = call.getString("anon");
        String access = call.getString("access"), refresh = call.getString("refresh");
        Long at = call.getLong("expiresAt");
        if (url == null || anon == null || access == null || refresh == null) { call.reject("url, anon, access and refresh are needed"); return; }
        DecideStore.setSession(getContext(), url, anon, access, refresh, at == null ? 0 : at);
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        DecideStore.clear(getContext());
        call.resolve();
    }

    @PluginMethod
    public void pending(PluginCall call) {
        long since = System.currentTimeMillis() - RECENT_MS;
        JSONArray all = DecideStore.answers(getContext());
        JSArray out = new JSArray();
        for (int i = 0; i < all.length(); i++) {
            JSONObject a = all.optJSONObject(i);
            if (a == null) continue;
            boolean recent = a.optLong("at") > since && !DecideStore.UNDONE.equals(a.optString("state"));
            boolean unseenNo = DecideStore.REFUSED.equals(a.optString("state")) && !a.optBoolean("seen");
            if (!recent && !unseenNo) continue;
            out.put(a);
            if (unseenNo) DecideStore.seen(getContext(), a.optString("key"));
        }
        JSObject r = new JSObject();
        r.put("now", System.currentTimeMillis());
        r.put("answers", out);
        String s = DecideStore.takeRotated(getContext());
        if (s != null) r.put("session", s);
        call.resolve(r);
    }

    @PluginMethod
    public void undo(PluginCall call) {
        JSObject r = new JSObject();
        r.put("undone", DecideActionReceiver.undo(getContext(), call.getString("key")));
        call.resolve(r);
    }
}
