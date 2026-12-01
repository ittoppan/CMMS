import { expect, test } from "@playwright/test";
import {
  buildRepairAdvice,
  type RepairAdviceInput,
} from "../../lib/repair-advice";

/**
 * buildRepairAdvice — rule-based advice
 *
 * เทส pure function โดยไม่ต้องเปิดเบราว์เซอร์หรือแตะฐานข้อมูล:
 *   - หมวดปัญหาหลักทุกหมวด + fallback
 *   - การอ่านบริบทจาก jobDescription / machineStatus
 *   - ระดับความเร่งด่วน normal / high / critical และลำดับความสำคัญ
 *   - summary, reportTips และ safety ที่ผู้ใช้ได้รับ
 */

const CATEGORY_CASES: Array<{
  name: string;
  input: RepairAdviceInput;
  expected: string;
}> = [
  {
    name: "ไฟฟ้า / ระบบควบคุม",
    input: { symptoms: "เบรกเกอร์ทริป ไฟไม่เข้าเครื่อง" },
    expected: "ไฟฟ้า / ระบบควบคุม",
  },
  {
    name: "มอเตอร์ / ระบบขับเคลื่อน",
    input: { symptoms: "มอเตอร์สั่นและมีเสียงดัง" },
    expected: "มอเตอร์ / ระบบขับเคลื่อน",
  },
  {
    name: "ไฮดรอลิก",
    input: { symptoms: "ระบบไฮดรอลิกแรงดันตก" },
    expected: "ไฮดรอลิก",
  },
  {
    name: "นิวเมติก / ระบบลม",
    input: { symptoms: "ปืนลมไม่ทำงาน" },
    expected: "นิวเมติก / ระบบลม",
  },
  {
    name: "ปั๊ม / ระบบของเหลว",
    input: { symptoms: "ปั๊มน้ำรั่วที่ซีล" },
    expected: "ปั๊ม / ระบบของเหลว",
  },
  {
    name: "เซนเซอร์ / PLC",
    input: { symptoms: "PLC แจ้ง alarm ที่หน้าจอ" },
    expected: "เซนเซอร์ / PLC",
  },
  {
    name: "เครื่องกล / ชิ้นส่วนสึกหรอ",
    input: { symptoms: "เฟืองแตกและโซ่หลุด" },
    expected: "เครื่องกล / ชิ้นส่วนสึกหรอ",
  },
  {
    name: "คุณภาพงาน / ค่าที่ได้ไม่ตรงสเปก",
    input: { symptoms: "ชิ้นงานมีตำหนิขนาดไม่ตรงสเปก" },
    expected: "คุณภาพงาน / ค่าที่ได้ไม่ตรงสเปก",
  },
  {
    name: "ความร้อนสูง",
    input: { symptoms: "อุณหภูมิสูงผิดปกติ" },
    expected: "ความร้อนสูง",
  },
  {
    name: "เสียงดัง / การสั่นสะเทือน",
    input: { symptoms: "NOISE ผิดปกติ" },
    expected: "เสียงดัง / การสั่นสะเทือน",
  },
  {
    name: "การรั่วซึม",
    input: { symptoms: "พบก๊าซรั่วที่ข้อต่อ" },
    expected: "การรั่วซึม",
  },
  {
    name: "regression: แรงดันลมต้องเป็นนิวเมติก",
    input: { symptoms: "แรงดันลมตก" },
    expected: "นิวเมติก / ระบบลม",
  },
  {
    name: "regression: เสียงต้องเป็นเสียงดัง",
    input: { symptoms: "เสียงผิดปกติ" },
    expected: "เสียงดัง / การสั่นสะเทือน",
  },
  {
    name: "regression: สีต้องเป็นคุณภาพ",
    input: { symptoms: "ชิ้นงานสีไม่ตรงสเปก" },
    expected: "คุณภาพงาน / ค่าที่ได้ไม่ตรงสเปก",
  },
  {
    name: "ปัญหาทั่วไป (fallback)",
    input: { symptoms: "ต้องการคำแนะนำทั่วไปสำหรับงานนี้" },
    expected: "ปัญหาทั่วไป",
  },
];

test.describe("buildRepairAdvice — หมวดปัญหา", () => {
  for (const item of CATEGORY_CASES) {
    test(item.name, () => {
      expect(buildRepairAdvice(item.input).category).toBe(item.expected);
    });
  }

  test("อ่านบริบทจาก jobDescription ได้", () => {
    const advice = buildRepairAdvice({
      symptoms: "ต้องการตรวจสอบเพิ่มเติม",
      jobDescription: "ปืนลม",
    });

    expect(advice.category).toBe("นิวเมติก / ระบบลม");
  });

  test("อ่านบริบทจาก machineStatus ได้", () => {
    const advice = buildRepairAdvice({
      symptoms: "ต้องการตรวจสอบเพิ่มเติม",
      machineStatus: "VIBRATION",
    });

    expect(advice.category).toBe("เสียงดัง / การสั่นสะเทือน");
  });

  test("จับคำภาษาอังกฤษได้โดยไม่สนตัวพิมพ์", () => {
    const advice = buildRepairAdvice({ symptoms: "MOTOR มีปัญหา" });

    expect(advice.category).toBe("มอเตอร์ / ระบบขับเคลื่อน");
  });
});

test.describe("buildRepairAdvice — ระดับความเร่งด่วน", () => {
  test("critical เมื่อพบควันหรือประกายไฟ", () => {
    const advice = buildRepairAdvice({ symptoms: "พบควันและประกายไฟ" });

    expect(advice.urgency).toBe("critical");
    expect(advice.urgencyLabel).toBe("สูงมาก — ควรหยุดเครื่องและแจ้งทันที");
  });

  test("high เมื่อเครื่องไม่ทำงาน", () => {
    const advice = buildRepairAdvice({ symptoms: "เครื่องไม่ทำงาน" });

    expect(advice.urgency).toBe("high");
    expect(advice.urgencyLabel).toBe("สูง — ควรตรวจโดยเร็ว");
  });

  test("normal เมื่อข้อความไม่มีคำที่บ่งชี้ความรุนแรง", () => {
    const advice = buildRepairAdvice({
      symptoms: "ต้องการคำแนะนำทั่วไปสำหรับงานนี้",
    });

    expect(advice.urgency).toBe("normal");
    expect(advice.urgencyLabel).toBe("ปกติ — ตรวจตามคิว");
  });

  test("critical มาก่อน high", () => {
    const advice = buildRepairAdvice({
      symptoms: "ไฟไหม้และเครื่องไม่ทำงาน",
    });

    expect(advice.urgency).toBe("critical");
  });

  test("high มาก่อน normal", () => {
    const advice = buildRepairAdvice({ symptoms: "มีเสียงดัง" });

    expect(advice.urgency).toBe("high");
  });
});

test.describe("buildRepairAdvice — ข้อมูลที่แสดงในแผง", () => {
  test("summary อ้างอิงชื่อเครื่อง หมวด และระดับความเร่งด่วน", () => {
    const advice = buildRepairAdvice({
      symptoms: "ปั๊มน้ำรั่วที่ซีล",
      machineName: "ปั๊ม P-01",
    });

    expect(advice.summary).toContain("จากอาการของ ปั๊ม P-01");
    expect(advice.summary).toContain(`“${advice.category}”`);
    expect(advice.summary).toContain(advice.urgencyLabel);
  });

  test("reportTips รวมคำแนะนำเฉพาะหมวดกับคำแนะนำทั่วไปโดยไม่ซ้ำ", () => {
    const advice = buildRepairAdvice({ symptoms: "ปั๊มน้ำรั่วที่ซีล" });

    expect(advice.reportTips).toContain("ระบุตำแหน่งรั่วให้ชัด");
    expect(advice.reportTips).toContain("ระบุรหัส/ชื่อเครื่องและตำแหน่งที่เกิด");
    expect(new Set(advice.reportTips).size).toBe(advice.reportTips.length);
  });

  test("safety แสดงเฉพาะหมวดที่มีคำเตือน", () => {
    const electrical = buildRepairAdvice({ symptoms: "เบรกเกอร์ทริป" });
    const fallback = buildRepairAdvice({
      symptoms: "ต้องการคำแนะนำทั่วไปสำหรับงานนี้",
    });

    expect(electrical.safety).toContain("ตัดไฟ");
    expect(fallback.safety).toBeUndefined();
  });
});
