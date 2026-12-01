<?php
/**
 * ai_settings.php — AI policy settings for the local assistant.
 *
 * These are non-provider settings only. Provider URLs, keys, and model names
 * are deliberately absent: the assistant runs locally and deterministically.
 * The existing admin-only settings API is the only writer for these keys.
 */

const AI_SETTING_RATE_LIMIT_PER_MIN = 'ai_rate_limit_per_min';
const AI_DEFAULT_RATE_LIMIT_PER_MIN = 30;

function ai_rate_limit_per_min(PDO $pdo): int
{
    try {
        $st = $pdo->prepare('SELECT setting_value FROM settings WHERE setting_key = ? LIMIT 1');
        $st->execute([AI_SETTING_RATE_LIMIT_PER_MIN]);
        $stored = $st->fetchColumn();
    } catch (Throwable $e) {
        return AI_DEFAULT_RATE_LIMIT_PER_MIN;
    }

    if ($stored === false || $stored === null) return AI_DEFAULT_RATE_LIMIT_PER_MIN;
    $raw = trim((string)$stored);
    if ($raw === '' || !ctype_digit($raw)) return AI_DEFAULT_RATE_LIMIT_PER_MIN;
    return max(1, min(600, (int)$raw));
}
