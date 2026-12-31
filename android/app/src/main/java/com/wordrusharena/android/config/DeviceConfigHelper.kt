package com.wordrusharena.android.config

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import com.wordrusharena.android.notifications.NotificationHelper

data class MobileDeviceConfig(
    val manufacturer: String,
    val model: String,
    val androidVersion: String,
    val apiLevel: Int,
    val screenWidthDp: Int,
    val screenHeightDp: Int,
    val networkConnected: Boolean,
    val notificationsGranted: Boolean,
)

/**
 * Inspects standard mobile device configuration and required gaming permissions.
 */
object DeviceConfigHelper {
    fun readConfig(context: Context): MobileDeviceConfig {
        val metrics = context.resources.configuration
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val activeNetwork = cm.activeNetwork
        val caps = cm.getNetworkCapabilities(activeNetwork)
        val connected = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true

        return MobileDeviceConfig(
            manufacturer = Build.MANUFACTURER,
            model = Build.MODEL,
            androidVersion = Build.VERSION.RELEASE,
            apiLevel = Build.VERSION.SDK_INT,
            screenWidthDp = metrics.screenWidthDp,
            screenHeightDp = metrics.screenHeightDp,
            networkConnected = connected,
            notificationsGranted = NotificationHelper.hasNotificationPermission(context),
        )
    }
}
