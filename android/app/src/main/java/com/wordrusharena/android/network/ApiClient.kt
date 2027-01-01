package com.wordrusharena.android.network

import android.content.Context
import android.content.SharedPreferences
import io.socket.client.IO
import io.socket.client.Socket
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

/**
 * Complete Android REST + Socket.IO client synced with the NestJS backend (/api/v1).
 * On Android Emulator, 10.0.2.2 maps to host machine localhost:3000.
 */
object ArenaNetworkClient {
    const val BASE_URL = "http://10.0.2.2:3000"
    const val API_BASE = "$BASE_URL/api/v1"

    private val httpClient = OkHttpClient()
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()
    private var prefs: SharedPreferences? = null
    var accessToken: String? = null
    var currentUsername: String = "Player"
    var currentCoins: Int = 100
    var currentGems: Int = 50
    var currentLives: Int = 5
    var currentLevel: Int = 1
    var currentStage: Int = 1
    var currentTrophies: Int = 0
    var mustChangePassword: Boolean = false

    /** Persist login session securely in MODE_PRIVATE SharedPreferences until explicit logout */
    fun initSessionStorage(context: Context) {
        prefs = context.applicationContext.getSharedPreferences("zypword_secure_session", Context.MODE_PRIVATE)
        accessToken = prefs?.getString("access_token", null)
        currentUsername = prefs?.getString("username", "Player") ?: "Player"
    }

    fun persistSession() {
        prefs?.edit()
            ?.putString("access_token", accessToken)
            ?.putString("username", currentUsername)
            ?.apply()
    }

    fun clearSession() {
        accessToken = null
        prefs?.edit()?.clear()?.apply()
    }

    private fun buildRequest(path: String, method: String = "GET", payload: JSONObject? = null): Request {
        val builder = Request.Builder().url("$API_BASE$path")
        accessToken?.let { builder.header("Authorization", "Bearer $it") }
        when (method) {
            "POST" -> builder.post((payload ?: JSONObject()).toString().toRequestBody(jsonMedia))
            "PATCH" -> builder.patch((payload ?: JSONObject()).toString().toRequestBody(jsonMedia))
            else -> builder.get()
        }
        return builder.build()
    }

    private fun executeJson(req: Request): JSONObject {
        httpClient.newCall(req).execute().use { res ->
            val body = res.body?.string().orEmpty()
            return if (body.startsWith("[")) JSONObject().put("items", JSONArray(body))
            else if (body.isNotBlank()) JSONObject(body)
            else JSONObject()
        }
    }

    // --- Authentication (Registered Pro Players Only — No Guest Mode) ---
    fun login(emailOrUsername: String, password: String): JSONObject {
        val res = executeJson(
            buildRequest(
                "/auth/login",
                "POST",
                JSONObject().put("emailOrUsername", emailOrUsername).put("password", password),
            ),
        )
        applyAuthResult(res)
        return res
    }

    fun register(username: String, email: String, password: String, referralCode: String = ""): JSONObject {
        val payload = JSONObject()
            .put("username", username)
            .put("email", email)
            .put("password", password)
        if (referralCode.isNotBlank()) payload.put("referralCode", referralCode.uppercase())
        val res = executeJson(buildRequest("/auth/register", "POST", payload))
        applyAuthResult(res)
        return res
    }

    fun forgotPassword(email: String): JSONObject =
        executeJson(buildRequest("/auth/forgot-password", "POST", JSONObject().put("email", email)))

    fun updatePassword(newPassword: String): JSONObject {
        val res = executeJson(buildRequest("/auth/update-password", "POST", JSONObject().put("newPassword", newPassword)))
        if (res.optBoolean("updated", false)) mustChangePassword = false
        return res
    }

    private fun applyAuthResult(res: JSONObject) {
        if (res.has("accessToken")) {
            accessToken = res.getString("accessToken")
            val u = res.optJSONObject("user")
            if (u != null) {
                currentUsername = u.optString("username", "Player")
                currentCoins = u.optInt("coinBalance", 100)
                currentGems = u.optInt("gemBalance", 50)
                currentLives = u.optInt("playChances", 5)
                currentLevel = u.optInt("level", 1)
                mustChangePassword = u.optBoolean("mustChangePassword", false)
            }
        }
    }

    // --- 10,000-Level Stage Chain, Winners & Referral Rooms ---
    fun getStageMap(): JSONObject = executeJson(buildRequest("/stages/map"))
    fun getCurrentStage(): JSONObject = executeJson(buildRequest("/stages/current"))
    fun solveStage(answer: String): JSONObject =
        executeJson(buildRequest("/stages/solve", "POST", JSONObject().put("answer", answer)))

    fun getRecentWinners(): JSONObject = executeJson(buildRequest("/leaderboard/recent-winners"))
    fun getDailyLeaderboard(): JSONObject = executeJson(buildRequest("/leaderboard/daily"))
    fun getReferralRooms(): JSONObject = executeJson(buildRequest("/referrals/rooms"))

    // --- Automatic Picture Crossword ---
    fun getCrosswordLevel(level: Int): JSONObject = executeJson(buildRequest("/crossword/level/$level"))
    fun getCrosswordLobbies(): JSONObject = executeJson(buildRequest("/crossword/lobbies"))
    fun getCrosswordHint(puzzleId: String, type: String, wordId: String? = null): JSONObject {
        val payload = JSONObject().put("type", type)
        if (wordId != null) payload.put("wordId", wordId)
        return executeJson(buildRequest("/crossword/$puzzleId/hint", "POST", payload))
    }

    // --- Pro Wallet (Coins ₹1=10C, Unlimited Gems, Daily 5 Lives, 10 Gems=+1 Life, 5000C Withdraw) ---
    fun getWallet(): JSONObject = executeJson(buildRequest("/wallet"))
    fun purchaseCoins(amountInr: Int): JSONObject =
        executeJson(buildRequest("/wallet/purchase-coins", "POST", JSONObject().put("amountInr", amountInr)))
    fun purchaseGems(packId: String): JSONObject =
        executeJson(buildRequest("/wallet/purchase-gems", "POST", JSONObject().put("packId", packId)))
    fun buyLifeWithGems(option: String = "gems_1"): JSONObject =
        executeJson(buildRequest("/wallet/buy-chances", "POST", JSONObject().put("option", option)))
    fun convertCurrency(direction: String, units: Int = 1): JSONObject =
        executeJson(buildRequest("/wallet/convert", "POST", JSONObject().put("direction", direction).put("units", units)))
    fun requestWithdrawal(coins: Int, payoutDestination: String): JSONObject =
        executeJson(buildRequest("/wallet/withdraw", "POST", JSONObject().put("coins", coins).put("payoutDestination", payoutDestination)))

    // --- Live Multiplayer Rooms & Socket.IO ---
    fun listOpenLobbies(): JSONObject = executeJson(buildRequest("/matches"))
    fun leaveRoom(roomCode: String): JSONObject =
        executeJson(buildRequest("/matches/$roomCode/leave", "POST"))

    fun connectSocket(): Socket {
        val opts = IO.Options.builder()
            .setAuth(mapOf("token" to (accessToken ?: "")))
            .build()
        return IO.socket(BASE_URL, opts).apply { connect() }
    }
}
