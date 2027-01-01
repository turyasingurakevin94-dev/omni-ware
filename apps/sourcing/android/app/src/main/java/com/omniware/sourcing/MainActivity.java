package com.omniware.sourcing;

import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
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
