/**
 * write-build-info.mjs — writes public/build-info.json before `next build`
 *
 * Lets production be traced to an exact commit: GET /build-info.json on the
 * running app returns the SHA (plus branch/subject/time) this build came from.
 *
 * Sources, in order:
 *   1. BUILD_COMMIT_SHA env (set by CI/deploy when .git is unavailable)
 *   2. `git rev-parse HEAD` in the repo containing this app
 * Unknown values are "unknown" — the file is always written so a stale copy
 * from an earlier build can never be served.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, "..");
const outFile = resolve(appRoot, "public", "build-info.json");

function git(args) {
  try {
    return execFileSync("git", args, {
      cwd: appRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

const sha = process.env.BUILD_COMMIT_SHA?.trim() || git(["rev-parse", "HEAD"]) || "unknown";
const branch =
  process.env.BUILD_COMMIT_REF?.trim() || git(["rev-parse", "--abbrev-ref", "HEAD"]) || "unknown";
const subject =
  process.env.BUILD_COMMIT_SUBJECT?.trim() || git(["log", "-1", "--pretty=%s"]) || "unknown";
// dirty = ไฟล์ที่ยังไม่ commit ตอน build → SHA อย่างเดียวไม่พอระบุโค้ดจริง
const dirty = process.env.BUILD_COMMIT_SHA?.trim() ? false : git(["status", "--porcelain"]) !== "";

const info = {
  commit: sha,
  shortCommit: sha === "unknown" ? "unknown" : sha.slice(0, 12),
  branch,
  subject,
  dirty,
  builtAt: new Date().toISOString(),
  source: process.env.BUILD_COMMIT_SHA?.trim() ? "env" : "git",
};

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${JSON.stringify(info, null, 2)}\n`, "utf8");
console.log(`[build-info] ${info.shortCommit} (${info.branch}) -> public/build-info.json`);
