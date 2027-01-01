package com.wordrusharena.android.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wordrusharena.android.network.ArenaNetworkClient
import com.wordrusharena.android.ui.theme.*

/**
 * Transparent Top Gaming HUD:
 * Left: Avatar + very small username + small "Level N • 🏆 X" + slim XP bar
 * Right: Vertical stacked compact pills (Coins [+], Gems [+], Lives ⚡, Bell 🔔)
 */
@Composable
fun TransparentGamingTopHud(
    username: String,
    level: Int,
    trophies: Int,
    coins: Int,
    gems: Int,
    lives: Int,
    onOpenWallet: () -> Unit,
    onOpenProfile: () -> Unit,
    onOpenNotifications: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color.Transparent)
            .padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 8.dp),
    ) {
        // Top-Center Subtle Watermark ZYPWORD Logo
        Text(
            text = "ZYPWORD",
            color = NeonCyan.copy(alpha = 0.48f),
            fontSize = 10.sp,
            fontWeight = FontWeight.Black,
            letterSpacing = 2.sp,
            modifier = Modifier.align(Alignment.TopCenter),
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top,
        ) {
        // Left: Avatar + tiny username + small level/trophies
        Row(
            modifier = Modifier.clickable { onOpenProfile() },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .background(
                        Brush.linearGradient(listOf(NeonCyan, NeonPurple)),
                        RoundedCornerShape(10.dp),
                    ),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    username.take(1).uppercase(),
                    color = NeonDeepBg,
                    fontWeight = FontWeight.Black,
                    fontSize = 15.sp,
                )
            }
            Column {
                Text(username, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("Level $level • 🏆 $trophies", color = TextMuted, fontSize = 10.sp)
            }
        }

        // Right: Vertical stacked HUD pills one below another
        Column(
            horizontalAlignment = Alignment.End,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            HudPill("🪙 $coins +", NeonGold, onOpenWallet)
            HudPill("💎 $gems +", NeonCyan, onOpenWallet)
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                HudPill("⚡ $lives", NeonGreen, onOpenWallet)
                HudPill("🔔", NeonCyan, onOpenNotifications)
            }
        }
        }
    }
}

@Composable
private fun HudPill(label: String, textColor: Color, onClick: () -> Unit) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = Color.White.copy(alpha = 0.10f),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.25f)),
        modifier = Modifier.clickable { onClick() },
    ) {
        Text(
            text = label,
            color = textColor,
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
        )
    }
}

/**
 * 2027 AAA Native Android Home Screen:
 * - Season Hero Quest Banner
 * - All 6 Main Navigation Cards (Home, Crossword, Games 10, Lobby, Ranks, Wallet)
 * - Level Chain Grid (Completed ✓ 🚩, Open ▶ PLAY, Locked 🔒 with toast, 100th 🏆 Trophy)
 * - Live Last-1-Hour Masked Winners & Network Referral Rooms
 */
@Composable
fun AndroidHomeDashboardScreen(
    onNavigate: (String) -> Unit,
) {
    val currentStage = ArenaNetworkClient.currentStage
    var lockedToast by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(start = 14.dp, end = 14.dp, top = 84.dp, bottom = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Season Hero Banner
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(18.dp),
            border = BorderStroke(1.5.dp, NeonCyan.copy(alpha = 0.5f)),
            colors = CardDefaults.cardColors(containerColor = NeonSurface),
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("SEASON 1 • STAGE $currentStage / 10,000", color = NeonCyan, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("LEGENDARY WORD QUEST", color = TextPrimary, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
                Button(
                    onClick = { onNavigate("crossword") },
                    colors = ButtonDefaults.buttonColors(containerColor = NeonGold),
                ) {
                    Text("PLAY NOW →", color = NeonDeepBg, fontWeight = FontWeight.ExtraBold)
                }
            }
        }

        // All 6 Main Navigation Cards (2x3 Grid)
        val mainCards = listOf(
            Triple("🏠 HOME", "Level Chain & Hub", Pair("home", Color(0xFF2563EB))),
            Triple("🎨 CROSSWORD", "20+ Picture Boards", Pair("crossword", Color(0xFFD97706))),
            Triple("🎮 GAMES (10)", "Chain • Rush • More", Pair("games", NeonPurple)),
            Triple("👑 LOBBY", "3–10 & 1v1 Arena", Pair("lobby", Color(0xFF1D4ED8))),
            Triple("🏆 RANKS", "Live Leaderboard", Pair("ranks", Color(0xFFB45309))),
            Triple("🎁 WALLET", "Coins • Gems • Lives", Pair("wallet", Color(0xFF15803D))),
        )
        mainCards.chunked(2).forEach { rowItems ->
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                rowItems.forEach { (title, sub, meta) ->
                    Card(
                        modifier = Modifier.weight(1f).clickable { onNavigate(meta.first) },
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.5.dp, Color.White.copy(alpha = 0.25f)),
                        colors = CardDefaults.cardColors(containerColor = meta.second),
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(title, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
                            Text(sub, color = Color.White.copy(alpha = 0.88f), fontSize = 10.sp)
                        }
                    }
                }
            }
        }

        // Locked-Level Warning Toast
        if (lockedToast.isNotBlank()) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, NeonRed),
                colors = CardDefaults.cardColors(containerColor = NeonRed.copy(alpha = 0.18f)),
            ) {
                Text(lockedToast, color = Color(0xFFFFB0BC), fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(10.dp))
            }
        }

        // Compact Winding Snake / Road Level Map (Finger-Scrollable)
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, NeonCyan.copy(alpha = 0.35f)),
            colors = CardDefaults.cardColors(containerColor = NeonCardDark),
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                val maxLoadedStage = if (currentStage > 900) ((currentStage - 901) / 1000 + 2) * 1000 else 1000
                Text("LEVEL ROAD (1 → $maxLoadedStage • PLAY >${maxLoadedStage - 100} TO LOAD NEXT 1,000)", color = NeonCyan, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                val visibleSteps = (1..minOf(maxLoadedStage, 100)).toList()
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(126.dp)
                        .horizontalScroll(rememberScrollState()),
                ) {
                    val stepSpacingDp = 76.dp
                    val totalWidthDp = stepSpacingDp * visibleSteps.size + 40.dp
                    Box(modifier = Modifier.width(totalWidthDp).fillMaxHeight()) {
                        // Winding Neon Road Bed + Dashed Cyan Centerline
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val spacingPx = stepSpacingDp.toPx()
                            val topY = 34.dp.toPx()
                            val botY = 86.dp.toPx()
                            val path = Path()
                            visibleSteps.forEachIndexed { idx, _ ->
                                val x = 36.dp.toPx() + idx * spacingPx
                                val y = if (idx % 2 == 0) topY else botY
                                if (idx == 0) path.moveTo(x, y)
                                else {
                                    val prevX = 36.dp.toPx() + (idx - 1) * spacingPx
                                    val prevY = if ((idx - 1) % 2 == 0) topY else botY
                                    val midX = (prevX + x) / 2f
                                    path.cubicTo(midX, prevY, midX, y, x, y)
                                }
                            }
                            drawPath(path, Color(0xFF1E2952), style = Stroke(width = 16.dp.toPx()))
                            drawPath(
                                path,
                                NeonCyan.copy(alpha = 0.65f),
                                style = Stroke(
                                    width = 3.dp.toPx(),
                                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(16f, 14f), 0f),
                                ),
                            )
                        }

                        // Compact Stepping Stone Nodes
                        visibleSteps.forEachIndexed { idx, step ->
                            val isDone = step < currentStage
                            val isOpen = step == currentStage
                            val xOffset = 14.dp + stepSpacingDp * idx
                            val yOffset = if (idx % 2 == 0) 10.dp else 60.dp

                            Column(
                                modifier = Modifier
                                    .offset(x = xOffset, y = yOffset)
                                    .clickable {
                                        if (isOpen) {
                                            lockedToast = ""
                                            onNavigate("games")
                                        } else if (!isDone) {
                                            lockedToast = "🔒 Level $step is locked! Finish your current open Level $currentStage first."
                                        }
                                    },
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Surface(
                                    shape = CircleShape,
                                    color = if (isOpen) NeonGold else if (isDone) NeonGreen else NeonSurface,
                                    border = BorderStroke(2.dp, if (isOpen) Color.White else if (isDone) NeonCyan else TextMuted.copy(alpha = 0.4f)),
                                    modifier = Modifier.size(36.dp),
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Text(
                                            if (isDone) "🚩" else if (isOpen) "▶" else "🔒",
                                            fontSize = 14.sp,
                                            color = if (isOpen) NeonDeepBg else Color.White,
                                        )
                                    }
                                }
                                Text("L$step", color = if (isOpen) NeonGold else TextMuted, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }

        // Live Last 1 Hour Winners & Referral Squad Summary
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, NeonGold.copy(alpha = 0.35f)),
            colors = CardDefaults.cardColors(containerColor = NeonCardDark),
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("🏆 LIVE WINNERS — LAST 1 HOUR (MASKED IDs)", color = NeonGold, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("No****e (USR-***8C2D) • 1v1 Pro Duel • +450 Coins", color = TextPrimary, fontSize = 12.sp)
                Text("Bl****c (USR-***4410) • Neon Arena • +270 Coins", color = TextMuted, fontSize = 12.sp)
            }
        }

        Spacer(Modifier.height(12.dp))
    }
}
