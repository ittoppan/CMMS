<?php
/**
 * rate_limit.php — small fixed-window rate limiter backed by MySQL.
 *
 * Used by the AI endpoint before it does any work. The limiter fails closed
 * when the backing table is unavailable so a broken database cannot silently
 * turn into unlimited AI usage.
 */

/**
 * Count one request in the current one-minute window.
 *
 * @return array{ok:bool,count?:int,limit?:int,retry_after?:int,error?:string}
 */
function rate_limit_check(PDO $pdo, string $key, int $limit): array
{
    $limit = max(1, $limit);
    $windowSeconds = 60;
    $now = time();
    $windowStart = gmdate('Y-m-d H:i:s', $now - ($now % $windowSeconds));
    $retryAfter = max(1, $windowSeconds - ($now % $windowSeconds));
    $hashedKey = hash('sha256', $key);

    try {
        $st = $pdo->prepare(
            'INSERT INTO app_rate_limits (scope_key, window_start, event_count)
             VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE event_count = event_count + 1'
        );
        $st->execute([$hashedKey, $windowStart]);

        $q = $pdo->prepare('SELECT event_count FROM app_rate_limits WHERE scope_key = ? AND window_start = ?');
        $q->execute([$hashedKey, $windowStart]);
        $count = (int)$q->fetchColumn();

        return [
            'ok' => $count <= $limit,
            'count' => $count,
            'limit' => $limit,
            'retry_after' => $retryAfter,
        ];
    } catch (Throwable $e) {
        error_log('[rate_limit] unavailable: ' . $e->getMessage());
        return [
            'ok' => false,
            'error' => 'RATE_LIMIT_UNAVAILABLE',
            'retry_after' => $windowSeconds,
        ];
    }
}
