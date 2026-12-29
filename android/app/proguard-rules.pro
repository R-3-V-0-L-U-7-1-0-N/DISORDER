# DISORDER v6.7.3 — Release R8 / ProGuard Keep Rules

# Preserve line numbers for Play Console & Crashlytics deobfuscation
-keepattributes SourceFile,LineNumberTable
-keepattributes *Annotation*

# Keep Capacitor bridge, plugins, and @PluginMethod / @JavascriptInterface targets
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Capacitor Community AdMob & Google Mobile Ads / Play Billing reflection classes
-keep class com.getcapacitor.community.admob.** { *; }
-keep class com.google.android.gms.ads.** { *; }
-keep class com.android.billingclient.** { *; }
-keep class com.revolutiongames.disorder.PlayBillingPlugin { *; }
-keep class com.google.android.gms.games.** { *; }
-keep class com.revolutiongames.disorder.PlayGamesPlugin { *; }
-keep class com.revolutiongames.disorder.OAuthBrowserPlugin { *; }
-keep class com.revolutiongames.disorder.FileExportPlugin { *; }
