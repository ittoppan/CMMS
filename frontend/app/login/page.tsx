'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import ThemeProvider from '../../components/ThemeProvider';
import LoginVideoBg from './LoginVideoBg';

// three.js โหลดเฉพาะเมื่อวิดีโอพื้นหลังเล่นไม่ได้ (fallback ชั้นที่ 2)
// ถ้า WebGL ใช้ไม่ได้อีก ตัว component จะแสดง gradient/glow จาก CSS ให้เอง
const CmmsScene3D = dynamic(() => import('./CmmsScene3D'), { ssr: false });
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/cn';
import { Wrench, ChartBar, Clock, Box, Eye, EyeOff, AlertCircle, ShieldCheck, Cpu, Activity, Cog } from 'lucide-react';

// LINE Login button — ไอคอนทางการจาก LINE Login button template
// (line-login-64.png = 32dp 2x, line-login-88.png = 44dp 2x) ห้ามใช้ SVG วาดเอง
// ข้อความไทยที่แนะนำตาม guideline: "ล็อกอินด้วย LINE"
function LineLoginIcon() {
  return (
    <img
      src="/icons/line-login-88.png"
      srcSet="/icons/line-login-64.png 1x, /icons/line-login-88.png 1.375x"
      alt=""
      aria-hidden="true"
      width={22}
      height={22}
      style={{ width: 22, height: 22, flexShrink: 0 }}
    />
  );
}

// Microsoft Login button icon — โลโก้ Microsoft ทางการ (4 สี่เหลี่ยมสี)
function MicrosoftLoginIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 21 21" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
      <rect x="1" y="1" width="9" height="9" fill="var(--cmms-ms-red, #F25022)" />
      <rect x="11" y="1" width="9" height="9" fill="var(--cmms-ms-green, #7FBA00)" />
      <rect x="1" y="11" width="9" height="9" fill="var(--cmms-ms-blue, #00A4EF)" />
      <rect x="11" y="11" width="9" height="9" fill="var(--cmms-ms-yellow, #FFB900)" />
    </svg>
  );
}

const FEATURES = [
  { icon: Clock, text: 'ติดตามงานซ่อมแบบ Real-time' },
  { icon: ChartBar, text: 'วิเคราะห์ข้อมูล MTBF / MTTR / OEE' },
  { icon: Box, text: 'บริหารคลังอะไหล่และสต็อกอัจฉริยะ' },
  { icon: Activity, text: 'Predictive Maintenance & Condition Monitoring' },
];

const STATUS = ['ระบบพร้อมใช้งาน', 'ฐานข้อมูลเชื่อมต่อ', 'LINE แจ้งเตือนพร้อม'];

// แปลงข้อความ error จากฝั่ง PHP/query → ภาษาไทยที่เข้าใจได้
// (ห้ามโชว์ internal code หรือข้อความ System Error ดิบๆ ให้ผู้ใช้)
function friendlyAuthError(raw: string): string {
  const s = (raw || '').trim();
  const lower = s.toLowerCase();
  if (lower.includes('session_expired') || lower.includes('session expired')) {
    return 'เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบอีกครั้ง';
  }
  if (lower.includes('invalid_credentials')) return 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
  if (lower.includes('validation_error')) return 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน';
  if (lower.includes('cancelled')) return 'คุณยกเลิกการเข้าสู่ระบบ';
  if (lower.includes('microsoft')) return 'เข้าสู่ระบบด้วย Microsoft ไม่สำเร็จ — กรุณาลองอีกครั้งหรือล็อกอินด้วยชื่อผู้ใช้';
  if (lower.includes('profile') || lower.includes('line login')) {
    return 'เข้าสู่ระบบด้วย LINE ไม่สำเร็จ — กรุณาลองอีกครั้งหรือล็อกอินด้วยชื่อผู้ใช้';
  }
  if (/system error|failed|unable|expired|error/.test(lower)) {
    return 'ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง';
  }
  return s;
}

export default function LoginPage() {

  return (
    <>
      <ThemeProvider />
      <LoginContent />
    </>
  );
}

function LoginContent() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [loginFailed, setLoginFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // วิดีโอพื้นหลังเล่นไม่ได้ → ลองฉาก three.js ต่อ (แล้วแต่ WebGL จะมีหรือไม่)
  const [bgVideoFailed, setBgVideoFailed] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  // Spotlight + tilt 3D เบาๆ ตามเมาส์ (เขียน CSS var ตรง ไม่ re-render)
  const onFormMove = (e: React.MouseEvent<HTMLFormElement>) => {
    const el = formRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    const fy = (e.clientY - r.top) / r.height;
    el.style.setProperty('--spot-x', `${(fx * 100).toFixed(2)}%`);
    el.style.setProperty('--spot-y', `${(fy * 100).toFixed(2)}%`);
    el.style.setProperty('--tilt-x', `${((0.5 - fy) * 2.4).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${((fx - 0.5) * 2.4).toFixed(2)}deg`);
  };
  const onFormLeave = () => {
    const el = formRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
    el.style.setProperty('--spot-x', '72%');
    el.style.setProperty('--spot-y', '0%');
  };

  const [bindLine, setBindLine] = useState(false);
  const [nextPath, setNextPath] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setBindLine(params.get('bind_line') === '1');
    setNextPath(params.get('next') || '');
  }, []);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get('error');
    if (e) {
      setLoginFailed(true);
      setErrorMessage(friendlyAuthError(e));
    }
  }, []);

  const clearError = () => {
    if (loginFailed) {
      setLoginFailed(false);
      setErrorMessage('');
    }
  };

  const handleLogin = async () => {
    if (!username || !password) {
      setLoginFailed(true);
      setErrorMessage('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
      return;
    }
    setIsLoading(true);
    setLoginFailed(false);

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.must_change_password) {
          window.location.href = '/change-password';
          return;
        }
        // เก็บ role สำหรับ filter เมนู PWA
        try {
          if (data?.user?.role_id != null) localStorage.setItem('cmms_line_role_id', String(data.user.role_id));
          if (data?.user?.role_name) localStorage.setItem('cmms_line_role_name', data.user.role_name);
        } catch { /* ignore */ }
        // หน้าหลักของทุกคนเป็นหน้า HOME (/home) — ไม่แยกตาม role
        const landing = '/home';
        window.location.href = bindLine ? '/line_login.php' : nextPath ? nextPath : landing;
      } else {
        setLoginFailed(true);
        setErrorMessage(friendlyAuthError(data.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'));
      }
    } catch {
      setLoginFailed(true);
      setErrorMessage('ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoading) handleLogin();
  };

  return (
    <div className="cmms-login-container cmms-login-container--neo">
      {/* พื้นหลัง 3 ชั้น: วิดีโอ → (ถ้าเล่นไม่ได้) ฉาก three.js → (ถ้าไม่มี WebGL) gradient/glow CSS */}
      <div className="cmms-login-3d-bg" aria-hidden="true">
        {bgVideoFailed ? (
          <CmmsScene3D />
        ) : (
          <LoginVideoBg
            src="/media/login-bg.mp4"
            mobileSrc="/media/login-bg-mobile.mp4"
            poster="/media/login-bg-poster.jpg"
            onUnavailable={() => setBgVideoFailed(true)}
          />
        )}
        <div className="cmms-login-3d-vignette" />
      </div>

      {/* Mobile compact brand band */}
      <div className="cmms-login-band cmms-login-band--neo">
        <div className="cmms-login-brand">
          <div className="cmms-login-brand-mark cmms-login-brand-mark--neo cmms-login-brand-mark--logo">
            <img src="/logo.png" alt="TOPPAN" width={170} height={28} className="cmms-login-logo-img" />
          </div>
          <div>
            <div className="cmms-login-brand-name">CMMS-TOPPAN</div>
            <div className="cmms-login-brand-sub">Smart Maintenance Platform</div>
          </div>
        </div>
        <div className="cmms-login-status">
          {STATUS.slice(0, 2).map((s) => (
            <span key={s} className="cmms-login-status-item">
              <span className="cmms-login-lamp" />{s}
            </span>
          ))}
        </div>
      </div>

      {/* Desktop brand hero */}
      <aside className="cmms-login-hero cmms-login-hero--neo">
        <div className="cmms-login-holo-grid" aria-hidden="true" />

        <div className="cmms-login-brand cmms-login-brand--hero">
          <img src="/logo.png" alt="TOPPAN logo" width={260} height={44} className="cmms-login-logo-img cmms-login-logo-img--hero" />
          <div>
            <div className="cmms-login-brand-name">CMMS-TOPPAN</div>
            <div className="cmms-login-brand-sub">Smart Maintenance Platform</div>
          </div>
        </div>

        <div className="cmms-login-hero-body">
          <div>
            <p className="cmms-login-hero-eyebrow">INDUSTRIAL INTELLIGENCE · CMMS</p>
            <h1>ระบบจัดการ<br /><span className="cmms-login-gradient-text">งานซ่อมบำรุง</span><br />อัจฉริยะ</h1>
          </div>
          <p className="cmms-login-hero-lede">
            Computerized Maintenance Management System สำหรับ TOPPAN Flexible Packaging (Thailand) — ควบคุมเครื่องจักร งานซ่อม อะไหล่ และการวิเคราะห์เชิงพยากรณ์ในแพลตฟอร์มเดียว
          </p>
          <ul className="cmms-login-features cmms-login-features--neo">
            {FEATURES.map((f) => (
              <li key={f.text} className="cmms-login-feature">
                <span className="cmms-login-feature-icon"><f.icon size={18} strokeWidth={1.75} /></span>
                <span className="cmms-login-feature-text">{f.text}</span>
              </li>
            ))}
          </ul>
          <div className="cmms-login-status">
            {STATUS.map((s) => (
              <span key={s} className="cmms-login-status-item">
                <span className="cmms-login-lamp" />{s}
              </span>
            ))}
          </div>
        </div>
      </aside>

      {/* Login form */}
      <main id="cmms-main-scroll" tabIndex={-1} aria-label="เข้าสู่ระบบ" className="cmms-login-panel cmms-login-panel--neo">
        <form
      ref={formRef}
      onMouseMove={onFormMove}
      onMouseLeave={onFormLeave}
      className="cmms-login-form cmms-login-form--glass"
      onSubmit={onSubmit}
      noValidate
    >
          <span className="cmms-login-ring" aria-hidden="true" />
          <span className="cmms-login-spot" aria-hidden="true" />
          <h1 className="sr-only">เข้าสู่ระบบ CMMS-TOPPAN</h1>
          <div className="cmms-login-logo">
            <div className="cmms-login-logo-icon cmms-login-logo-icon--neo cmms-login-brand-mark--logo">
              <img src="/logo.png" alt="TOPPAN" width={120} height={22} className="cmms-login-logo-img cmms-login-logo-img--form" />
            </div>
            <div>
              <div className="cmms-login-logo-text">CMMS-TOPPAN</div>
              <div className="cmms-login-logo-sub">Maintenance Command Center</div>
            </div>
          </div>

          <header className="flex flex-col gap-1.5">
            <p className="cmms-eyebrow">SECURE ACCESS · AUTHENTICATED</p>
            <h2 className="cmms-login-title">เข้าสู่ระบบ</h2>
            <p className="cmms-login-subtitle">กรอกชื่อผู้ใช้และรหัสผ่านเพื่อเข้าใช้งานศูนย์ควบคุมงานซ่อมบำรุง</p>
          </header>

          {loginFailed && errorMessage && (
            <Alert variant="danger" className="cmms-login-error" aria-live="assertive">
              <span>{errorMessage}</span>
            </Alert>
          )}

          <div className="flex flex-col gap-4">
            <Input
              label="ชื่อผู้ใช้"
              placeholder="เช่น E01117"
              value={username}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={loginFailed || undefined}
              onChange={(e) => { setUsername(e.target.value); clearError(); }}
              className={cn('h-11', loginFailed && '!border-[var(--cmms-danger)]')}
            />

            <div className="relative">
              <Input
                label="รหัสผ่าน"
                type={showPassword ? 'text' : 'password'}
                value={password}
                autoComplete="current-password"
                aria-invalid={loginFailed || undefined}
                onChange={(e) => { setPassword(e.target.value); clearError(); }}
                onKeyUp={(e) => { if (typeof e.getModifierState === 'function') setCapsOn(e.getModifierState('CapsLock')); }}
                onBlur={() => setCapsOn(false)}
                className={cn('h-11 pr-11', loginFailed && '!border-[var(--cmms-danger)]')}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="cmms-login-peek"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} strokeWidth={1.75} /> : <Eye size={18} strokeWidth={1.75} />}
              </Button>
            </div>

            {capsOn && !showPassword && (
              <p className="cmms-login-caps"><AlertCircle size={13} strokeWidth={2} /> Caps Lock เปิดอยู่ — รหัสผ่านอาจพิมพ์ผิด</p>
            )}
          </div>

          <Button type="submit" className="w-full h-11 cmms-login-submit-neo" loading={isLoading} loadingText="กำลังตรวจสอบสิทธิ์…">
            <ShieldCheck size={18} strokeWidth={1.75} /> เข้าสู่ระบบ
          </Button>

          <div className="flex items-center gap-3">
            <Separator className="cmms-login-rule" />
            <span className="text-xs text-[var(--cmms-text-muted)]">หรือ</span>
            <Separator className="cmms-login-rule" />
          </div>

          <div className="flex flex-col gap-3">
            <Button
              type="button"
              variant="secondary"
              className="w-full h-11 cmms-login-line"
              style={{ paddingLeft: 22, paddingRight: 22 }}
              onClick={() => { window.location.href = '/line_login.php'; }}
            >
              <LineLoginIcon />
              <span className="cmms-login-line-divider" aria-hidden="true" />
              <span>ล็อกอินด้วย LINE</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full h-11 cmms-login-ms"
              style={{ paddingLeft: 22, paddingRight: 22 }}
              onClick={() => { window.location.href = '/microsoft_login.php'; }}
            >
              <MicrosoftLoginIcon />
              <span className="cmms-login-line-divider" aria-hidden="true" />
              <span>ล็อกอินด้วย Microsoft</span>
            </Button>
            {bindLine && (
              <p className="cmms-login-note">ล็อกอินสำเร็จแล้วระบบจะพาไปผูกบัญชี LINE เพื่อรับการแจ้งเตือนงาน</p>
            )}
            <p className="cmms-login-note">
              ครั้งแรก: ล็อกอินด้วยชื่อผู้ใช้/รหัสผ่านก่อน แล้วกด LINE อีกครั้งเพื่อผูกบัญชีให้อัตโนมัติ —
              ครั้งถัดไปล็อกอินผ่าน LINE ได้ทันที พร้อมรับการแจ้งเตือนงาน
            </p>
          </div>
        </form>
      </main>
    </div>
  );
}
