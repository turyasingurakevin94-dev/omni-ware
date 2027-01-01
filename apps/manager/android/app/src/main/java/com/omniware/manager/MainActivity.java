package com.omniware.manager;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own plugin (answers made from a push), registered before the page starts.
        registerPlugin(DecideBridge.class);
        super.onCreate(savedInstanceState);
    }

    // Android's web view would otherwise stretch every letter and figure by the phone's font size;
    // the page keeps the sizes its design sets (Kevin, 1 Jan 2027). The same rule as Store and Accounts.
    private void keepTextSize() {
        WebView web = bridge != null ? bridge.getWebView() : null;
        if (web != null) web.getSettings().setTextZoom(100);
    }

    @Override
    public void onStart() {
        super.onStart();
        keepTextSize();
    }

    @Override
    public void onResume() {
        super.onResume();
        keepTextSize();
    }
}
