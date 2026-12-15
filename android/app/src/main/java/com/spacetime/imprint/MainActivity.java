package com.spacetime.imprint;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 自定义插件必须在 super.onCreate 之前注册，Bridge 初始化时才能发现它
        registerPlugin(UpdateManagerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
