package com.revolutiongames.disorder;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "OAuthBrowser")
public class OAuthBrowserPlugin extends Plugin {

    @PluginMethod
    public void openUrl(PluginCall call) {
        String rawUrl = call.getString("url");
        if (rawUrl == null || rawUrl.trim().isEmpty()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Missing OAuth URL");
            call.resolve(out);
            return;
        }
        final String cleanUrl = rawUrl.trim();
        if (!cleanUrl.startsWith("https://") && !cleanUrl.startsWith("http://")) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Unsupported OAuth URL scheme");
            call.resolve(out);
            return;
        }

        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Activity unavailable");
            call.resolve(out);
            return;
        }

        activity.runOnUiThread(() -> {
            Uri uri = Uri.parse(cleanUrl);
            try {
                CustomTabColorSchemeParams darkScheme = new CustomTabColorSchemeParams.Builder()
                    .setToolbarColor(Color.parseColor("#09090b"))
                    .setNavigationBarColor(Color.parseColor("#09090b"))
                    .build();

                CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                    .setDefaultColorSchemeParams(darkScheme)
                    .setShowTitle(true)
                    .build();

                customTabsIntent.launchUrl(activity, uri);
                JSObject out = new JSObject();
                out.put("ok", true);
                call.resolve(out);
            } catch (Throwable customTabErr) {
                try {
                    Intent fallback = new Intent(Intent.ACTION_VIEW, uri);
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    activity.startActivity(fallback);
                    JSObject out = new JSObject();
                    out.put("ok", true);
                    call.resolve(out);
                } catch (Throwable fallbackErr) {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put(
                        "error",
                        fallbackErr.getMessage() != null
                            ? fallbackErr.getMessage()
                            : "Could not open external browser for sign-in"
                    );
                    call.resolve(out);
                }
            }
        });
    }
}
