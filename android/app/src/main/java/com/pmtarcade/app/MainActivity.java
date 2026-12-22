package com.pmtarcade.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        createChannels();
        // game sounds play without an extra tap
        WebSettings web = getBridge().getWebView().getSettings();
        web.setMediaPlaybackRequiresUserGesture(false);
    }

    /**
     * Notification channels (Android 8+). The server picks one per message:
     *   invites — game invites and "play again": loud chime, pops up on screen
     *   games   — opponent found, results
     *   wallet  — PMT received, buy / sell updates
     * Sound and importance are fixed once a channel exists on a phone; to change them, use a new id.
     */
    private void createChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        nm.createNotificationChannel(channel("invites", "Game invites", "Friends inviting you to play", NotificationManager.IMPORTANCE_HIGH, "pmt_invite"));
        nm.createNotificationChannel(channel("games", "Games", "Opponent found, results", NotificationManager.IMPORTANCE_HIGH, "pmt_ping"));
        nm.createNotificationChannel(channel("wallet", "Wallet", "PMT received, buy and sell updates", NotificationManager.IMPORTANCE_DEFAULT, "pmt_ping"));
    }

    private NotificationChannel channel(String id, String name, String description, int importance, String sound) {
        NotificationChannel c = new NotificationChannel(id, name, importance);
        c.setDescription(description);
        c.enableVibration(true);
        c.setVibrationPattern(new long[] { 0, 180, 120, 180 });
        c.enableLights(true);
        c.setLightColor(0xFF7C3AED);
        Uri uri = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + getPackageName() + "/raw/" + sound);
        c.setSound(uri, new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build());
        return c;
    }
}
