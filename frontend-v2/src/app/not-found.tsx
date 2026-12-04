import { Result } from "antd";

export default function NotFound() {
  return (
    <div style={{ padding: 24 }}>
      <Result status="404" title="ไม่พบหน้า" subTitle="หน้าที่คุณค้นหาไม่มีอยู่" />
    </div>
  );
}
