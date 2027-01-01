package com.wordrusharena.android

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wordrusharena.android.config.DeviceConfigHelper
import com.wordrusharena.android.network.ArenaNetworkClient
import com.wordrusharena.android.notifications.NotificationHelper
import com.wordrusharena.android.ui.screens.*
import com.wordrusharena.android.ui.theme.*

class MainActivity : ComponentActivity() {
    private val requestNotificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) {
                NotificationHelper.showGameNotification(
                    this,
                    NotificationHelper.CHANNEL_REWARDS,
                    1001,
                    "ZypWord Ready!",
                    "Your 5 Daily Free Lives & Pro Wallet are active.",
                )
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ArenaNetworkClient.initSessionStorage(this)
        NotificationHelper.createGamingChannels(this)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            !NotificationHelper.hasNotificationPermission(this)
        ) {
            requestNotificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
        val deviceConfig = DeviceConfigHelper.readConfig(this)

        setContent {
            WordRushTheme {
                WordRushRootFlow(
                    isAlreadyLoggedIn = ArenaNetworkClient.accessToken != null,
                    deviceLabel = "${deviceConfig.manufacturer} ${deviceConfig.model} (API ${deviceConfig.apiLevel})",
                )
            }
        }
    }
}

@Composable
fun WordRushRootFlow(
    isAlreadyLoggedIn: Boolean = false,
    deviceLabel: String = "Pixel 8 Pro (API 35)",
) {
    var showSplash by remember { mutableStateOf(true) }
    var loggedIn by remember { mutableStateOf(isAlreadyLoggedIn) }
    var mustChangePassword by remember { mutableStateOf(false) }

    when {
        showSplash -> WordRushSplashScreen(onFinished = { showSplash = false })
        !loggedIn -> WordRushAuthScreen(onAuthSuccess = { needsReset ->
            loggedIn = true
            mustChangePassword = needsReset
        })
        mustChangePassword -> WordRushUpdatePasswordScreen(onUpdated = { mustChangePassword = false })
        else -> WordRushMainShell(
            deviceLabel = deviceLabel,
            onLogout = {
                ArenaNetworkClient.clearSession()
                loggedIn = false
            },
        )
    }
}

@Composable
fun WordRushMainShell(
    deviceLabel: String = "Pixel 8 Pro (API 35)",
    onLogout: () -> Unit = {},
) {
    var currentTab by remember { mutableStateOf("home") }

    // Full-Screen Edge-to-Edge Gaming Shell with Floating Transparent Top HUD
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(NeonDeepBg),
    ) {
        // Full-Screen Scrollable Content (scrolls cleanly behind transparent top HUD)
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = 64.dp),
        ) {
            when (currentTab) {
                "home" -> AndroidHomeDashboardScreen(onNavigate = { currentTab = it })
                "lobby" -> AndroidLobbyScreen()
                "crossword" -> AndroidCrosswordAndGamesScreen(initialMode = "crossword")
                "games" -> AndroidCrosswordAndGamesScreen(initialMode = "all")
                "ranks" -> AndroidRanksScreen()
                "wallet" -> AndroidWalletScreen()
                "profile" -> AndroidProfileSettingsScreen(deviceLabel = deviceLabel, onLogout = onLogout)
            }
        }

        // Floating Transparent Top HUD Overlay (does not hide page on scroll)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter)
                .statusBarsPadding(),
        ) {
            TransparentGamingTopHud(
                username = ArenaNetworkClient.currentUsername,
                level = ArenaNetworkClient.currentLevel,
                trophies = ArenaNetworkClient.currentTrophies,
                coins = ArenaNetworkClient.currentCoins,
                gems = ArenaNetworkClient.currentGems,
                lives = ArenaNetworkClient.currentLives,
                onOpenWallet = { currentTab = "wallet" },
                onOpenProfile = { currentTab = "profile" },
                onOpenNotifications = { currentTab = "profile" },
            )
        }

        // 2027 AAA 4-Tab Elevated Bottom Navigation Bar: Home | Lobby | Wallet | Settings
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .background(Color(0xD90D132B))
                .navigationBarsPadding()
                .padding(horizontal = 8.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceAround,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            listOf(
                "home" to "Home",
                "lobby" to "Lobby",
                "wallet" to "Wallet",
                "profile" to "Settings",
            ).forEach { (id, label) ->
                val active = currentTab == id || (id == "home" && (currentTab == "games" || currentTab == "crossword"))
                Box(
                    modifier = Modifier
                        .background(
                            if (active) Brush.verticalGradient(listOf(NeonCyan, Color(0xFF2563EB)))
                            else Brush.verticalGradient(listOf(Color.Transparent, Color.Transparent)),
                            RoundedCornerShape(12.dp),
                        )
                        .clickable { currentTab = id }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                ) {
                    Text(
                        label,
                        color = if (active) Color.White else TextMuted,
                        fontSize = 11.sp,
                        fontWeight = if (active) FontWeight.ExtraBold else FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}

@Preview(name = "Splash Screen", showBackground = true, backgroundColor = 0xFF090B1A)
@Composable
fun WordRushSplashPreview() {
    WordRushTheme { WordRushSplashScreen(onFinished = {}) }
}

@Preview(name = "2027 AAA Home Shell", showBackground = true, backgroundColor = 0xFF090B1A)
@Composable
fun WordRushHomeShellPreview() {
    WordRushTheme { WordRushMainShell() }
}
