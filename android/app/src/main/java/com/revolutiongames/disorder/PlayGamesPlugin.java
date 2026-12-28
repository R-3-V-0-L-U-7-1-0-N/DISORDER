package com.revolutiongames.disorder;

import android.app.Activity;
import android.content.Intent;
import androidx.activity.result.ActivityResult;
import androidx.annotation.NonNull;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.AuthenticationResult;
import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.Player;
import java.util.function.Consumer;

@CapacitorPlugin(name = "PlayGames")
public class PlayGamesPlugin extends Plugin {

    private void runIfAuthenticatedSilently(
        @NonNull Activity activity,
        @NonNull Runnable onAuthenticated,
        @NonNull Runnable onNotAuthenticated
    ) {
        try {
            GamesSignInClient signInClient = PlayGames.getGamesSignInClient(activity);
            signInClient.isAuthenticated().addOnCompleteListener(task -> {
                AuthenticationResult res = task.isSuccessful() ? task.getResult() : null;
                if (res != null && res.isAuthenticated()) {
                    try {
                        onAuthenticated.run();
                    } catch (Throwable ignored) {
                        onNotAuthenticated.run();
                    }
                } else {
                    onNotAuthenticated.run();
                }
            });
        } catch (Throwable ignored) {
            onNotAuthenticated.run();
        }
    }

    private void ensureSignedInInteractive(
        @NonNull Activity activity,
        @NonNull Runnable onSignedIn,
        @NonNull Consumer<String> onError
    ) {
        try {
            GamesSignInClient signInClient = PlayGames.getGamesSignInClient(activity);
            signInClient.isAuthenticated().addOnCompleteListener(checkTask -> {
                AuthenticationResult res = checkTask.isSuccessful() ? checkTask.getResult() : null;
                if (res != null && res.isAuthenticated()) {
                    try {
                        onSignedIn.run();
                    } catch (Throwable t) {
                        onError.accept("Play Games error: " + t.getMessage());
                    }
                    return;
                }
                signInClient.signIn().addOnCompleteListener(signInTask -> {
                    AuthenticationResult signInRes = signInTask.isSuccessful() ? signInTask.getResult() : null;
                    if (signInRes != null && signInRes.isAuthenticated()) {
                        try {
                            onSignedIn.run();
                        } catch (Throwable t) {
                            onError.accept("Play Games error: " + t.getMessage());
                        }
                    } else {
                        String msg = signInTask.getException() != null
                            ? signInTask.getException().getMessage()
                            : "Google Play Games sign-in was not completed.";
                        onError.accept(msg != null ? msg : "Google Play Games sign-in unavailable.");
                    }
                });
            });
        } catch (Throwable t) {
            onError.accept("Play Games init error: " + t.getMessage());
        }
    }

    private void resolveWithPlayerProfile(@NonNull Activity activity, @NonNull PluginCall call) {
        try {
            PlayGames.getPlayersClient(activity)
                .getCurrentPlayer()
                .addOnCompleteListener(playerTask -> {
                    JSObject out = new JSObject();
                    out.put("ok", true);
                    out.put("authenticated", true);
                    if (playerTask.isSuccessful() && playerTask.getResult() != null) {
                        Player player = playerTask.getResult();
                        if (player.getDisplayName() != null) {
                            out.put("displayName", player.getDisplayName());
                        }
                        if (player.getPlayerId() != null) {
                            out.put("playerId", player.getPlayerId());
                        }
                    }
                    call.resolve(out);
                });
        } catch (Throwable ignored) {
            JSObject out = new JSObject();
            out.put("ok", true);
            out.put("authenticated", true);
            call.resolve(out);
        }
    }

    @PluginMethod
    public void isAuthenticated(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("authenticated", false);
            call.resolve(out);
            return;
        }
        try {
            PlayGames.getGamesSignInClient(activity)
                .isAuthenticated()
                .addOnCompleteListener(task -> {
                    AuthenticationResult res = task.isSuccessful() ? task.getResult() : null;
                    boolean authed = res != null && res.isAuthenticated();
                    if (authed) {
                        resolveWithPlayerProfile(activity, call);
                        return;
                    }
                    JSObject out = new JSObject();
                    out.put("ok", task.isSuccessful());
                    out.put("authenticated", false);
                    call.resolve(out);
                });
        } catch (Throwable t) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("authenticated", false);
            out.put("error", t.getMessage());
            call.resolve(out);
        }
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("authenticated", false);
            out.put("error", "Activity unavailable");
            call.resolve(out);
            return;
        }
        ensureSignedInInteractive(
            activity,
            () -> resolveWithPlayerProfile(activity, call),
            err -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("authenticated", false);
                out.put("error", err);
                call.resolve(out);
            }
        );
    }

    @PluginMethod
    public void unlockAchievement(PluginCall call) {
        String achievementId = call.getString("achievementId");
        Activity activity = getActivity();
        if (achievementId == null || achievementId.trim().isEmpty() || activity == null || activity.isFinishing()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            call.resolve(out);
            return;
        }
        final String cleanId = achievementId.trim();
        runIfAuthenticatedSilently(
            activity,
            () -> {
                PlayGames.getAchievementsClient(activity).unlock(cleanId);
                JSObject out = new JSObject();
                out.put("ok", true);
                call.resolve(out);
            },
            () -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                call.resolve(out);
            }
        );
    }

    @PluginMethod
    public void setAchievementSteps(PluginCall call) {
        String achievementId = call.getString("achievementId");
        Integer steps = call.getInt("steps");
        Activity activity = getActivity();
        if (
            achievementId == null
                || achievementId.trim().isEmpty()
                || steps == null
                || steps <= 0
                || activity == null
                || activity.isFinishing()
        ) {
            JSObject out = new JSObject();
            out.put("ok", false);
            call.resolve(out);
            return;
        }
        final String cleanId = achievementId.trim();
        final int safeSteps = steps;
        runIfAuthenticatedSilently(
            activity,
            () -> {
                PlayGames.getAchievementsClient(activity).setSteps(cleanId, safeSteps);
                JSObject out = new JSObject();
                out.put("ok", true);
                call.resolve(out);
            },
            () -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                call.resolve(out);
            }
        );
    }

    @PluginMethod
    public void submitScore(PluginCall call) {
        String leaderboardId = call.getString("leaderboardId");
        Activity activity = getActivity();
        if (leaderboardId == null || leaderboardId.trim().isEmpty() || activity == null || activity.isFinishing()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            call.resolve(out);
            return;
        }

        long parsedScore = -1L;
        String scoreStr = call.getString("score");
        if (scoreStr != null && !scoreStr.trim().isEmpty()) {
            try {
                parsedScore = Long.parseLong(scoreStr.trim());
            } catch (NumberFormatException ignored) {
                parsedScore = -1L;
            }
        }
        if (parsedScore < 0L) {
            Double scoreDbl = call.getDouble("score");
            if (scoreDbl != null && !scoreDbl.isNaN() && !scoreDbl.isInfinite() && scoreDbl >= 0d) {
                parsedScore = Math.round(scoreDbl);
            }
        }
        if (parsedScore < 0L) {
            JSObject out = new JSObject();
            out.put("ok", false);
            call.resolve(out);
            return;
        }

        final String cleanId = leaderboardId.trim();
        final long finalScore = parsedScore;
        runIfAuthenticatedSilently(
            activity,
            () -> {
                PlayGames.getLeaderboardsClient(activity).submitScore(cleanId, finalScore);
                JSObject out = new JSObject();
                out.put("ok", true);
                call.resolve(out);
            },
            () -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                call.resolve(out);
            }
        );
    }

    @PluginMethod
    public void showAchievements(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Activity unavailable");
            call.resolve(out);
            return;
        }
        ensureSignedInInteractive(
            activity,
            () -> PlayGames.getAchievementsClient(activity)
                .getAchievementsIntent()
                .addOnSuccessListener(intent -> launchOverlayIntent(activity, call, intent))
                .addOnFailureListener(e -> {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Could not open Achievements");
                    call.resolve(out);
                }),
            err -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", err);
                call.resolve(out);
            }
        );
    }

    @PluginMethod
    public void showAllLeaderboards(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Activity unavailable");
            call.resolve(out);
            return;
        }
        ensureSignedInInteractive(
            activity,
            () -> PlayGames.getLeaderboardsClient(activity)
                .getAllLeaderboardsIntent()
                .addOnSuccessListener(intent -> launchOverlayIntent(activity, call, intent))
                .addOnFailureListener(e -> {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Could not open Leaderboards");
                    call.resolve(out);
                }),
            err -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", err);
                call.resolve(out);
            }
        );
    }

    @PluginMethod
    public void showLeaderboard(PluginCall call) {
        String leaderboardId = call.getString("leaderboardId");
        Activity activity = getActivity();
        if (leaderboardId == null || leaderboardId.trim().isEmpty()) {
            showAllLeaderboards(call);
            return;
        }
        if (activity == null || activity.isFinishing()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("error", "Activity unavailable");
            call.resolve(out);
            return;
        }
        final String cleanId = leaderboardId.trim();
        ensureSignedInInteractive(
            activity,
            () -> PlayGames.getLeaderboardsClient(activity)
                .getLeaderboardIntent(cleanId)
                .addOnSuccessListener(intent -> launchOverlayIntent(activity, call, intent))
                .addOnFailureListener(e -> {
                    JSObject out = new JSObject();
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Could not open Leaderboard");
                    call.resolve(out);
                }),
            err -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", err);
                call.resolve(out);
            }
        );
    }

    private void launchOverlayIntent(
        @NonNull Activity activity,
        @NonNull PluginCall call,
        @NonNull Intent intent
    ) {
        activity.runOnUiThread(() -> {
            try {
                startActivityForResult(call, intent, "onPlayGamesUiResult");
            } catch (Throwable t) {
                JSObject out = new JSObject();
                out.put("ok", false);
                out.put("error", t.getMessage() != null ? t.getMessage() : "Could not display Play Games UI");
                call.resolve(out);
            }
        });
    }

    @ActivityCallback
    private void onPlayGamesUiResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        out.put("ok", true);
        out.put("resultCode", result != null ? result.getResultCode() : 0);
        call.resolve(out);
    }
}
