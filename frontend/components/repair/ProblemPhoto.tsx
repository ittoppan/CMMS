"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

/**
 * ProblemPhoto — รูปปัญหา (ก่อนซ่อม) แบบ thumbnail + dialog พรีวิว
 *
 * ใช้ร่วมกันในตาราง /repair/assign และ /repair/tracking
 * (ข้อมูล photo_url / photo_count ถูกเติมมาจาก API แล้ว — src/helpers/repair_photos.php)
 */

export interface ProblemPhotoPreview {
  url: string;
  /** เลขใบงาน ใช้ทั้งใน accessible name และหัว dialog */
  label: string;
  count: number;
  /** หัวข้อ dialog/คำเรียก เช่น "รูปก่อนซ่อม" "รูปหลังซ่อม" (ค่าเริ่มต้น "รูปปัญหา") */
  title?: string;
}

export function ProblemPhotoThumb({
  url,
  label,
  count = 0,
  size = 48,
  noun = "รูปปัญหา",
  onOpen,
}: {
  url?: string | null;
  label: string;
  count?: number;
  /** ขนาดด้านยาว (px) — ค่าเริ่มต้น 48 */
  size?: number;
  /** คำเรียกของรูป เช่น "รูปก่อนซ่อม" / "รูปหลังซ่อม" — ค่าเริ่มต้น "รูปปัญหา" */
  noun?: string;
  onOpen: () => void;
}) {
  const [failed, setFailed] = useState(false);

  if (!url || failed) {
    return (
      <span
        role="img"
        aria-label={`ไม่มี${noun}ของ ${label}`}
        title={`ไม่มี${noun}`}
        className="flex items-center justify-center rounded-md border border-dashed border-[var(--cmms-border)] bg-[var(--cmms-bg-muted)]/40 text-[var(--cmms-text-muted)]"
        style={{ width: size, height: size }}
      >
        <ImageOff size={Math.max(14, Math.round(size * 0.33))} strokeWidth={1.75} aria-hidden="true" />
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-[var(--cmms-border)] bg-[var(--cmms-bg-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
      style={{ width: size, height: size }}
      aria-label={`ดู${noun}ของ ${label}${count > 1 ? ` (${count} รูป)` : ""}`}
    >
      {/* alt="" — accessible name มาจาก aria-label ของปุ่ม ไม่ให้อ่านซ้ำ */}
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105"
      />
      {count > 1 && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 right-0 rounded-tl-md bg-black/70 px-1 text-[10px] font-bold leading-4 text-white"
        >
          +{count - 1}
        </span>
      )}
    </button>
  );
}

export function ProblemPhotoDialog({
  preview,
  onClose,
}: {
  preview: ProblemPhotoPreview | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!preview}
      onClose={onClose}
      title={preview ? `${preview.title || "รูปปัญหา"} ${preview.label}` : "รูปปัญหา"}
      footer={
        <Button variant="outline" onClick={onClose}>
          ปิด
        </Button>
      }
    >
      {preview && (
        <div className="space-y-2">
          <a
            href={preview.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`เปิด${preview.title || "รูปปัญหา"}ของ ${preview.label} ขนาดเต็ม`}
            className="block overflow-hidden rounded-lg border border-[var(--cmms-border)] bg-[var(--cmms-bg-muted)]"
          >
            <img
              src={preview.url}
              alt={`${preview.title || "รูปปัญหา"}ของ ${preview.label}`}
              className="mx-auto max-h-[70vh] w-auto max-w-full object-contain"
            />
          </a>
          <p className="text-sm text-[var(--cmms-text-secondary)]">
            {preview.count > 1
              ? `มีรูปหลักฐานทั้งหมด ${preview.count} รูป — คลิกรูปเพื่อเปิดขนาดเต็มในแท็บใหม่`
              : "คลิกรูปเพื่อเปิดขนาดเต็มในแท็บใหม่"}
          </p>
        </div>
      )}
    </Dialog>
  );
}
