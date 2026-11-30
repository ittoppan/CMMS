<?php
// E2E: transient admin for the AndonLamp a11y spec (read-only pages).
// usage: php andon-a11y-fixture.php up <username> <password>
//        php andon-a11y-fixture.php down <username>
require_once __DIR__ . '/../../../../src/config/db.php';
$pdo = getDb();
$cmd = $argv[1] ?? '';
$user = $argv[2] ?? 'e2e_andon_a11y';
$email = 'e2e_andon_a11y@cmms.local';

if ($cmd === 'up') {
    $pw = $argv[3] ?? 'x';
    $pdo->prepare('DELETE FROM users WHERE username = ? OR email = ?')->execute([$user, $email]);
    $hash = password_hash($pw, PASSWORD_BCRYPT);
    $pdo->prepare("INSERT INTO users (role_id, role, username, email, password, full_name, is_active, must_change_password) VALUES (1,'admin',?,?,?,'E2E Andon A11y',1,0)")
        ->execute([$user, $email, $hash]);
    echo "up:$user";
} elseif ($cmd === 'down') {
    $st = $pdo->prepare('DELETE FROM users WHERE username = ? OR email = ?');
    $st->execute([$user, $email]);
    echo 'user_deleted:' . $st->rowCount();
}
