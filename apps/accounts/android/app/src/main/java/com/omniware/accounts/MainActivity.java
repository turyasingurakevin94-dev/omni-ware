package com.omniware.accounts;

import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // The page is drawn at the sizes its design sets, the Agent app's own. Android's web view would
    // otherwise stretch every letter and figure by the phone's font size (Kevin, 1 Jan 2027: "as if
    // zoomed"). The same rule as the Store app.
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
