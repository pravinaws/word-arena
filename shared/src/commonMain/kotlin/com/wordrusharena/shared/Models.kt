package com.wordrusharena.shared.model

import kotlinx.serialization.Serializable

@Serializable
data class PlayerSummary(
    val userId: String,
    val username: String,
    val displayName: String,
    val level: Int,
    val xp: Int,
    val coinBalance: Int,
    val referralCode: String,
)

@Serializable
data class ArenaQuestionPayload(
    val roomCode: String,
    val round: Int,
    val totalRounds: Int,
    val puzzleId: String,
    val scrambledLetters: String,
    val letterCount: Int,
    val hint: String,
    val category: String,
    val durationSec: Int,
)

@Serializable
data class ScoreboardEntry(
    val rank: Int,
    val userId: String,
    val username: String,
    val displayName: String,
    val score: Int,
    val correctAnswers: Int,
    val currentStreak: Int,
    val connectionStatus: String,
)

object ClientWordHelper {
    /**
     * Client-side normalization only. Final answer validation, scoring,
     * timers, and virtual coin rewards remain strictly server-authoritative.
     */
    fun normalizeInput(raw: String): String =
        raw.trim().uppercase().filter { it in 'A'..'Z' }

    fun isSubmissionReady(input: String, expectedLength: Int): Boolean =
        normalizeInput(input).length == expectedLength
}
