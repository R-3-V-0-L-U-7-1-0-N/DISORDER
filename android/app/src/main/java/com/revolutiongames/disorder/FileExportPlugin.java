package com.revolutiongames.disorder;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "FileExport")
public class FileExportPlugin extends Plugin {

    private static final long STALE_CACHE_MS = 24L * 60L * 60L * 1000L;
    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();

    private String pendingSaveContent;
    private String pendingSaveFilename;
    private String pendingShareFilename;

    @PluginMethod
    public void exportFile(PluginCall call) {
        String rawFilename = call.getString("filename", "DISORDER_Export.json");
        String content = call.getString("content");
        String title = call.getString("title", "DISORDER Backup");
        String mode = call.getString("mode", "prompt");
        String labelSave = call.getString("labelSave", "Save to Device");
        String labelShare = call.getString("labelShare", "Share File");
        String labelCancel = call.getString("labelCancel", "Cancel");

        if (content == null) {
            resolveError(call, "Missing export file content");
            return;
        }

        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            resolveError(call, "Activity unavailable");
            return;
        }

        final String safeFilename = normalizeAndroidFilename(rawFilename);
        final String mimeType = resolveMimeType(safeFilename);
        final String cleanTitle = (title == null || title.trim().isEmpty()) ? safeFilename : title.trim();
        final String cleanMode = mode == null ? "prompt" : mode.trim().toLowerCase(Locale.ROOT);

        if ("save".equals(cleanMode)) {
            launchSaveToDevice(activity, call, safeFilename, content, mimeType);
            return;
        }
        if ("share".equals(cleanMode)) {
            launchShareFile(activity, call, safeFilename, content, mimeType, cleanTitle);
            return;
        }

        final String saveText = (labelSave == null || labelSave.trim().isEmpty()) ? "Save to Device" : labelSave.trim();
        final String shareText = (labelShare == null || labelShare.trim().isEmpty()) ? "Share File" : labelShare.trim();
        final String cancelText = (labelCancel == null || labelCancel.trim().isEmpty()) ? "Cancel" : labelCancel.trim();

        activity.runOnUiThread(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) {
                resolveError(call, "Activity unavailable");
                return;
            }
            AtomicBoolean handled = new AtomicBoolean(false);
            CharSequence[] options = new CharSequence[] { saveText, shareText };
            try {
                new AlertDialog.Builder(activity, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                    .setTitle(cleanTitle)
                    .setItems(options, (dialog, which) -> {
                        if (!handled.compareAndSet(false, true)) return;
                        if (which == 0) {
                            launchSaveToDevice(activity, call, safeFilename, content, mimeType);
                        } else {
                            launchShareFile(activity, call, safeFilename, content, mimeType, cleanTitle);
                        }
                    })
                    .setNegativeButton(cancelText, (dialog, which) -> {
                        if (handled.compareAndSet(false, true)) {
                            resolveCancelled(call);
                        }
                    })
                    .setOnCancelListener(dialog -> {
                        if (handled.compareAndSet(false, true)) {
                            resolveCancelled(call);
                        }
                    })
                    .show();
            } catch (Throwable err) {
                if (handled.compareAndSet(false, true)) {
                    launchSaveToDevice(activity, call, safeFilename, content, mimeType);
                }
            }
        });
    }

    @PluginMethod
    public void saveToDevice(PluginCall call) {
        String rawFilename = call.getString("filename", "DISORDER_Export.json");
        String content = call.getString("content");
        if (content == null) {
            resolveError(call, "Missing export file content");
            return;
        }
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            resolveError(call, "Activity unavailable");
            return;
        }
        String safeFilename = normalizeAndroidFilename(rawFilename);
        String mimeType = resolveMimeType(safeFilename);
        launchSaveToDevice(activity, call, safeFilename, content, mimeType);
    }

    @PluginMethod
    public void shareFile(PluginCall call) {
        String rawFilename = call.getString("filename", "DISORDER_Export.json");
        String content = call.getString("content");
        String title = call.getString("title", "DISORDER Backup");
        if (content == null) {
            resolveError(call, "Missing export file content");
            return;
        }
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            resolveError(call, "Activity unavailable");
            return;
        }
        String safeFilename = normalizeAndroidFilename(rawFilename);
        String mimeType = resolveMimeType(safeFilename);
        String cleanTitle = (title == null || title.trim().isEmpty()) ? safeFilename : title.trim();
        launchShareFile(activity, call, safeFilename, content, mimeType, cleanTitle);
    }

    private void launchSaveToDevice(
        @NonNull Activity activity,
        @NonNull PluginCall call,
        @NonNull String filename,
        @NonNull String content,
        @NonNull String mimeType
    ) {
        synchronized (this) {
            pendingSaveContent = content;
            pendingSaveFilename = filename;
        }
        activity.runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(mimeType);
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                startActivityForResult(call, intent, "onSaveDocumentResult");
            } catch (Throwable err) {
                synchronized (this) {
                    pendingSaveContent = null;
                    pendingSaveFilename = null;
                }
                resolveError(
                    call,
                    err.getMessage() != null ? err.getMessage() : "Could not open Android file saver"
                );
            }
        });
    }

    @ActivityCallback
    private void onSaveDocumentResult(PluginCall call, ActivityResult result) {
        final String content;
        final String fallbackFilename;
        synchronized (this) {
            content = pendingSaveContent;
            fallbackFilename = pendingSaveFilename;
            pendingSaveContent = null;
            pendingSaveFilename = null;
        }

        if (call == null) return;

        if (
            result == null
                || result.getResultCode() != Activity.RESULT_OK
                || result.getData() == null
                || result.getData().getData() == null
        ) {
            resolveCancelled(call);
            return;
        }

        if (content == null) {
            resolveError(call, "Export payload expired before save completed");
            return;
        }

        final Uri targetUri = result.getData().getData();
        final Context context = getContext();
        if (context == null) {
            resolveError(call, "Application context unavailable");
            return;
        }

        ioExecutor.execute(() -> {
            try {
                OutputStream os = context.getContentResolver().openOutputStream(targetUri, "wt");
                if (os == null) {
                    os = context.getContentResolver().openOutputStream(targetUri);
                }
                if (os == null) {
                    resolveError(call, "Could not open selected file for writing");
                    return;
                }
                try (OutputStream out = os) {
                    out.write(content.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }

                String displayName = queryDisplayName(context, targetUri, fallbackFilename);
                JSObject payload = new JSObject();
                payload.put("ok", true);
                payload.put("method", "native_file");
                payload.put("savedPath", displayName);
                call.resolve(payload);
            } catch (Throwable err) {
                resolveError(
                    call,
                    err.getMessage() != null ? err.getMessage() : "Failed writing file to storage"
                );
            }
        });
    }

    private void launchShareFile(
        @NonNull Activity activity,
        @NonNull PluginCall call,
        @NonNull String filename,
        @NonNull String content,
        @NonNull String mimeType,
        @NonNull String shareTitle
    ) {
        final Context context = getContext();
        if (context == null) {
            resolveError(call, "Application context unavailable");
            return;
        }

        ioExecutor.execute(() -> {
            try {
                File exportDir = new File(context.getCacheDir(), "exports");
                if (!exportDir.exists() && !exportDir.mkdirs()) {
                    resolveError(call, "Could not prepare export cache folder");
                    return;
                }
                cleanupStaleExports(exportDir);

                File outFile = new File(exportDir, filename);
                try (FileOutputStream fos = new FileOutputStream(outFile, false)) {
                    fos.write(content.getBytes(StandardCharsets.UTF_8));
                    fos.flush();
                }

                String authority = context.getPackageName() + ".fileprovider";
                Uri contentUri = FileProvider.getUriForFile(context, authority, outFile);

                synchronized (this) {
                    pendingShareFilename = filename;
                }

                activity.runOnUiThread(() -> {
                    try {
                        Intent shareIntent = new Intent(Intent.ACTION_SEND);
                        shareIntent.setType(mimeType);
                        shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                        shareIntent.putExtra(Intent.EXTRA_SUBJECT, shareTitle);
                        shareIntent.putExtra(Intent.EXTRA_TITLE, filename);
                        shareIntent.setClipData(ClipData.newRawUri(filename, contentUri));
                        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                        Intent chooser = Intent.createChooser(shareIntent, shareTitle);
                        startActivityForResult(call, chooser, "onShareFileResult");
                    } catch (Throwable err) {
                        synchronized (this) {
                            pendingShareFilename = null;
                        }
                        resolveError(
                            call,
                            err.getMessage() != null ? err.getMessage() : "Could not open Android Share Sheet"
                        );
                    }
                });
            } catch (Throwable err) {
                resolveError(
                    call,
                    err.getMessage() != null ? err.getMessage() : "Could not prepare file for sharing"
                );
            }
        });
    }

    @ActivityCallback
    private void onShareFileResult(PluginCall call, ActivityResult result) {
        final String sharedFilename;
        synchronized (this) {
            sharedFilename = pendingShareFilename;
            pendingShareFilename = null;
        }
        if (call == null) return;
        JSObject payload = new JSObject();
        payload.put("ok", true);
        payload.put("method", "native_share");
        if (sharedFilename != null) {
            payload.put("savedPath", sharedFilename);
        }
        call.resolve(payload);
    }

    private static void cleanupStaleExports(@NonNull File exportDir) {
        File[] files = exportDir.listFiles();
        if (files == null) return;
        long cutoff = System.currentTimeMillis() - STALE_CACHE_MS;
        for (File f : files) {
            if (f.isFile() && f.lastModified() < cutoff) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
            }
        }
    }

    @NonNull
    private static String normalizeAndroidFilename(@Nullable String raw) {
        String name = raw == null ? "" : raw.trim();
        name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]+", "_");
        while (name.startsWith(".")) {
            name = name.substring(1);
        }
        if (name.isEmpty()) {
            name = "DISORDER_Export.json";
        }
        // Keep .dsave / legacy .blsave files as *.json on Android so SAF & file pickers always recognize MIME application/json
        String lowerName = name.toLowerCase(Locale.ROOT);
        if (lowerName.endsWith(".dsave") || lowerName.endsWith(".blsave")) {
            name = name + ".json";
        }
        return name;
    }

    @NonNull
    private static String resolveMimeType(@NonNull String filename) {
        String lower = filename.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".csv")) return "text/csv";
        if (lower.endsWith(".txt")) return "text/plain";
        return "application/json";
    }

    @NonNull
    private static String queryDisplayName(
        @NonNull Context context,
        @NonNull Uri uri,
        @Nullable String fallback
    ) {
        try (
            Cursor cursor = context
                .getContentResolver()
                .query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)
        ) {
            if (cursor != null && cursor.moveToFirst()) {
                int colIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (colIdx >= 0) {
                    String name = cursor.getString(colIdx);
                    if (name != null && !name.trim().isEmpty()) {
                        return name.trim();
                    }
                }
            }
        } catch (Throwable ignored) {
            // Fall back cleanly
        }
        return fallback != null ? fallback : "DISORDER_Export.json";
    }

    private static void resolveCancelled(@NonNull PluginCall call) {
        JSObject out = new JSObject();
        out.put("ok", false);
        out.put("method", "cancelled");
        call.resolve(out);
    }

    private static void resolveError(@NonNull PluginCall call, @NonNull String detail) {
        JSObject out = new JSObject();
        out.put("ok", false);
        out.put("method", "error");
        out.put("detail", detail);
        call.resolve(out);
    }

    @Override
    protected void handleOnDestroy() {
        ioExecutor.shutdownNow();
        super.handleOnDestroy();
    }
}
