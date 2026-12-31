package com.wordrusharena.android.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * Standard Android Notification Center integration with dedicated gaming channels:
 * - Match & 1v1 Duel Invites (HIGH importance)
 * - Virtual Rewards, Trophies & Daily 5 Lives (DEFAULT importance)
 * - Referral Network Updates (DEFAULT importance)
 */
object NotificationHelper {
    const val CHANNEL_MATCHES = "word_rush_matches"
    const val CHANNEL_REWARDS = "word_rush_rewards"
    const val CHANNEL_REFERRALS = "word_rush_referrals"

    fun createGamingChannels(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channels = listOf(
                NotificationChannel(
                    CHANNEL_MATCHES,
                    "Live Matches & 1v1 Duels",
                    NotificationManager.IMPORTANCE_HIGH,
                ).apply {
                    description = "Real-time 1v1 challenges, room invites, and countdown alerts."
                },
                NotificationChannel(
                    CHANNEL_REWARDS,
                    "Trophies, Coins & Daily Lives",
                    NotificationManager.IMPORTANCE_DEFAULT,
                ).apply {
                    description = "Level 100/200 trophy milestones, daily 5 free lives, and wallet updates."
                },
                NotificationChannel(
                    CHANNEL_REFERRALS,
                    "Referral Squad & Network",
                    NotificationManager.IMPORTANCE_DEFAULT,
                ).apply {
                    description = "Friend invites (+25 coins) and referral squad rooms."
                },
            )
            channels.forEach { manager.createNotificationChannel(it) }
        }
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun showGameNotification(
        context: Context,
        channelId: String,
        notificationId: Int,
        title: String,
        message: String,
    ) {
        if (!hasNotificationPermission(context)) return
        val builder = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(message)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
        NotificationManagerCompat.from(context).notify(notificationId, builder.build())
    }
}
