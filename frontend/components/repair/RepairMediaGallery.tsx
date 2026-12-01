"use client";

import { useEffect, useState } from "react";
import { FileText, VideoOff } from "lucide-react";
import { assetUrl } from "@/lib/utils";
import { cn } from "@/lib/cn";

type MediaPaths = string | string[] | null | undefined;

export interface RepairMediaGalleryProps {
  beforePaths?: MediaPaths;
  afterPaths?: MediaPaths;
  videoPath?: string | null;
  attachmentPaths?: MediaPaths;
  beforeLabel?: string;
  afterLabel?: string;
  /** ข้อความเมื่อไม่มีสื่อใด ๆ — ไม่ส่ง = ไม่แสดงอะไร */
  emptyText?: string;
  className?: string;
}

function splitMediaPaths(value: MediaPaths): string[] {
  if (Array.isArray(value)) {
    return value.map((path) => String(path ?? "").trim()).filter(Boolean);
  }
  return String(value ?? "")
    .split("|")
    .map((path) => path.trim())
    .filter(Boolean);
}

function isVideoPath(path: string): boolean {
  return /^data:video\//i.test(path) || /\.(mp4|m4v|mov|ogv|webm)(?:[?#].*)?$/i.test(path);
}

function EvidenceSide({
  label,
  paths,
  emptyText,
}: {
  label: string;
  paths: string[];
  emptyText: string;
}) {
  const [first, ...rest] = paths;
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted/20">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        {paths.length > 0 && (
          <span className="text-[11px] text-muted-foreground">{paths.length} รูป</span>
        )}
      </div>
      {first ? (
        <a
          href={assetUrl(first)}
          target="_blank"
          rel="noreferrer"
          aria-label={`เปิด${label} 1 ขนาดเต็ม`}
          className="block aspect-[4/3] overflow-hidden bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
        >
          <img
            loading="lazy"
            decoding="async"
            src={assetUrl(first)}
            alt={`${label} 1`}
            className="cmms-img-fill"
          />
        </a>
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center p-4 text-center text-xs text-muted-foreground">
          {emptyText}
        </div>
      )}
      {rest.length > 0 && (
        <div className="grid grid-cols-4 gap-1.5 p-2">
          {rest.map((path, index) => (
            <a
              key={`${path}-${index}`}
              href={assetUrl(path)}
              target="_blank"
              rel="noreferrer"
              aria-label={`เปิด${label} ${index + 2} ขนาดเต็ม`}
              className="aspect-square overflow-hidden rounded-md border border-border bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
            >
              <img
                loading="lazy"
                decoding="async"
                src={assetUrl(path)}
                alt={`${label} ${index + 2}`}
                className="cmms-img-fill"
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * RepairMediaGallery — คลังสื่อหลักฐานของงานซ่อม (รูปก่อน/หลัง, ไฟล์แนบ, วิดีโอ)
 * ใช้บนหน้ารายละเอียดงานซ่อม
 */
export default function RepairMediaGallery({
  beforePaths,
  afterPaths,
  videoPath,
  attachmentPaths,
  beforeLabel = "ก่อนซ่อม",
  afterLabel = "หลังซ่อม",
  emptyText,
  className,
}: RepairMediaGalleryProps) {
  const before = splitMediaPaths(beforePaths);
  const after = splitMediaPaths(afterPaths);
  // ถ้าไม่ได้ส่ง afterPaths มาเลย (เช่น หน้า edit ที่จัดการรูปหลังซ่อมแยก) ไม่แสดงฝั่งหลังซ่อม
  // เพื่อไม่ให้เกิด placeholder ว่างที่ขัดกับ uploader ด้านล่าง
  const showAfterSide = afterPaths !== undefined;
  const attachments = splitMediaPaths(attachmentPaths);
  const rawVideo = String(videoPath ?? "").trim();
  const videoSrc = isVideoPath(rawVideo) ? assetUrl(rawVideo) : "";
  const hasComparison = before.length > 0 || after.length > 0;
  const hasAnything = hasComparison || attachments.length > 0 || rawVideo !== "";
  const [videoFailed, setVideoFailed] = useState(false);
  const showFallback = !videoSrc || videoFailed;
  const fallbackMessage = videoSrc ? "ไม่สามารถเล่นวิดีโอนี้ได้" : "ไฟล์วิดีโอไม่ถูกต้องหรือไม่รองรับ";

  useEffect(() => {
    setVideoFailed(false);
  }, [videoSrc]);

  if (!hasAnything) {
    return emptyText ? <p className="text-xs text-muted-foreground">{emptyText}</p> : null;
  }

  return (
    <div className={cn("space-y-3", className)}>
      {hasComparison && (
        <div className={cn("grid gap-3", showAfterSide && "sm:grid-cols-2")}>
          <EvidenceSide label={beforeLabel} paths={before} emptyText="ไม่มีรูปก่อนซ่อม" />
          {showAfterSide && (
            <EvidenceSide label={afterLabel} paths={after} emptyText="ยังไม่มีรูปหลังซ่อม" />
          )}
        </div>
      )}

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((path, index) => (
            <a
              key={`${path}-${index}`}
              href={assetUrl(path)}
              download
              target="_blank"
              rel="noreferrer"
              aria-label={`เปิดไฟล์แนบ ${index + 1}`}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              ไฟล์แนบ {index + 1}
            </a>
          ))}
        </div>
      )}

      {rawVideo && (
        <div className="rounded-lg border border-border p-2">
          <p className="mb-1 text-xs font-medium text-muted-foreground">วิดีโอจุดชำรุด</p>
          {showFallback ? (
            <div role="status" className="flex flex-wrap items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <VideoOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{fallbackMessage}</span>
              {videoSrc && (
                <a href={videoSrc} target="_blank" rel="noreferrer" className="shrink-0 font-semibold text-[var(--cmms-primary)] hover:underline">
                  เปิดไฟล์วิดีโอ
                </a>
              )}
            </div>
          ) : (
            <div className="flex justify-center overflow-hidden rounded bg-black">
              <video
                src={videoSrc}
                controls
                preload="metadata"
                playsInline
                aria-label="วิดีโอจุดชำรุด"
                className="block h-auto max-h-[60vh] w-auto max-w-full object-contain"
                onError={() => setVideoFailed(true)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
