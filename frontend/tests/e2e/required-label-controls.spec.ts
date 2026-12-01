import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as ts from "typescript";
import { expect, test } from "@playwright/test";

/**
 * Regression test: label ที่มี * หรือคำว่า "จำเป็น" ต้องชี้ไปยัง control
 * ที่ประกาศ required หรือ aria-required จริง
 *
 * ตรวจจาก JSX ทุกไฟล์ใต้ app/ (ไม่ต้องล็อกอิน/ไม่ต้องเปิด browser) เพราะ
 * การไล่คลิกทุกฟอร์มด้วย Playwright จะช้าและตกหล่นหน้าที่ยังไม่มีข้อมูล
 * ส่วน shared Input/Textarea ถูกตรวจพฤติกรรมจริงด้วย forms-required-a11y.spec.ts
 *
 * กติกาที่ตรวจ:
 * - <label>/<Label>/<legend> หรือ span ที่เป็น label (font-medium) ที่มี marker
 * - <Input label="... *"> / <Textarea label="... จำเป็น"> / aria-label ที่มี marker
 * - control ต้องมี required หรือ aria-required (รวมแบบ dynamic เช่น required={cond})
 * - legend ที่เป็น group (fieldset) ต้องมี control อยู่ในกลุ่มอย่างน้อยหนึ่งตัว
 * - label ใน component wrapper ที่ตามด้วย {children} (เช่น Field) ไม่ใช่ label จริง
 *
 * รันเฉพาะไฟล์นี้ได้ด้วย:
 *   E2E_NO_FIXTURE=1 npx playwright test tests/e2e/required-label-controls.spec.ts
 */

const APP_DIR = path.resolve(__dirname, "..", "..", "app");
const COMPONENTS_UI_DIR = path.resolve(__dirname, "..", "..", "components", "ui");

type JsxNode = ts.JsxElement | ts.JsxSelfClosingElement;

interface Failure {
  file: string;
  line: number;
  label: string;
  reason: string;
}

function listTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listTsxFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

function openingElement(node: JsxNode) {
  return ts.isJsxElement(node) ? node.openingElement : node;
}

function tagName(node: JsxNode): string {
  return openingElement(node).tagName.getText(node.getSourceFile());
}

function attribute(node: JsxNode, name: string): ts.JsxAttribute | undefined {
  const sourceFile = node.getSourceFile();
  return openingElement(node).attributes.properties.find(
    (prop): prop is ts.JsxAttribute =>
      ts.isJsxAttribute(prop) && prop.name.getText(sourceFile) === name
  );
}

function attributeText(node: JsxNode, name: string): string {
  const attr = attribute(node, name);
  if (!attr?.initializer) return "";
  const sourceFile = node.getSourceFile();
  const init = attr.initializer;
  if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
    return init.text;
  }
  if (ts.isJsxExpression(init) && init.expression) {
    return init.expression.getText(sourceFile);
  }
  return init.getText(sourceFile);
}

/** true เมื่อ prop มีอยู่และไม่ใช่ false/undefined/null แบบ literal */
function hasTruthyProp(node: JsxNode, name: string): boolean {
  const attr = attribute(node, name);
  if (!attr) return false;
  if (!attr.initializer) return true;

  const init = attr.initializer;
  if (ts.isStringLiteral(init)) {
    return init.text !== "" && init.text !== "false";
  }
  if (!ts.isJsxExpression(init) || !init.expression) return true;

  const expr = init.expression;
  if (expr.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (expr.kind === ts.SyntaxKind.NullKeyword) return false;
  if (ts.isIdentifier(expr) && expr.text === "undefined") return false;
  return true;
}

function collectElements(sourceFile: ts.SourceFile): JsxNode[] {
  const elements: JsxNode[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      elements.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return elements;
}

/** ข้อความที่มองเห็น/สื่อความหมายของ label รวม span ที่ซ้อนอยู่ */
function contentText(node: JsxNode): string {
  if (ts.isJsxSelfClosingElement(node)) return "";
  const sourceFile = node.getSourceFile();
  let text = "";
  for (const child of node.children) {
    if (ts.isJsxText(child)) {
      text += child.text;
    } else if (ts.isJsxExpression(child)) {
      if (child.expression) text += `{${child.expression.getText(sourceFile)}}`;
    } else if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
      text += contentText(child);
    }
  }
  return text;
}

function hasRequiredMarker(text: string): boolean {
  if (text.includes("*") || text.includes("จำเป็น")) return true;
  // รองรับ label ที่แสดงดาวแบบมีเงื่อนไข: {required && <span>*</span>}
  return /\{\s*required\b/.test(text);
}

function isControlTag(tag: string): boolean {
  return [
    "Input",
    "Textarea",
    "SelectTrigger",
    "Checkbox",
    "input",
    "select",
    "textarea",
    "canvas",
  ].includes(tag);
}

function isControlRequired(node: JsxNode): boolean {
  return hasTruthyProp(node, "required") || hasTruthyProp(node, "aria-required");
}

function findControlDeep(node: ts.Node): JsxNode | null {
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
    if (isControlTag(tagName(node))) return node;
  }
  let found: JsxNode | null = null;
  ts.forEachChild(node, (child) => {
    if (!found) found = findControlDeep(child);
  });
  return found;
}

function findById(elements: JsxNode[], id: string): JsxNode | null {
  if (!id) return null;
  for (const element of elements) {
    if (attributeText(element, "id") === id) return element;
  }
  return null;
}

function nextSiblingControl(label: JsxNode): JsxNode | null {
  const parent = label.parent;
  if (!parent || !ts.isJsxElement(parent)) return null;

  let seen = false;
  for (const child of parent.children) {
    if (child === label) {
      seen = true;
      continue;
    }
    if (!seen) continue;
    const control = findControlDeep(child);
    if (control) return control;
  }
  return null;
}

/** label ใน component wrapper (Field) ตามด้วย {children} ไม่ใช่ label จริง */
function isWrapperDefinition(label: JsxNode): boolean {
  const parent = label.parent;
  if (!parent || !ts.isJsxElement(parent)) return false;
  let seen = false;
  for (const child of parent.children) {
    if (child === label) {
      seen = true;
      continue;
    }
    if (!seen) continue;
    if (
      ts.isJsxExpression(child) &&
      child.expression &&
      ts.isIdentifier(child.expression) &&
      (child.expression.text === "children" || child.expression.text === "child")
    ) {
      return true;
    }
  }
  return false;
}

function resolveControl(label: JsxNode, elements: JsxNode[]): JsxNode | null {
  const htmlFor = attributeText(label, "htmlFor") || attributeText(label, "for");
  const byId = findById(elements, htmlFor);
  if (byId) {
    const control = findControlDeep(byId);
    if (control) return control;
  }

  const wrapped = findControlDeep(label);
  if (wrapped) return wrapped;

  return nextSiblingControl(label);
}

function hasControlInGroup(legend: JsxNode): boolean {
  let parent = legend.parent;
  while (parent) {
    if (
      (ts.isJsxElement(parent) || ts.isJsxSelfClosingElement(parent)) &&
      tagName(parent) === "fieldset"
    ) {
      return findControlDeep(parent) !== null;
    }
    parent = parent.parent;
  }
  return false;
}

function candidateMarker(node: JsxNode): string | null {
  const tag = tagName(node);

  if (tag === "label" || tag === "Label" || tag === "legend") {
    const text = contentText(node);
    return hasRequiredMarker(text) ? text : null;
  }

  // span ที่ทำหน้าที่เป็น label (ไม่ใช้ span ตกแต่ง/หัวข้อ section)
  if (tag === "span" && /\bfont-medium\b/.test(attributeText(node, "className"))) {
    const text = contentText(node);
    return hasRequiredMarker(text) ? text : null;
  }

  // label/aria-label บน control เท่านั้น — กัน attribute ของ chart/library
  // เช่น label={({ percent }) => `${percent * 100}%`} ถูกตีความเป็น label ฟอร์ม
  if (isControlTag(tag)) {
    const labelAttr = attribute(node, "label");
    if (labelAttr) {
      const text = attributeText(node, "label");
      if (hasRequiredMarker(text)) return text;
    }

    const ariaLabel = attribute(node, "aria-label");
    if (ariaLabel) {
      const text = attributeText(node, "aria-label");
      if (hasRequiredMarker(text)) return text;
    }
  }

  return null;
}

interface ScanResult {
  files: string[];
  candidates: number;
  groupLegends: number;
  wrapperDefinitions: number;
  failures: Failure[];
}

function scanRequiredLabels(appDirs: string | string[]): ScanResult {
  const dirs = Array.isArray(appDirs) ? appDirs : [appDirs];
  const files = dirs.flatMap(listTsxFiles);
  const failures: Failure[] = [];
  let candidates = 0;
  let groupLegends = 0;
  let wrapperDefinitions = 0;

  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    const sourceFile = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    );
    const elements = collectElements(sourceFile);
    const relFile = path.relative(path.resolve(__dirname, "..", ".."), file);

    for (const node of elements) {
      const marker = candidateMarker(node);
      if (!marker) continue;
      candidates += 1;

      const line =
        sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
      const label = marker.replace(/\s+/g, " ").trim().slice(0, 120);

      if (tagName(node) === "legend") {
        groupLegends += 1;
        if (!hasControlInGroup(node)) {
          failures.push({
            file: relFile,
            line,
            label,
            reason: "legend ไม่มี control อยู่ใน fieldset",
          });
        }
        continue;
      }

      if (isWrapperDefinition(node)) {
        wrapperDefinitions += 1;
        continue;
      }

      const control = resolveControl(node, elements);
      if (!control) {
        // component ที่ inject required/aria-required ผ่าน cloneElement (เช่น FormField):
        // control ไม่ปรากฏใน source โดยตรง — ข้ามเมื่อพบโค้ด injection
        if (source.includes("cloneElement") && source.includes('injected["aria-required"]')) {
          continue;
        }
        failures.push({
          file: relFile,
          line,
          label,
          reason: "หา control ที่ผูกกับ label ไม่พบ",
        });
        continue;
      }

      if (!isControlRequired(control)) {
        failures.push({
          file: relFile,
          line,
          label,
          reason: `<${tagName(control)}> ไม่มี required/aria-required`,
        });
      }
    }
  }

  return { files, candidates, groupLegends, wrapperDefinitions, failures };
}

test.describe("label ที่มี * หรือ จำเป็น ต้องมี required/aria-required", () => {
  test("ทุก label ใต้ app/ ชี้ไปยัง control ที่ประกาศ required จริง", async () => {
    const result = scanRequiredLabels([APP_DIR, COMPONENTS_UI_DIR]);
    console.log(
      `[required-labels] files=${result.files.length} candidates=${result.candidates} ` +
        `groups=${result.groupLegends} wrapper-definitions=${result.wrapperDefinitions} failures=${result.failures.length}`
    );
    expect(result.candidates, "ต้องพบ label ที่มี marker อย่างน้อย 50 จุด").toBeGreaterThan(50);
    const detail = result.failures
      .map((f) => `${f.file}:${f.line} — "${f.label}" — ${f.reason}`)
      .join("\n");
    expect(result.failures, `พบ label ที่ยังไม่ผูก required:\n${detail}`).toEqual([]);
  });

  test("negative: checker fails when a label has * but its control lacks required/aria-required", async () => {
    const tmpDir = path.join(os.tmpdir(), `required-label-neg-${Date.now()}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    const badFile = path.join(tmpDir, "BadPage.tsx");
    fs.writeFileSync(
      badFile,
      `export default function BadPage() {
  return (
    <div>
      <label>ชื่อ *</label>
      <input type="text" />
    </div>
  );
}
`,
      "utf8"
    );
    try {
      const result = scanRequiredLabels([tmpDir]);
      expect(result.failures.length, "checker ต้องจับ label ที่ไม่มี required ได้").toBeGreaterThan(0);
      expect(
        result.failures.some((f) => /ไม่มี required\/aria-required/.test(f.reason)),
        `reason ต้องระบุว่า control ไม่มี required/aria-required:\n${result.failures.map((f) => f.reason).join("\n")}`
      ).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
