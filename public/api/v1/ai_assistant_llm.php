<?php
function ai_gemini_reply(PDO $pdo, int $userId, int $roleId, string $scope, string $message, int $technicianId): ?string {
    $key = getenv('GEMINI_API_KEY');
    if (!$key && isset($_ENV['GEMINI_API_KEY'])) $key = $_ENV['GEMINI_API_KEY'];
    if (!$key) return null;

    $contextParts = [];
    $ml = mb_strtolower($message, 'UTF-8');
    // Intent detection: technician-specific vs system-wide open work.
    $techIntent = ($scope === 'technician') || str_contains($ml, 'technician') || str_contains($ml, 'ช่าง') || str_contains($ml, 'สรุปงานของ');
    $openWorkIntent = ($scope === 'workload') || str_contains($ml, 'งานค้าง') || str_contains($ml, 'งานเปิด') || str_contains($ml, 'งานยัง') || str_contains($ml, 'งานที่ยัง') || str_contains($ml, 'สรุปงาน') || str_contains($ml, 'open') || str_contains($ml, 'work') || str_contains($ml, 'ค้าง') || str_contains($ml, 'overdue') || str_contains($ml, 'sla') || str_contains($ml, 'งาน');

    if ($techIntent) {
        $sum = ai_technician_summary($pdo, $technicianId);
        $contextParts[] = 'Technician #' . $technicianId . ' summary: open=' . $sum['open'] . ', overdue=' . $sum['overdue'];
        foreach ($sum['counts'] as $st => $c) $contextParts[] = $st . '=' . $c;
        foreach ($sum['recent'] as $r) {
            $contextParts[] = 'Recent WO #' . $r['id'] . ' ' . ($r['work_order_no'] ?? '') . ' status=' . ($r['status'] ?? '');
        }
    }
    if ($scope === 'workload' || $openWorkIntent) {
        if ($scope !== 'technician') {
            $sys = ai_system_open_stats($pdo);
            $contextParts[] = 'System open repairs count=' . $sys['open'] . ', overdue count=' . $sys['overdue'];
            $woLines = [];
            foreach ($sys['recent'] as $r) {
                $woLines[] = 'WO #' . $r['id'] . ' ' . ($r['work_order_no'] ?? '') . ' | ' . ($r['title'] ?? '') . ' | status=' . ($r['status'] ?? '') . ' | priority=' . ($r['priority'] ?? '') . ' | assigned_to=' . ($r['assigned_to'] ?? '');
            }
            $contextParts[] = 'Open work orders: ' . implode('; ', $woLines);
        }
    }
    $jobTypeIntent = ($scope === 'repair') || str_contains($ml, 'ประเภท') || str_contains($ml, 'job') || str_contains($ml, 'type') || str_contains($ml, 'แบบ') || str_contains($ml, 'category');
    if ($jobTypeIntent) {
        try {
            $st = $pdo->prepare("SELECT option_value, option_label, option_label_en, option_emoji FROM repair_options WHERE option_type = 'job_type' AND is_active = 1 ORDER BY sort_order ASC");
            $st->execute();
            $jobOpts = $st->fetchAll(PDO::FETCH_ASSOC);
            $jobCtx = [];
            foreach ($jobOpts as $o) {
                $jobCtx[] = $o['option_label'] . ' (' . $o['option_label_en'] . ')' . ($o['option_emoji'] ? ' ' . $o['option_emoji'] : '');
            }
            $contextParts[] = 'Repair job types count=' . count($jobOpts) . ': ' . implode(', ', $jobCtx);
        } catch (Throwable $e) { /* ignore */ }
    }
    // System overview context — ให้ AI เห็นภาพรวมข้อมูลสำคัญของระบบ (ทุกกรณี)
    if ($scope !== 'technician') {
        $ov = ai_context_overview($pdo);
        $contextParts[] = 'System overview: open_repairs=' . $ov['open_repairs'] . ', overdue=' . $ov['overdue'];
        foreach ($ov['job_types'] as $o) { $contextParts[] = 'JobType: ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')'; }
        foreach ($ov['job_statuses'] as $o) { $contextParts[] = 'JobStatus: ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')'; }
        foreach ($ov['failure_codes'] as $o) { $contextParts[] = 'FailureCode: ' . $o['code'] . ' ' . ($o['name'] ?? '') . ' ' . ($o['description'] ?? ''); }
        foreach ($ov['spare_parts'] as $o) { $contextParts[] = 'SparePart: ' . $o['code'] . ' ' . ($o['name'] ?? '') . ' stock=' . ($o['stock_qty'] ?? ''); }
        foreach (['maintenance_requests', 'asset_registry', 'pm_am_plans'] as $mk) {
            if (isset($ov[$mk])) { $contextParts[] = $mk . '=' . $ov[$mk]; }
        }
    }

    $system = "You are an AI assistant for a CMMS (maintenance management system). "
        . "Answer in Thai. Be helpful, concise, and practical. "
        . "Answer strictly from the provided context data. "
        . "When the user asks for a count of open work orders, use the exact numbers from the context. "
        . "Do not invent numbers or statuses that are not present in the context. "
        . "Scope=" . $scope . ". "
        . implode('; ', $contextParts);

    $url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' . urlencode($key);
    $payload = [
        'contents' => [
            ['role' => 'user', 'parts' => [['text' => $system . "\n\nUser question: " . $message]]],
        ],
        'generationConfig' => ['temperature' => 0.7, 'maxOutputTokens' => 1024],
    ];
    $ch = curl_init($url);
    if ($ch === false) return null;
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload, JSON_UNESCAPED_UNICODE));
    curl_setopt($ch, CURLOPT_TIMEOUT, 30);
    $resp = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    if ($resp === false || $code !== 200 || $err !== '') return null;
    $json = json_decode($resp, true);
    $text = $json['candidates'][0]['content']['parts'][0]['text'] ?? null;
    return is_string($text) ? trim($text) : null;
}

function ai_stream(string $text): void {
    while (ob_get_level() > 0) {
        ob_end_flush();
    }
    ob_implicit_flush(true);

    header('Content-Type: text/event-stream; charset=utf-8');
    header('Cache-Control: no-cache, no-transform');
    header('Connection: keep-alive');
    header('X-Accel-Buffering: no');

    $chunks = preg_split('/(\s+)/u', $text, -1, PREG_SPLIT_DELIM_CAPTURE);
    if ($chunks === false) $chunks = [$text];
    $buffer = '';
    foreach ($chunks as $chunk) {
        $buffer .= $chunk;
        if (mb_strlen($buffer, 'UTF-8') >= 24) {
            $payload = json_encode(['delta' => $buffer], JSON_UNESCAPED_UNICODE);
            echo "data: " . $payload . "\n\n";
            if (function_exists('flush')) flush();
            $buffer = '';
            usleep(30000);
        }
    }
    if ($buffer !== '') {
        $payload = json_encode(['delta' => $buffer], JSON_UNESCAPED_UNICODE);
        echo "data: " . $payload . "\n\n";
        if (function_exists('flush')) flush();
    }
    echo "data: " . json_encode(['done' => true], JSON_UNESCAPED_UNICODE) . "\n\n";
    if (function_exists('flush')) flush();
}

