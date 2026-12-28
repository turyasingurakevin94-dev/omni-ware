package com.omniware.manager;

import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/*
 * Every push to this phone (handover §6 N-2). It is the push plugin's own service with one
 * thing more, so the plugin still keeps the token and still tells the page.
 *
 * A push that carries an answer comes as data only (push-send, app_build 3 and up): nothing is
 * drawn for it by the system, so this draws it, with its answer button (DecideNotify.ask).
 * Every other push carries its own notification and the system draws it, as before.
 */
public class DecideMessagingService extends MessagingService {
    @Override
    public void onMessageReceived(@NonNull RemoteMessage msg) {
        super.onMessageReceived(msg);
        Map<String, String> data = msg.getData();
        if (msg.getNotification() == null && data.get("title") != null && data.get("outboxId") != null) {
            DecideNotify.ask(getApplicationContext(), data);
        }
    }
}
