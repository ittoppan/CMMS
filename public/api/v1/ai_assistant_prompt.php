<?php
function ai_build_reply(PDO $pdo, string $scope, string $message, int $technicianId): string {
    $m = mb_strtolower($message, 'UTF-8');
    $lines = [];

    // Symptom diagnosis via the existing copilot service.
    if (str_contains($m, 'อาการ') || str_contains($m, 'วินิจฉัย') || str_contains($m, 'ซ่อม') || str_contains($m, 'มอเตอร์') || str_contains($m, 'ปั๊ม')) {
        $diag = AICopilotService::diagnoseSymptom($message);
        $lines[] = 'ผลวิเคราะห์อาการ: ' . ($diag['symptom'] ?? $message);
        $lines[] = '';
        $lines[] = 'สาเหตุที่เป็นไปได้:';
        foreach ($diag['causes'] ?? [] as $c) $lines[] = '- ' . $c;
        $lines[] = '';
        $lines[] = 'ขั้นตอนตรวจสอบ:';
        foreach ($diag['steps'] ?? [] as $s) $lines[] = '- ' . $s;
        $lines[] = '';
        $lines[] = 'อะไหล่ที่อาจต้องใช้:';
        foreach ($diag['spares'] ?? [] as $sp) {
            $lines[] = '- ' . ($sp['code'] ?? '') . ' ' . ($sp['name'] ?? '') . ' (' . ($sp['qty'] ?? '') . ')';
        }
    }

    // Intent detection: technician-specific summary vs system-wide open work.
    // (เดิม: ถ้าพูดว่า 'งานค้าง' หรือ 'สรุป' ได้ trigger ทั้งหมด → ตอบจาก technician summary ของ user เท่านั้น
    //   ทำให้คำถามเรื่องงานที่ยังไม่ปิดของระบบ (general scope) ตอบ "ไม่มีงาน" ได้ถูกต้องแบบกว้าง)
    $techIntent = ($scope === 'technician') || str_contains($m, 'technician') || str_contains($m, 'ช่าง') || str_contains($m, 'สรุปงานของ');
    $openWorkIntent = ($scope === 'workload') || str_contains($m, 'งานค้าง') || str_contains($m, 'งานเปิด') || str_contains($m, 'งานยัง') || str_contains($m, 'งานที่ยัง') || str_contains($m, 'สรุปงาน') || str_contains($m, 'open') || str_contains($m, 'work') || str_contains($m, 'ค้าง') || str_contains($m, 'overdue') || str_contains($m, 'sla') || str_contains($m, 'งาน');

    // Technician summary intent.
    if ($techIntent) {
        $sum = ai_technician_summary($pdo, $technicianId);
        $lines[] = '';
        $lines[] = 'สรุปงานของช่าง #' . $technicianId . ':';
        $lines[] = '- งานที่ยังไม่เสร็จ: ' . $sum['open'];
        $lines[] = '- งานเกิน SLA: ' . $sum['overdue'];
        foreach ($sum['counts'] as $status => $c) {
            $lines[] = "- $status: $c";
        }
        if (!empty($sum['recent'])) {
            $lines[] = '';
            $lines[] = 'งานล่าสุด:';
            foreach ($sum['recent'] as $r) {
                $lines[] = '- #' . $r['id'] . ' ' . ($r['work_order_no'] ?? '') . ' ' . ($r['title'] ?? '') . ' [' . ($r['status'] ?? '') . ']';
            }
        }
    }

    // System-wide open work context (general / workload scope) — ให้ AI รู้สถานะงานที่ยังไม่ปิดของระบบ
    if ($scope === 'workload' || $openWorkIntent) {
        if ($scope !== 'technician') {
            $sys = ai_system_open_stats($pdo);
            $lines[] = '';
            $lines[] = 'ภาพรวมระบบ: งานซ่อมที่ยังไม่ปิดอยู่ ' . $sys['open'] . ' รายการ (งานเกิน SLA: ' . $sys['overdue'] . ')';
            $shown = 0;
            foreach ($sys['recent'] as $r) {
                if ($shown >= 5) break;
                $lines[] = '- WO ' . ($r['work_order_no'] ?? '') . ' ' . ($r['title'] ?? '') . ' [' . ($r['status'] ?? '') . '] assigned_to=' . ($r['assigned_to'] ?? '');
                $shown++;
            }
        }
    }

    // Repair job types context (กำหนดใน /settings/repair-options)
    $jobTypeIntent = ($scope === 'repair') || str_contains($m, 'ประเภท') || str_contains($m, 'job') || str_contains($m, 'type') || str_contains($m, 'แบบ') || str_contains($m, 'category');
    if ($jobTypeIntent) {
        try {
            $st = $pdo->prepare("SELECT option_value, option_label, option_label_en, option_emoji FROM repair_options WHERE option_type = 'job_type' AND is_active = 1 ORDER BY sort_order ASC");
            $st->execute();
            $jobOpts = $st->fetchAll(PDO::FETCH_ASSOC);
            $lines[] = '';
            $lines[] = 'ประเภทงานซ่อม (Job Type) ที่มีในระบบ ' . count($jobOpts) . ' ประเภท:';
            foreach ($jobOpts as $o) {
                $lines[] = '- ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')' . ($o['option_emoji'] ? ' ' . $o['option_emoji'] : '');
            }
        } catch (Throwable $e) {
            // ignore
        }
    }

    if ($scope !== 'technician') {
        $ov = ai_context_overview($pdo);
        $lines[] = '';
        $lines[] = 'ภาพรวมระบบ: งานที่ยังไม่ปิดอยู่ ' . $ov['open_repairs'] . ' รายการ (เกิน SLA: ' . $ov['overdue'] . ')';
        foreach ($ov['job_types'] as $o) { $lines[] = '- ประเภทงาน: ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')'; }
        foreach ($ov['job_statuses'] as $o) { $lines[] = '- สถานะงาน: ' . $o['option_label'] . ' (' . $o['option_label_en'] . ')'; }
        foreach ($ov['failure_codes'] as $o) { $lines[] = '- รหัสความผิด: ' . $o['code'] . ' ' . ($o['name'] ?? '') . ' ' . ($o['description'] ?? ''); }
        foreach ($ov['spare_parts'] as $o) { $lines[] = '- อะไหล่: ' . $o['code'] . ' ' . ($o['name'] ?? '') . ' stock=' . ($o['stock_qty'] ?? ''); }
        foreach (['maintenance_requests', 'asset_registry', 'pm_am_plans'] as $mk) {
            if (isset($ov[$mk])) { $lines[] = '- ข้อมูลโมดูล ' . $mk . '=' . $ov[$mk]; }
        }
    }

    if ($scope === 'knowledge') {
        $lines[] = '';
        $lines[] = 'สำหรับค้นหาความรู้/บทความ ให้เปิดหน้า Knowledge Search เพื่อดูผลลัพธ์แบบละเอียด';
    }

    if (empty($lines)) {
        $lines[] = 'สวัสดีครับ ผมคือ AI Assistant สำหรับงานซ่อมบำรุง';
        $lines[] = 'คุณสามารถถามอาการเครื่องจักร, ขอสรุปงานของช่าง, หรือเลือก scope ด้านบนเพื่อจำกัดข้อมูลได้';
    }

    return implode("\n", $lines);
}

