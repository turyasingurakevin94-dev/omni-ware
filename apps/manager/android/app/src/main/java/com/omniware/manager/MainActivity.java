package com.omniware.manager;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own plugin (answers made from a push), registered before the page starts.
        registerPlugin(DecideBridge.class);
        super.onCreate(savedInstanceState);
    }
}
