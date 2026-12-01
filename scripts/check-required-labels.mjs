// scripts/check-required-labels.mjs
// Static check: any <label>/<Label>/<legend>/label-like span, or Input/Textarea/...
// whose text contains "*" or "จำเป็น" (or a conditional {required ...}) must point
// at a control that declares required/aria-required.
// Exits 1 on failure (for CI / pre-push). No browser or server needed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const FRONTEND = path.join(REPO_ROOT, "frontend");
const APP_DIR = path.join(FRONTEND, "app");
const COMPONENTS_UI_DIR = path.join(FRONTEND, "components", "ui");

// Resolve typescript from frontend node_modules
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ts = require(path.join(FRONTEND, "node_modules", "typescript"));

function listTsxFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTsxFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

function openingElement(node) {
  return ts.isJsxElement(node) ? node.openingElement : node;
}
function tagName(node) {
  return openingElement(node).tagName.getText(node.getSourceFile());
}
function attribute(node, name) {
  const sf = node.getSourceFile();
  return openingElement(node).attributes.properties.find(
    (p) => ts.isJsxAttribute(p) && p.name.getText(sf) === name
  );
}
function attributeText(node, name) {
  const attr = attribute(node, name);
  if (!attr?.initializer) return "";
  const sf = node.getSourceFile();
  const init = attr.initializer;
  if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) return init.text;
  if (ts.isJsxExpression(init) && init.expression) return init.expression.getText(sf);
  return init.getText(sf);
}
function hasTruthyProp(node, name) {
  const attr = attribute(node, name);
  if (!attr) return false;
  if (!attr.initializer) return true;
  const init = attr.initializer;
  if (ts.isStringLiteral(init)) return init.text !== "" && init.text !== "false";
  if (!ts.isJsxExpression(init) || !init.expression) return true;
  const expr = init.expression;
  if (expr.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (expr.kind === ts.SyntaxKind.NullKeyword) return false;
  if (ts.isIdentifier(expr) && expr.text === "undefined") return false;
  return true;
}
function collectElements(sf) {
  const els = [];
  const visit = (n) => {
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) els.push(n);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return els;
}
function contentText(node) {
  if (ts.isJsxSelfClosingElement(node)) return "";
  const sf = node.getSourceFile();
  let text = "";
  for (const child of node.children) {
    if (ts.isJsxText(child)) text += child.text;
    else if (ts.isJsxExpression(child)) {
      if (child.expression) text += `{${child.expression.getText(sf)}}`;
    } else if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
      text += contentText(child);
    }
  }
  return text;
}
function hasRequiredMarker(text) {
  if (text.includes("*") || text.includes("จำเป็น")) return true;
  return /\{\s*required\b/.test(text);
}
function isControlTag(tag) {
  return ["Input", "Textarea", "SelectTrigger", "Checkbox", "input", "select", "textarea", "canvas"].includes(tag);
}
function isControlRequired(node) {
  return hasTruthyProp(node, "required") || hasTruthyProp(node, "aria-required");
}
function findControlDeep(node) {
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
    if (isControlTag(tagName(node))) return node;
  }
  let found = null;
  ts.forEachChild(node, (c) => { if (!found) found = findControlDeep(c); });
  return found;
}
function findById(els, id) {
  if (!id) return null;
  for (const e of els) if (attributeText(e, "id") === id) return e;
  return null;
}
function nextSiblingControl(label) {
  const parent = label.parent;
  if (!parent || !ts.isJsxElement(parent)) return null;
  let seen = false;
  for (const child of parent.children) {
    if (child === label) { seen = true; continue; }
    if (!seen) continue;
    const c = findControlDeep(child);
    if (c) return c;
  }
  return null;
}
function isWrapperDefinition(label) {
  const parent = label.parent;
  if (!parent || !ts.isJsxElement(parent)) return false;
  let seen = false;
  for (const child of parent.children) {
    if (child === label) { seen = true; continue; }
    if (!seen) continue;
    if (ts.isJsxExpression(child) && child.expression && ts.isIdentifier(child.expression) &&
        (child.expression.text === "children" || child.expression.text === "child")) return true;
  }
  return false;
}
function resolveControl(label, els) {
  const htmlFor = attributeText(label, "htmlFor") || attributeText(label, "for");
  const byId = findById(els, htmlFor);
  if (byId) {
    const c = findControlDeep(byId);
    if (c) return c;
  }
  const wrapped = findControlDeep(label);
  if (wrapped) return wrapped;
  return nextSiblingControl(label);
}
function hasControlInGroup(legend) {
  let parent = legend.parent;
  while (parent) {
    if ((ts.isJsxElement(parent) || ts.isJsxSelfClosingElement(parent)) && tagName(parent) === "fieldset")
      return findControlDeep(parent) !== null;
    parent = parent.parent;
  }
  return false;
}
function candidateMarker(node) {
  const tag = tagName(node);
  if (tag === "label" || tag === "Label" || tag === "legend") {
    const text = contentText(node);
    return hasRequiredMarker(text) ? text : null;
  }
  if (tag === "span" && /\bfont-medium\b/.test(attributeText(node, "className"))) {
    const text = contentText(node);
    return hasRequiredMarker(text) ? text : null;
  }
  if (isControlTag(tag)) {
    const la = attribute(node, "label");
    if (la) {
      const text = attributeText(node, "label");
      if (hasRequiredMarker(text)) return text;
    }
    const al = attribute(node, "aria-label");
    if (al) {
      const text = attributeText(node, "aria-label");
      if (hasRequiredMarker(text)) return text;
    }
  }
  return null;
}

const files = [...listTsxFiles(APP_DIR), ...listTsxFiles(COMPONENTS_UI_DIR)];
let candidates = 0, groupLegends = 0, failures = 0;
const details = [];

for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const elements = collectElements(sf);
  const relFile = path.relative(FRONTEND, file);
  for (const node of elements) {
    const marker = candidateMarker(node);
    if (!marker) continue;
    candidates++;
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const label = marker.replace(/\s+/g, " ").trim().slice(0, 120);
    if (tagName(node) === "legend") {
      groupLegends++;
      if (!hasControlInGroup(node)) {
        failures++;
        details.push(`${relFile}:${line} — "${label}" — legend ไม่มี control อยู่ใน fieldset`);
      }
      continue;
    }
    if (isWrapperDefinition(node)) continue;
    const control = resolveControl(node, elements);
    if (!control) {
      if (source.includes("cloneElement") && source.includes('injected["aria-required"]')) continue;
      failures++;
      details.push(`${relFile}:${line} — "${label}" — หา control ที่ผูกกับ label ไม่พบ`);
      continue;
    }
    if (!isControlRequired(control)) {
      failures++;
      details.push(`${relFile}:${line} — "${label}" — <${tagName(control)}> ไม่มี required/aria-required`);
    }
  }
}

console.log(`[required-labels] files=${files.length} candidates=${candidates} groups=${groupLegends} failures=${failures}`);
if (candidates < 50) {
  console.error("FAIL: candidates < 50 (checker may be broken)");
  process.exit(1);
}
if (failures > 0) {
  console.error("FAIL: found labels not bound to required control:");
  for (const d of details) console.error("  " + d);
  process.exit(1);
}
console.log("OK: all required-marked labels bound to required controls");
process.exit(0);