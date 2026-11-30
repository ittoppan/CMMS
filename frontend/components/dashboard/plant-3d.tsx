"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

type PlantAsset = {
  id: number;
  code: string;
  name: string;
  status: string;
  location_name: string | null;
  zone_name: string | null;
  active_repairs: number;
  max_priority: string | null;
};

const STATUS_VAR: Record<string, string> = {
  active: "--cmms-success",
  running: "--cmms-success",
  operational: "--cmms-success",
  down: "--cmms-danger",
  breakdown: "--cmms-danger",
  maintenance: "--cmms-warning",
  pm: "--cmms-info",
  inactive: "--cmms-text-muted",
};

const FALLBACK_COLOR: Record<string, string> = {
  "--cmms-success": "#16a34a",
  "--cmms-danger": "#dc2626",
  "--cmms-warning": "#d97706",
  "--cmms-info": "#2563eb",
  "--cmms-text-muted": "#6b7280",
};

function resolveCssColor(varName: string): string {
  if (typeof document === "undefined") return FALLBACK_COLOR[varName] || "#6b7280";
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v || FALLBACK_COLOR[varName] || "#6b7280";
}

function statusColor(status: string): string {
  const key = (status || "").toLowerCase();
  const varName = STATUS_VAR[key] || "--cmms-text-muted";
  return resolveCssColor(varName);
}

function isCritical(a: PlantAsset): boolean {
  return a.active_repairs > 0 || (a.max_priority || "").toLowerCase() === "critical";
}

export default function Plant3DOverview() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [assets, setAssets] = useState<PlantAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hovered, setHovered] = useState<{ asset: PlantAsset; x: number; y: number } | null>(null);
  const [webglOk, setWebglOk] = useState(true);

  // Check WebGL support
  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      if (!gl) setWebglOk(false);
    } catch {
      setWebglOk(false);
    }
  }, []);

  // Fetch plant map data
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/v1/asset_stats.php?resource=plant_map", { credentials: "include" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error("bad payload");
        if (!cancelled) {
          setAssets(data as PlantAsset[]);
          setLoading(false);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "failed");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Scene
  useEffect(() => {
    if (!webglOk || loading || error || assets.length === 0) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scene = new THREE.Scene();
    scene.background = null;

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 320;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(18, 16, 18);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(10, 20, 10);
    scene.add(dir);

    // Layout machines by zone
    const zones = new Map<string, PlantAsset[]>();
    for (const a of assets) {
      const key = a.zone_name || a.location_name || "ไม่ระบุโซน";
      if (!zones.has(key)) zones.set(key, []);
      zones.get(key)!.push(a);
    }
    const zoneKeys = Array.from(zones.keys());
    const zcols = Math.max(1, Math.ceil(Math.sqrt(zoneKeys.length)));
    const zoneSpacing = 7;
    const machineSpacing = 1.5;

    type Pos = { asset: PlantAsset; x: number; z: number };
    const positions: Pos[] = [];
    zoneKeys.forEach((zk, zi) => {
      const zx = (zi % zcols) * zoneSpacing - (zcols - 1) * zoneSpacing / 2;
      const zz = Math.floor(zi / zcols) * zoneSpacing - (Math.ceil(zoneKeys.length / zcols) - 1) * zoneSpacing / 2;
      const machines = zones.get(zk)!;
      const mcols = Math.max(1, Math.ceil(Math.sqrt(machines.length)));
      machines.forEach((m, mi) => {
        const mx = zx + (mi % mcols) * machineSpacing - (mcols - 1) * machineSpacing / 2;
        const mz = zz + Math.floor(mi / mcols) * machineSpacing - (Math.ceil(machines.length / mcols) - 1) * machineSpacing / 2;
        positions.push({ asset: m, x: mx, z: mz });
      });
    });

    // Ground grid
    const allX = positions.map((p) => p.x);
    const allZ = positions.map((p) => p.z);
    const maxX = Math.max(0, ...allX);
    const minX = Math.min(0, ...allX);
    const maxZ = Math.max(0, ...allZ);
    const minZ = Math.min(0, ...allZ);
    const groundW = maxX - minX + 6;
    const groundD = maxZ - minZ + 6;
    const groundGeo = new THREE.PlaneGeometry(groundW, groundD, 20, 20);
    const groundMat = new THREE.MeshBasicMaterial({ color: 0xe5e7eb, wireframe: true, transparent: true, opacity: 0.35 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((minX + maxX) / 2, -0.05, (minZ + maxZ) / 2);
    scene.add(ground);

    // Instanced machines
    const boxGeo = new THREE.BoxGeometry(0.9, 0.9, 0.9);
    const boxMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 });
    const mesh = new THREE.InstancedMesh(boxGeo, boxMat, positions.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    positions.forEach((p, i) => {
      dummy.position.set(p.x, 0.45, p.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(statusColor(p.asset.status));
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);

    // Pulse rings for critical assets
    const ringMeshes: THREE.Mesh[] = [];
    positions.forEach((p) => {
      if (!isCritical(p.asset)) return;
      const ringGeo = new THREE.RingGeometry(0.6, 0.75, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.02, p.z);
      scene.add(ring);
      ringMeshes.push(ring);
    });

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 12;
    controls.maxDistance = 40;
    controls.minPolarAngle = Math.PI / 6;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = 0.6;
    controls.target.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);

    // Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hoveredIndex = -1;
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(mesh);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        const i = hits[0].instanceId;
        if (i !== hoveredIndex) {
          hoveredIndex = i;
          const p = positions[i];
          setHovered({ asset: p.asset, x: e.clientX - rect.left, y: e.clientY - rect.top });
        }
      } else {
        if (hoveredIndex !== -1) {
          hoveredIndex = -1;
          setHovered(null);
        }
      }
    };
    const onClick = () => {
      if (hoveredIndex >= 0 && hoveredIndex < positions.length) {
        const a = positions[hoveredIndex].asset;
        router.push(`/asset_registry/view?id=${a.id}`);
      }
    };
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("click", onClick);

    // Visibility pause
    let visible = true;
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    io.observe(container);

    // Resize
    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    // Animation loop
    const timer = new THREE.Timer();
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (!visible) return;
      timer.update();
      const t = timer.getElapsed();
      // pulse rings
      ringMeshes.forEach((ring, i) => {
        const s = 1 + 0.25 * Math.sin(t * 2 + i);
        ring.scale.set(s, s, 1);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.7 - 0.4 * ((s - 1) / 0.25);
      });
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Cleanup
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("click", onClick);
      controls.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      boxGeo.dispose();
      boxMat.dispose();
      ringMeshes.forEach((r) => {
        r.geometry.dispose();
        (r.material as THREE.Material).dispose();
      });
      renderer.dispose();
    };
  }, [webglOk, loading, error, assets, router]);

  // Status counts
  const counts = assets.reduce(
    (acc, a) => {
      const k = (a.status || "").toLowerCase();
      acc.total += 1;
      if (k === "active" || k === "running" || k === "operational") acc.running += 1;
      else if (k === "down" || k === "breakdown") acc.down += 1;
      else if (k === "maintenance") acc.maint += 1;
      else acc.other += 1;
      if (isCritical(a)) acc.critical += 1;
      return acc;
    },
    { total: 0, running: 0, down: 0, maint: 0, other: 0, critical: 0 }
  );

  const criticalAssets = assets.filter(isCritical).slice(0, 6);

  // Fallback (no WebGL or error)
  if (!webglOk || error) {
    return (
      <div className="rounded-[var(--cmms-radius-xl)] border border-[var(--cmms-border)] bg-[var(--cmms-surface)] p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="text-sm font-semibold text-foreground">ภาพรวมโรงงาน 3D</h3>
          <span className="text-xs text-muted-foreground">
            {error ? "โหลดข้อมูลไม่สำเร็จ" : "เบราว์เซอร์ไม่รองรับ WebGL"}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
          <div className="rounded-lg border border-border bg-muted/40 p-2">
            <div className="text-xs text-muted-foreground">เครื่องทั้งหมด</div>
            <div className="text-lg font-semibold tabular-nums">{counts.total}</div>
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-2">
            <div className="text-xs text-muted-foreground">เดินปกติ</div>
            <div className="text-lg font-semibold tabular-nums text-[var(--cmms-success,#16a34a)]">{counts.running}</div>
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-2">
            <div className="text-xs text-muted-foreground">ซ่อม/บำรุง</div>
            <div className="text-lg font-semibold tabular-nums text-[var(--cmms-warning,#d97706)]">{counts.maint}</div>
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-2">
            <div className="text-xs text-muted-foreground">หยุด/เสีย</div>
            <div className="text-lg font-semibold tabular-nums text-[var(--cmms-danger,#dc2626)]">{counts.down}</div>
          </div>
        </div>
        {criticalAssets.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {criticalAssets.map((a) => (
              <li key={a.id}>
                <a href={`/asset_registry/view?id=${a.id}`} className="text-[var(--cmms-primary)] hover:underline">
                  {a.code} — {a.name}
                </a>
                <span className="ml-2 text-xs text-muted-foreground">
                  {a.active_repairs} งานเปิด · {a.max_priority || "-"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[var(--cmms-radius-xl)] border border-[var(--cmms-border)] bg-[var(--cmms-surface)] p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">ภาพรวมโรงงาน 3D</h3>
          <p className="text-xs text-muted-foreground">
            เครื่อง {counts.total} · เดิน {counts.running} · บำรุง {counts.maint} · หยุด {counts.down} · วิกฤต {counts.critical}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--cmms-success,#16a34a)]" /> เดิน
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--cmms-warning,#d97706)]" /> บำรุง
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--cmms-danger,#dc2626)]" /> หยุด/วิกฤต
          </span>
          <a
            href="/asset_registry/plant_map"
            className="ml-2 rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
          >
            แผนที่เต็ม →
          </a>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-lg border border-border bg-muted/30"
        style={{ height: 320 }}
        aria-hidden="true"
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            กำลังโหลดข้อมูลโรงงาน…
          </div>
        )}
        <canvas ref={canvasRef} className="block h-full w-full" />
        {hovered && (
          <div
            className="pointer-events-none absolute z-10 rounded-md border border-border bg-card px-2 py-1 text-xs shadow-md"
            style={{ left: hovered.x + 12, top: hovered.y + 12 }}
          >
            <div className="font-semibold">{hovered.asset.code}</div>
            <div className="text-muted-foreground">{hovered.asset.name}</div>
            <div className="text-muted-foreground">
              {hovered.asset.zone_name || hovered.asset.location_name || "-"} · {hovered.asset.status}
              {hovered.asset.active_repairs > 0 ? ` · ${hovered.asset.active_repairs} งาน` : ""}
            </div>
          </div>
        )}
      </div>

      {/* Accessible text summary for screen readers */}
      <p className="sr-only">
        ภาพรวมโรงงาน: เครื่องทั้งหมด {counts.total} เครื่อง, เดินปกติ {counts.running}, บำรุงรักษา {counts.maint},
        หยุดหรือเสีย {counts.down}, วิกฤต {counts.critical}. คลิกที่เครื่องในภาพเพื่อดูรายละเอียด.
      </p>

      {criticalAssets.length > 0 && (
        <div className="mt-2">
          <div className="text-xs font-medium text-muted-foreground mb-1">เครื่องวิกฤต (คลิกเพื่อดูรายละเอียด)</div>
          <ul className="flex flex-wrap gap-1.5">
            {criticalAssets.map((a) => (
              <li key={a.id}>
                <a
                  href={`/asset_registry/view?id=${a.id}`}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--cmms-danger,#dc2626)]/30 bg-[var(--cmms-danger,#dc2626)]/10 px-2 py-0.5 text-xs font-medium text-[var(--cmms-danger,#dc2626)] hover:underline"
                >
                  {a.code} · {a.active_repairs} งาน
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
