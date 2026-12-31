package com.wordrusharena.android.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// 2027 AAA Master Palette
val NeonDeepBg = Color(0xFF090B1A)
val NeonSurface = Color(0xFF161C3A)
val NeonCardDark = Color(0xFF121833)
val NeonPurple = Color(0xFF773BFF)
val NeonCyan = Color(0xFF36E5FF)
val NeonMagenta = Color(0xFFFF2E97)
val NeonGold = Color(0xFFFFCA57)
val NeonGreen = Color(0xFF29E68C)
val NeonRed = Color(0xFFFF5268)
val TextPrimary = Color(0xFFF2F6FF)
val TextMuted = Color(0xFF98A7CD)

private val NeonDarkColors = darkColorScheme(
    primary = NeonCyan,
    secondary = NeonPurple,
    tertiary = NeonGold,
    background = NeonDeepBg,
    surface = NeonSurface,
    error = NeonRed,
    onPrimary = NeonDeepBg,
    onBackground = TextPrimary,
    onSurface = TextPrimary,
)

@Composable
fun WordRushTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = NeonDarkColors,
        content = content,
    )
}
