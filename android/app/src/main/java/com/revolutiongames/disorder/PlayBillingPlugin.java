package com.revolutiongames.disorder;

import android.app.Activity;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryProductDetailsResult;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;

@CapacitorPlugin(name = "PlayBilling")
public class PlayBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private static final long PRE_SHEET_TIMEOUT_MS = 15_000L;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private BillingClient billingClient;
    private PluginCall activePurchaseCall;
    private String activeSkuId;
    private boolean activeConsumable;
    private boolean activeDeferConsume;
    private Runnable activeTimeoutTask;

    private static boolean isConsumableSku(@Nullable String skuId) {
        return skuId != null && skuId.startsWith("disorder_diamonds_");
    }

    @Override
    public void load() {
        super.load();
        ensureBillingClient();
    }

    @Override
    protected void handleOnDestroy() {
        cancelActiveTimeout();
        if (billingClient != null) {
            try {
                billingClient.endConnection();
            } catch (Exception ignored) {
                // Ignore disconnect errors on destroy
            }
            billingClient = null;
        }
        clearActivePurchase();
        super.handleOnDestroy();
    }

    private synchronized boolean ensureBillingClient() {
        if (billingClient != null) return true;
        Context ctx = getContext();
        if (ctx == null) return false;
        billingClient = BillingClient.newBuilder(ctx)
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()
            )
            .enableAutoServiceReconnection()
            .build();
        return true;
    }

    private void ensureConnected(@NonNull Runnable onReady, @NonNull Consumer<String> onError) {
        try {
            if (!ensureBillingClient()) {
                onError.accept("Android context unavailable for Google Play Billing");
                return;
            }
            if (billingClient.isReady()) {
                onReady.run();
                return;
            }
            final AtomicBoolean settled = new AtomicBoolean(false);
            billingClient.startConnection(new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                    if (!settled.compareAndSet(false, true)) return;
                    if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                        try {
                            onReady.run();
                        } catch (Throwable t) {
                            onError.accept("Billing error: " + t.getMessage());
                        }
                    } else {
                        String msg = billingResult.getDebugMessage();
                        onError.accept(
                            "Billing setup failed (code "
                                + billingResult.getResponseCode()
                                + (msg != null && !msg.isEmpty() ? ": " + msg : "")
                                + ")"
                        );
                    }
                }

                @Override
                public void onBillingServiceDisconnected() {
                    if (settled.compareAndSet(false, true)) {
                        onError.accept("Google Play Billing service disconnected — please retry.");
                    }
                }
            });
        } catch (Throwable t) {
            onError.accept("Billing init error: " + t.getMessage());
        }
    }

    private synchronized void cancelActiveTimeout() {
        if (activeTimeoutTask != null) {
            mainHandler.removeCallbacks(activeTimeoutTask);
            activeTimeoutTask = null;
        }
    }

    private synchronized void schedulePreSheetTimeout() {
        cancelActiveTimeout();
        activeTimeoutTask = () -> {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Google Play Billing timed out — please check Play Store & retry.");
            resolveActivePurchase(out);
        };
        mainHandler.postDelayed(activeTimeoutTask, PRE_SHEET_TIMEOUT_MS);
    }

    private synchronized void clearActivePurchase() {
        cancelActiveTimeout();
        activePurchaseCall = null;
        activeSkuId = null;
        activeConsumable = false;
        activeDeferConsume = false;
    }

    private void resolveActivePurchase(@NonNull JSObject payload) {
        PluginCall call;
        synchronized (this) {
            call = activePurchaseCall;
            clearActivePurchase();
        }
        if (call != null) {
            call.resolve(payload);
        }
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        try {
            String skuId = call.getString("skuId");
            if (skuId == null || skuId.trim().isEmpty()) {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", "Missing product skuId");
                call.resolve(out);
                return;
            }
            final String cleanSku = skuId.trim();
            final boolean consumable = Boolean.TRUE.equals(
                call.getBoolean("consumable", isConsumableSku(cleanSku))
            );
            final boolean deferConsume = Boolean.TRUE.equals(
                call.getBoolean("deferConsume", false)
            );

            synchronized (this) {
                if (activePurchaseCall != null) {
                    JSObject busy = new JSObject();
                    busy.put("ok", false);
                    busy.put("error", "A purchase is already in progress");
                    call.resolve(busy);
                    return;
                }
                activePurchaseCall = call;
                activeSkuId = cleanSku;
                activeConsumable = consumable;
                activeDeferConsume = deferConsume;
                schedulePreSheetTimeout();
            }

            ensureConnected(
                () -> queryAndLaunchPurchase(cleanSku),
                err -> {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put("error", err);
                    resolveActivePurchase(out);
                }
            );
        } catch (Throwable t) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Purchase failed: " + t.getMessage());
            resolveActivePurchase(out);
        }
    }

    private void queryAndLaunchPurchase(@NonNull String skuId) {
        try {
            QueryProductDetailsParams.Product product = QueryProductDetailsParams.Product.newBuilder()
                .setProductId(skuId)
                .setProductType(BillingClient.ProductType.INAPP)
                .build();

            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(product))
                .build();

            billingClient.queryProductDetailsAsync(params, (billingResult, queryProductDetailsResult) -> {
                try {
                    List<ProductDetails> productDetailsList = queryProductDetailsResult != null
                        ? queryProductDetailsResult.getProductDetailsList()
                        : null;
                    if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                        JSObject out = new JSObject();
                        out.put("ok", false);
                        out.put(
                            "error",
                            "Product query failed (code "
                                + billingResult.getResponseCode()
                                + "): "
                                + billingResult.getDebugMessage()
                        );
                        resolveActivePurchase(out);
                        return;
                    }

                    if (productDetailsList == null || productDetailsList.isEmpty()) {
                        JSObject out = new JSObject();
                        out.put("ok", false);
                        out.put("error", "Product not active in Google Play Console yet (" + skuId + ")");
                        resolveActivePurchase(out);
                        return;
                    }

                    ProductDetails productDetails = productDetailsList.get(0);
                    Activity activity = getActivity();
                    if (activity == null || activity.isFinishing()) {
                        JSObject out = new JSObject();
                        out.put("ok", false);
                        out.put("error", "Activity unavailable for billing flow");
                        resolveActivePurchase(out);
                        return;
                    }

                    BillingFlowParams.ProductDetailsParams detailsParams =
                        BillingFlowParams.ProductDetailsParams.newBuilder()
                            .setProductDetails(productDetails)
                            .build();

                    BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                        .setProductDetailsParamsList(Collections.singletonList(detailsParams))
                        .build();

                    activity.runOnUiThread(() -> {
                        try {
                            cancelActiveTimeout();
                            BillingResult launchResult = billingClient.launchBillingFlow(activity, flowParams);
                            if (launchResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                                JSObject out = new JSObject();
                                out.put("ok", false);
                                out.put(
                                    "error",
                                    "Could not launch billing sheet (code "
                                        + launchResult.getResponseCode()
                                        + "): "
                                        + launchResult.getDebugMessage()
                                );
                                resolveActivePurchase(out);
                            }
                        } catch (Throwable t) {
                            JSObject out = new JSObject();
                            out.put("ok", false);
                            out.put("error", "Could not launch billing sheet: " + t.getMessage());
                            resolveActivePurchase(out);
                        }
                    });
                } catch (Throwable t) {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put("error", "Product query error: " + t.getMessage());
                    resolveActivePurchase(out);
                }
            });
        } catch (Throwable t) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Billing request error: " + t.getMessage());
            resolveActivePurchase(out);
        }
    }

    @Override
    public void onPurchasesUpdated(
        @NonNull BillingResult billingResult,
        @Nullable List<Purchase> purchases
    ) {
        try {
            int code = billingResult.getResponseCode();

            if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("cancelled", true);
                resolveActivePurchase(out);
                return;
            }

            if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                final String targetSku;
                final boolean isCons;
                synchronized (this) {
                    targetSku = activeSkuId;
                    isCons = activeConsumable;
                }
                if (targetSku != null && !isCons) {
                    JSObject out = new JSObject();
                    out.put("ok", true);
                    out.put("skuId", targetSku);
                    out.put("alreadyOwned", true);
                    resolveActivePurchase(out);
                } else {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put("error", "Item already owned — tap Restore Purchases to sync.");
                    resolveActivePurchase(out);
                }
                return;
            }

            if (code != BillingClient.BillingResponseCode.OK || purchases == null || purchases.isEmpty()) {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put(
                    "error",
                    "Google Play Billing error (code "
                        + code
                        + "): "
                        + billingResult.getDebugMessage()
                );
                resolveActivePurchase(out);
                return;
            }

            final String expectedSku;
            final boolean expectedConsumable;
            final boolean expectedDeferConsume;
            synchronized (this) {
                expectedSku = activeSkuId;
                expectedConsumable = activeConsumable;
                expectedDeferConsume = activeDeferConsume;
            }

            Purchase matched = null;
            for (Purchase p : purchases) {
                if (expectedSku == null || p.getProducts().contains(expectedSku)) {
                    matched = p;
                    break;
                }
            }
            if (matched == null) {
                matched = purchases.get(0);
            }

            handleCompletedPurchase(matched, expectedSku, expectedConsumable, expectedDeferConsume);
        } catch (Throwable t) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Purchase update error: " + t.getMessage());
            resolveActivePurchase(out);
        }
    }

    private void handleCompletedPurchase(
        @NonNull Purchase purchase,
        @Nullable String expectedSku,
        boolean consumable,
        boolean deferConsume
    ) {
        if (purchase.getPurchaseState() == Purchase.PurchaseState.PENDING) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("pending", true);
            out.put("error", "Payment is pending confirmation on Google Play.");
            resolveActivePurchase(out);
            return;
        }

        if (purchase.getPurchaseState() != Purchase.PurchaseState.PURCHASED) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Purchase was not completed.");
            resolveActivePurchase(out);
            return;
        }

        String skuId = expectedSku;
        if (skuId == null && !purchase.getProducts().isEmpty()) {
            skuId = purchase.getProducts().get(0);
        }
        final String finalSku = skuId;
        final String token = purchase.getPurchaseToken();
        final String orderId = purchase.getOrderId();

        if (consumable || isConsumableSku(finalSku)) {
            if (deferConsume) {
                // Verify-Before-Consume (P0-2): return token immediately so server verifies & credits
                // before client invokes consumePurchase(). If network drops, Google Play keeps it for Restore!
                JSObject out = new JSObject();
                out.put("ok", true);
                out.put("skuId", finalSku);
                out.put("purchaseToken", token);
                out.put("needsConsume", true);
                if (orderId != null) out.put("orderId", orderId);
                resolveActivePurchase(out);
                return;
            }
            ConsumeParams consumeParams = ConsumeParams.newBuilder()
                .setPurchaseToken(token)
                .build();
            billingClient.consumeAsync(consumeParams, (consumeResult, outToken) -> {
                if (consumeResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    JSObject out = new JSObject();
                    out.put("ok", true);
                    out.put("skuId", finalSku);
                    out.put("purchaseToken", token);
                    out.put("needsConsume", false);
                    if (orderId != null) out.put("orderId", orderId);
                    resolveActivePurchase(out);
                } else {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put(
                        "error",
                        "Failed to finalize consumable purchase (code "
                            + consumeResult.getResponseCode()
                            + ")"
                    );
                    resolveActivePurchase(out);
                }
            });
            return;
        }

        if (!purchase.isAcknowledged()) {
            AcknowledgePurchaseParams ackParams = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(token)
                .build();
            billingClient.acknowledgePurchase(ackParams, ackResult -> {
                if (ackResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    JSObject out = new JSObject();
                    out.put("ok", true);
                    out.put("skuId", finalSku);
                    out.put("purchaseToken", token);
                    if (orderId != null) out.put("orderId", orderId);
                    resolveActivePurchase(out);
                } else {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put(
                        "error",
                        "Failed to acknowledge purchase (code "
                            + ackResult.getResponseCode()
                            + ")"
                    );
                    resolveActivePurchase(out);
                }
            });
        } else {
            JSObject out = new JSObject();
            out.put("ok", true);
            out.put("skuId", finalSku);
            out.put("purchaseToken", token);
            if (orderId != null) out.put("orderId", orderId);
            resolveActivePurchase(out);
        }
    }

    @PluginMethod
    public void consumePurchase(PluginCall call) {
        String rawToken = call.getString("purchaseToken");
        if (rawToken == null || rawToken.trim().isEmpty()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Missing purchaseToken");
            call.resolve(out);
            return;
        }
        final String cleanToken = rawToken.trim();
        final AtomicBoolean resolved = new AtomicBoolean(false);
        final Runnable timeoutTask = () -> {
            if (resolved.compareAndSet(false, true)) {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", "Consume purchase timed out.");
                call.resolve(out);
            }
        };
        mainHandler.postDelayed(timeoutTask, PRE_SHEET_TIMEOUT_MS);

        Consumer<JSObject> safeResolve = payload -> {
            mainHandler.removeCallbacks(timeoutTask);
            if (resolved.compareAndSet(false, true)) {
                call.resolve(payload);
            }
        };

        ensureConnected(
            () -> {
                try {
                    ConsumeParams cp = ConsumeParams.newBuilder()
                        .setPurchaseToken(cleanToken)
                        .build();
                    billingClient.consumeAsync(cp, (consumeResult, outToken) -> {
                        JSObject out = new JSObject();
                        int rc = consumeResult.getResponseCode();
                        if (
                            rc == BillingClient.BillingResponseCode.OK
                                || rc == BillingClient.BillingResponseCode.ITEM_NOT_OWNED
                        ) {
                            out.put("ok", true);
                            out.put("purchaseToken", outToken != null ? outToken : cleanToken);
                        } else {
                            out.put("ok", false);
                            out.put(
                                "error",
                                "Failed to consume purchase (code " + rc + "): " + consumeResult.getDebugMessage()
                            );
                        }
                        safeResolve.accept(out);
                    });
                } catch (Throwable t) {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put("error", "Consume error: " + t.getMessage());
                    safeResolve.accept(out);
                }
            },
            err -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", err);
                safeResolve.accept(out);
            }
        );
    }

    @PluginMethod
    public void restore(PluginCall call) {
        final boolean deferConsume = Boolean.TRUE.equals(call.getBoolean("deferConsume", false));
        final AtomicBoolean resolved = new AtomicBoolean(false);
        final Runnable resolveOnceTimeout = () -> {
            if (resolved.compareAndSet(false, true)) {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", "Restore Purchases timed out — please retry.");
                call.resolve(out);
            }
        };
        mainHandler.postDelayed(resolveOnceTimeout, PRE_SHEET_TIMEOUT_MS);

        Consumer<JSObject> safeResolve = payload -> {
            mainHandler.removeCallbacks(resolveOnceTimeout);
            if (resolved.compareAndSet(false, true)) {
                call.resolve(payload);
            }
        };

        ensureConnected(
            () -> {
                try {
                    QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
                        .setProductType(BillingClient.ProductType.INAPP)
                        .build();

                    billingClient.queryPurchasesAsync(params, (billingResult, purchasesList) -> {
                        try {
                            if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                                JSObject out = new JSObject();
                                out.put("ok", false);
                                out.put(
                                    "error",
                                    "Failed to query Google Play purchases (code "
                                        + billingResult.getResponseCode()
                                        + ")"
                                );
                                safeResolve.accept(out);
                                return;
                            }

                            Set<String> ownedSet = new HashSet<>();
                            JSArray receipts = new JSArray();
                            List<Purchase> pendingAsyncOps = new ArrayList<>();

                            if (purchasesList != null) {
                                for (Purchase p : purchasesList) {
                                    if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                                    boolean queuedOp = false;
                                    for (String sku : p.getProducts()) {
                                        if (isConsumableSku(sku)) {
                                            if (deferConsume) {
                                                ownedSet.add(sku);
                                                JSObject rec = new JSObject();
                                                rec.put("skuId", sku);
                                                rec.put("purchaseToken", p.getPurchaseToken());
                                                rec.put("needsConsume", true);
                                                if (p.getOrderId() != null) rec.put("orderId", p.getOrderId());
                                                receipts.put(rec);
                                            } else if (!queuedOp) {
                                                pendingAsyncOps.add(p);
                                                queuedOp = true;
                                            }
                                        } else {
                                            ownedSet.add(sku);
                                            JSObject rec = new JSObject();
                                            rec.put("skuId", sku);
                                            rec.put("purchaseToken", p.getPurchaseToken());
                                            rec.put("needsConsume", false);
                                            if (p.getOrderId() != null) rec.put("orderId", p.getOrderId());
                                            receipts.put(rec);
                                            if (!p.isAcknowledged() && !queuedOp) {
                                                pendingAsyncOps.add(p);
                                                queuedOp = true;
                                            }
                                        }
                                    }
                                }
                            }

                            if (pendingAsyncOps.isEmpty()) {
                                finishRestoreCall(safeResolve, ownedSet, receipts);
                                return;
                            }

                            AtomicInteger remaining = new AtomicInteger(pendingAsyncOps.size());
                            for (Purchase p : pendingAsyncOps) {
                                String firstSku = p.getProducts().isEmpty() ? null : p.getProducts().get(0);
                                if (isConsumableSku(firstSku)) {
                                    ConsumeParams cp = ConsumeParams.newBuilder()
                                        .setPurchaseToken(p.getPurchaseToken())
                                        .build();
                                    billingClient.consumeAsync(cp, (res, tok) -> {
                                        if (res.getResponseCode() == BillingClient.BillingResponseCode.OK && firstSku != null) {
                                            synchronized (ownedSet) {
                                                ownedSet.add(firstSku);
                                                JSObject rec = new JSObject();
                                                rec.put("skuId", firstSku);
                                                rec.put("purchaseToken", p.getPurchaseToken());
                                                if (p.getOrderId() != null) rec.put("orderId", p.getOrderId());
                                                receipts.put(rec);
                                            }
                                        }
                                        if (remaining.decrementAndGet() == 0) {
                                            finishRestoreCall(safeResolve, ownedSet, receipts);
                                        }
                                    });
                                } else {
                                    AcknowledgePurchaseParams ap = AcknowledgePurchaseParams.newBuilder()
                                        .setPurchaseToken(p.getPurchaseToken())
                                        .build();
                                    billingClient.acknowledgePurchase(ap, res -> {
                                        if (remaining.decrementAndGet() == 0) {
                                            finishRestoreCall(safeResolve, ownedSet, receipts);
                                        }
                                    });
                                }
                            }
                        } catch (Throwable t) {
                            JSObject out = new JSObject();
                            out.put("ok", false);
                            out.put("error", "Restore error: " + t.getMessage());
                            safeResolve.accept(out);
                        }
                    });
                } catch (Throwable t) {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put("error", "Restore query error: " + t.getMessage());
                    safeResolve.accept(out);
                }
            },
            err -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", err);
                safeResolve.accept(out);
            }
        );
    }

    private void finishRestoreCall(
        @NonNull Consumer<JSObject> safeResolve,
        @NonNull Set<String> ownedSet,
        @NonNull JSArray receipts
    ) {
        JSArray ownedSkus = new JSArray();
        synchronized (ownedSet) {
            for (String sku : ownedSet) {
                ownedSkus.put(sku);
            }
        }
        JSObject out = new JSObject();
        out.put("ok", true);
        out.put("ownedSkus", ownedSkus);
        out.put("receipts", receipts);
        safeResolve.accept(out);
    }

    @PluginMethod
    public void queryProducts(PluginCall call) {
        JSArray skuArray = call.getArray("skuIds");
        if (skuArray == null || skuArray.length() == 0) {
            JSObject out = new JSObject();
            out.put("ok", true);
            out.put("products", new JSObject());
            call.resolve(out);
            return;
        }

        List<QueryProductDetailsParams.Product> productList = new ArrayList<>();
        try {
            for (int i = 0; i < skuArray.length(); i++) {
                String sku = skuArray.getString(i);
                if (sku != null && !sku.trim().isEmpty()) {
                    productList.add(
                        QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(sku.trim())
                            .setProductType(BillingClient.ProductType.INAPP)
                            .build()
                    );
                }
            }
        } catch (Exception e) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Invalid skuIds array");
            call.resolve(out);
            return;
        }

        if (productList.isEmpty()) {
            JSObject out = new JSObject();
            out.put("ok", true);
            out.put("products", new JSObject());
            call.resolve(out);
            return;
        }

        ensureConnected(
            () -> {
                QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                    .setProductList(productList)
                    .build();
                billingClient.queryProductDetailsAsync(params, (billingResult, queryProductDetailsResult) -> {
                    List<ProductDetails> list = queryProductDetailsResult != null
                        ? queryProductDetailsResult.getProductDetailsList()
                        : null;
                    JSObject productsObj = new JSObject();
                    if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null) {
                        for (ProductDetails pd : list) {
                            JSObject item = new JSObject();
                            item.put("skuId", pd.getProductId());
                            item.put("title", pd.getTitle());
                            if (pd.getOneTimePurchaseOfferDetails() != null) {
                                item.put("formattedPrice", pd.getOneTimePurchaseOfferDetails().getFormattedPrice());
                                item.put("currencyCode", pd.getOneTimePurchaseOfferDetails().getPriceCurrencyCode());
                            }
                            productsObj.put(pd.getProductId(), item);
                        }
                    }
                    JSObject out = new JSObject();
                    out.put("ok", billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK);
                    out.put("products", productsObj);
                    call.resolve(out);
                });
            },
            err -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", err);
                call.resolve(out);
            }
        );
    }
}
