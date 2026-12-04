import { Card } from "antd";

export default function ForbiddenPage() {
  return (
    <div style={{ padding: 24 }}>
      <Card>
        <h3>ไม่มีสิทธิ์</h3>
        <p>คุณไม่มีสิทธิ์เข้าถึงหน้านี้ กรุณาติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่มเติม</p>
      </Card>
    </div>
  );
}
