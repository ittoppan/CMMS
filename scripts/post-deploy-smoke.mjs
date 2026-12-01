#!/usr/bin/env node
/**
 * post-deploy-smoke.mjs — ตรวจว่า CSS/JS chunks ของหน้าหลัก "โหลดได้จริง"
 *
 * ปัญหาที่ดัก: standalone deploy ลืม copy .next/static (หรือ static อยู่ใต้ distDir
 * คนละชื่อ) แล้ว server ตอบ 200 พร้อม HTML fallback ให้ URL ของ asset ทุกตัว —
 * การเช็คแค่ status 200 จึงผ่านทั้งที่หน้าเว็บไม่มี CSS/JS เลย
 *
 * วิธีตรวจ:
 *   1. โหลดหน้า /login และ /dashboard (ตาม redirect) — ต้องได้ HTML จริง
 *   2. ดึง URL ของ CSS/JS ใต้ /_next/static/ จาก HTML
 *   3. ยิงทุก asset (unique) — ต้อง 200, content-type ตรงชนิด, ขนาดสมเหตุสมผล,
 *      และเนื้อหาต้องไม่ใช่ HTML
 *
 * ใช้:
 *   node scripts/post-deploy-smoke.mjs --base http://localhost:3001
 *   node scripts/post-deploy-smoke.mjs --base https://cmms.example.com --json
 *
 * env: SMOKE_BASE_URL (ถ้าไม่ส่ง --base), SMOKE_TIMEOUT_MS (default 20000)
 * exit: 0 = ผ่านทั้งหมด, 1 = มีจุดที่ fail (เหมาะกับ post-deploy gate / monitoring)
 */

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}

const base = (argValue("--base", process.env.SMOKE_BASE_URL || "http://localhost:3001")).replace(/\/+$/, "");
const asJson = args.includes("--json");
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS || 20_000);
const pages = ["/login", "/dashboard", "/repair/edit"];

const MIN_BYTES = { css: 1024, js: 100 };
const failures = [];
const checked = [];
const assetPages = new Map(); // asset URL -> Set(page paths)

function fail(message) {
  failures.push(message);
}

function contentTypeOf(res) {
  return (res.headers.get("content-type") || "").toLowerCase();
}

async function fetchChecked(url) {
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { "cache-control": "no-cache", pragma: "no-cache" },
  });
  const body = await res.text();
  return { res, body };
}

function looksLikeHtml(body) {
  const head = body.slice(0, 200).trimStart().toLowerCase();
  return head.startsWith("<!doctype html") || head.startsWith("<html");
}

/** ดึง URL asset จาก HTML — เฉพาะ /_next/static/ (CSS + JS ของแอป) */
function extractAssets(html) {
  const assets = new Set();

  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const rel = (tag.match(/\brel=["']([^"']+)["']/i) || [])[1] || "";
    const as = (tag.match(/\bas=["']([^"']+)["']/i) || [])[1] || "";
    const href = (tag.match(/\bhref=["']([^"']+)["']/i) || [])[1];
    if (!href) continue;
    const isCss = /\bstylesheet\b/i.test(rel) || (/\bpreload\b/i.test(rel) && as.toLowerCase() === "style");
    if (isCss && href.includes("/_next/static/") && href.split("?")[0].endsWith(".css")) {
      assets.add(href.replace(/&amp;/g, "&"));
    }
  }

  for (const tag of html.match(/<script\b[^>]*>/gi) || []) {
    const src = (tag.match(/\bsrc=["']([^"']+)["']/i) || [])[1];
    if (src && src.includes("/_next/static/") && src.split("?")[0].endsWith(".js")) {
      assets.add(src.replace(/&amp;/g, "&"));
    }
  }

  return [...assets];
}

async function checkPage(path) {
  const pageUrl = `${base}${path}`;
  let pageHtml = "";
  try {
    const { res, body } = await fetchChecked(pageUrl);
    if (!res.ok) return fail(`${path}: HTML -> ${res.status} (ต้องได้ 200)`);
    if (!contentTypeOf(res).includes("text/html")) {
      return fail(`${path}: content-type = "${contentTypeOf(res) || "missing"}" ไม่ใช่ text/html`);
    }
    if (!looksLikeHtml(body)) return fail(`${path}: เนื้อหาไม่ใช่ HTML`);
    if (/application error|internal server error|client reference/i.test(body)) {
      return fail(`${path}: หน้าแสดง error (อาจเป็น stale client-reference manifest)`);
    }
    pageHtml = body;
  } catch (e) {
    return fail(`${path}: โหลดหน้าไม่สำเร็จ — ${e.message}`);
  }

  const assets = extractAssets(pageHtml);
  const cssCount = assets.filter((a) => a.split("?")[0].endsWith(".css")).length;
  if (!cssCount) fail(`${path}: ไม่พบ CSS chunk ใต้ /_next/static/ ใน HTML`);
  if (assets.length === cssCount) fail(`${path}: ไม่พบ JS chunk ใต้ /_next/static/ ใน HTML`);

  for (const asset of assets) {
    if (!assetPages.has(asset)) assetPages.set(asset, new Set());
    assetPages.get(asset).add(path);
  }
}

async function checkAsset(asset, fromPages) {
  const url = new URL(asset, base).toString();
  const kind = asset.split("?")[0].endsWith(".css") ? "css" : "js";
  try {
    const { res, body } = await fetchChecked(url);
    const ct = contentTypeOf(res);
    const bytes = Buffer.byteLength(body);
    let problem = "";

    if (!res.ok) problem = `HTTP ${res.status}`;
    else if (kind === "css" && !ct.includes("text/css")) problem = `content-type "${ct || "missing"}" ไม่ใช่ text/css`;
    else if (kind === "js" && !/javascript|ecmascript/.test(ct)) problem = `content-type "${ct || "missing"}" ไม่ใช่ JS`;
    else if (looksLikeHtml(body)) problem = "ได้ HTML fallback แทน asset (static ไม่ได้ถูก deploy?)";
    else if (bytes < MIN_BYTES[kind]) problem = `เล็กผิดปกติ (${bytes} bytes)`;

    checked.push({ pages: fromPages, asset, kind, status: res.status, contentType: ct, bytes, problem });
    if (problem) fail(`${asset} (จาก ${fromPages.join(", ")}): ${problem}`);
  } catch (e) {
    fail(`${asset} (จาก ${fromPages.join(", ")}): โหลดไม่สำเร็จ — ${e.message}`);
  }
}

const startedAt = Date.now();
for (const path of pages) {
  await checkPage(path);
}

const entries = [...assetPages.entries()];
// จำกัด concurrency เพื่อไม่ถล่ม production ตอน deploy
for (let i = 0; i < entries.length; i += 8) {
  await Promise.all(entries.slice(i, i + 8).map(([asset, from]) => checkAsset(asset, [...from])));
}

const cssOk = checked.filter((c) => c.kind === "css" && !c.problem).length;
const jsOk = checked.filter((c) => c.kind === "js" && !c.problem).length;

if (asJson) {
  console.log(
    JSON.stringify(
      {
        ok: failures.length === 0,
        base,
        pages,
        assets: checked,
        summary: { total: checked.length, css: cssOk, js: jsOk, failed: failures.length },
        failures,
        elapsedMs: Date.now() - startedAt,
      },
      null,
      2
    )
  );
} else {
  for (const c of checked) {
    if (c.problem) {
      console.log(`FAIL ${c.kind.toUpperCase()} ${c.asset} — ${c.problem}`);
    } else {
      console.log(`OK   ${c.kind.toUpperCase()} ${(c.bytes / 1024).toFixed(1)} KB ${c.contentType} ${c.asset}`);
    }
  }
  // page-level failures (โหลดหน้าไม่ได้ / HTML ไม่มี CSS/JS) — asset failures พิมพ์ไปแล้ว
  for (const f of failures) {
    if (!checked.some((c) => f.startsWith(c.asset))) console.log(`FAIL ${f}`);
  }
  console.log(
    `\n${failures.length === 0 ? "PASS" : "FAIL"} — ${cssOk} CSS + ${jsOk} JS จาก ${pages.length} หน้า ` +
      `(${checked.length} assets, ${Date.now() - startedAt} ms)`
  );
}

process.exit(failures.length === 0 ? 0 : 1);
