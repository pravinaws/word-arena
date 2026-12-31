package com.wordrusharena.android.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wordrusharena.android.network.ArenaNetworkClient
import com.wordrusharena.android.ui.theme.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * 3-Second Animated Splash Screen:
 * Game Overview + Word Character Swapping Animation + Loading Game 0% -> 100%.
 */
@Composable
fun WordRushSplashScreen(onFinished: () -> Unit) {
    var letters by remember { mutableStateOf(listOf("W", "O", "R", "D", "R", "U", "S", "H")) }
    var progress by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(Unit) {
        val steps = 10
        for (i in 1..steps) {
            delay(300L)
            progress = i.toFloat() / steps.toFloat()
            val next = letters.toMutableList()
            val a = i % 4
            val b = (a + 1) % 4
            val c = 4 + (i % 4)
            val d = 4 + ((i + 1) % 4)
            next[a] = next[b].also { next[b] = next[a] }
            next[c] = next[d].also { next[d] = next[c] }
            letters = next
        }
        onFinished()
    }

    Surface(modifier = Modifier.fillMaxSize(), color = NeonDeepBg) {
        Box(modifier = Modifier.fillMaxSize()) {
            // Animated Rising Coins & Gems in Splash Screen
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .align(Alignment.BottomCenter)
                    .padding(bottom = ((progress * 240f) + 24f).dp, start = 24.dp, end = 24.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                listOf("🪙", "💎", "🪙", "✨", "🪙", "💎", "🪙").forEach { icon ->
                    Text(icon, fontSize = 20.sp)
                }
            }
            Column(
                modifier = Modifier.fillMaxSize().padding(28.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
            Text("WORD RUSH ARENA", color = NeonCyan, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(6.dp))
            Text(
                "2–10 Player Neon Word Battles • 10,000 Levels • Picture Crosswords",
                color = TextMuted,
                fontSize = 12.sp,
            )
            Spacer(Modifier.height(26.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                letters.take(4).forEach { ch ->
                    Card(
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.5.dp, NeonCyan),
                        colors = CardDefaults.cardColors(containerColor = NeonSurface),
                    ) {
                        Box(Modifier.size(50.dp), contentAlignment = Alignment.Center) {
                            Text(ch, color = NeonMagenta, fontSize = 22.sp, fontWeight = FontWeight.Black)
                        }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                letters.drop(4).forEach { ch ->
                    Card(
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.5.dp, NeonPurple),
                        colors = CardDefaults.cardColors(containerColor = NeonSurface),
                    ) {
                        Box(Modifier.size(50.dp), contentAlignment = Alignment.Center) {
                            Text(ch, color = NeonGold, fontSize = 22.sp, fontWeight = FontWeight.Black)
                        }
                    }
                }
            }

            Spacer(Modifier.height(34.dp))
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier.fillMaxWidth().height(8.dp),
                color = NeonCyan,
                trackColor = NeonSurface,
            )
            Spacer(Modifier.height(10.dp))
            Text("Loading Game... ${(progress * 100).toInt()}%", color = NeonGold, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

/**
 * Players-Only Auth Screen (No Guest Mode, No Admin Login):
 * - Default Login screen with Password Show/Hide + Forgot Password link
 * - Bottom Register button (+100 Coins & 5 Daily Free Lives)
 * - Forgot Password (1-hr temporary password) & Set Custom Password flow
 */
@Composable
fun WordRushAuthScreen(onAuthSuccess: (mustChangePassword: Boolean) -> Unit) {
    var mode by remember { mutableStateOf("login") } // login | register | forgot
    var username by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var referralCode by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Surface(modifier = Modifier.fillMaxSize(), color = NeonDeepBg) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("WORD RUSH ARENA", color = NeonCyan, fontSize = 25.sp, fontWeight = FontWeight.ExtraBold)
            Text(
                when (mode) {
                    "register" -> "Create Pro Account (+100 Coins & 5 Daily Lives)"
                    "forgot" -> "Enter registered email for 1-hr temporary password"
                    else -> "Sign in with your Pro Player account"
                },
                color = TextMuted,
                fontSize = 12.sp,
            )
            Spacer(Modifier.height(20.dp))

            if (mode == "register") {
                OutlinedTextField(
                    value = username,
                    onValueChange = { username = it },
                    label = { Text("Player Username") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )
                Spacer(Modifier.height(10.dp))
            }

            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text(if (mode == "login") "Email or Username" else "Email Address") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )

            if (mode != "forgot") {
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Password") },
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    trailingIcon = {
                        TextButton(onClick = { showPassword = !showPassword }) {
                            Text(if (showPassword) "HIDE" else "SHOW", color = NeonCyan, fontSize = 11.sp)
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )
            }

            if (mode == "register") {
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = confirmPassword,
                    onValueChange = { confirmPassword = it },
                    label = { Text("Confirm Password") },
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = referralCode,
                    onValueChange = { referralCode = it.uppercase() },
                    label = { Text("Referral Code (Optional)") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )
            }

            if (mode == "login") {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
                    TextButton(onClick = { mode = "forgot"; message = "" }) {
                        Text("Forgot Password?", color = NeonCyan, fontSize = 12.sp)
                    }
                }
            }

            if (message.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(message, color = NeonGold, fontSize = 12.sp)
            }

            Spacer(Modifier.height(14.dp))
            Button(
                enabled = !busy,
                onClick = {
                    if (mode == "register" && password != confirmPassword) {
                        message = "Passwords do not match"
                        return@Button
                    }
                    busy = true
                    message = ""
                    scope.launch {
                        try {
                            val res = withContext(Dispatchers.IO) {
                                when (mode) {
                                    "register" -> ArenaNetworkClient.register(username, email, password, referralCode)
                                    "forgot" -> ArenaNetworkClient.forgotPassword(email)
                                    else -> ArenaNetworkClient.login(email, password)
                                }
                            }
                            if (mode == "forgot") {
                                val temp = res.optJSONObject("devEmailPreview")?.optString("tempPassword").orEmpty()
                                message = res.optString("message", "Temporary password sent!") +
                                    if (temp.isNotBlank()) " Temp: $temp" else ""
                            } else if (res.has("accessToken")) {
                                onAuthSuccess(ArenaNetworkClient.mustChangePassword)
                            } else {
                                message = res.optString("message", "Authentication failed")
                            }
                        } catch (e: Exception) {
                            message = e.message ?: "Connection error"
                        } finally {
                            busy = false
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = NeonPurple),
            ) {
                Text(
                    when (mode) {
                        "register" -> "REGISTER (+100 COINS)"
                        "forgot" -> "SEND RESET LINK & TEMP PASSWORD"
                        else -> "SIGN IN & PLAY"
                    },
                    fontWeight = FontWeight.Bold,
                )
            }

            Spacer(Modifier.height(18.dp))
            HorizontalDivider(color = NeonSurface)
            Spacer(Modifier.height(10.dp))

            OutlinedButton(
                onClick = {
                    mode = if (mode == "login") "register" else "login"
                    message = ""
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    if (mode == "login") "New Player? Register Here" else "Back to Sign In",
                    color = NeonCyan,
                )
            }
        }
    }
}

@Composable
fun WordRushUpdatePasswordScreen(onUpdated: () -> Unit) {
    var newPass by remember { mutableStateOf("") }
    var confirmPass by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    Surface(modifier = Modifier.fillMaxSize(), color = NeonDeepBg) {
        Column(
            modifier = Modifier.fillMaxSize().padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("SET CUSTOM PASSWORD", color = NeonCyan, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(8.dp))
            Text("Update your temporary password to continue playing.", color = TextMuted, fontSize = 12.sp)
            Spacer(Modifier.height(18.dp))
            OutlinedTextField(
                value = newPass,
                onValueChange = { newPass = it },
                label = { Text("New Custom Password") },
                visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = confirmPass,
                onValueChange = { confirmPass = it },
                label = { Text("Confirm Custom Password") },
                visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )
            if (error.isNotBlank()) {
                Spacer(Modifier.height(8.dp))
                Text(error, color = NeonRed, fontSize = 12.sp)
            }
            Spacer(Modifier.height(16.dp))
            Button(
                onClick = {
                    if (newPass.length < 6 || newPass != confirmPass) {
                        error = "Passwords must match (min 6 characters)"
                        return@Button
                    }
                    scope.launch {
                        withContext(Dispatchers.IO) { ArenaNetworkClient.updatePassword(newPass) }
                        onUpdated()
                    }
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = NeonGold),
            ) {
                Text("UPDATE PASSWORD & CONTINUE →", color = NeonDeepBg, fontWeight = FontWeight.Bold)
            }
        }
    }
}
