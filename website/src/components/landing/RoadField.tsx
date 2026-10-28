import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Full-bleed WebGL atmosphere: asphalt ribbons + grit + saffron light streaks.
 * Disposes GPU resources on unmount. Falls back to CSS when reduced-motion.
 */
export default function RoadField({ className = '' }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const w0 = host.clientWidth || window.innerWidth;
    const h0 = host.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07090f, 0.045);

    const camera = new THREE.PerspectiveCamera(48, w0 / h0, 0.1, 120);
    camera.position.set(0, 2.4, 9.5);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w0, h0);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.pointerEvents = 'none';
    host.appendChild(renderer.domElement);

    const disposables: Array<{ dispose: () => void }> = [];

    // — Asphalt ribbons —
    const ribbonGroup = new THREE.Group();
    scene.add(ribbonGroup);

    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0x161a24,
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    });
    disposables.push(ribbonMat);

    const accentMat = new THREE.MeshBasicMaterial({
      color: 0xe0611c,
      transparent: true,
      opacity: 0.55,
    });
    disposables.push(accentMat);

    for (let r = 0; r < 5; r++) {
      const geo = new THREE.PlaneGeometry(28, 1.15, 48, 1);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const wave = Math.sin(x * 0.35 + r * 1.1) * 0.35 + Math.sin(x * 0.12 + r) * 0.2;
        pos.setZ(i, wave);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      disposables.push(geo);

      const mesh = new THREE.Mesh(geo, ribbonMat);
      mesh.rotation.x = -Math.PI / 2.35;
      mesh.position.set((r - 2) * 0.35, -1.1 + r * -0.05, r * -1.4);
      ribbonGroup.add(mesh);

      // lane dash accent as thin strip
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(22, 0.04, 1, 1), accentMat);
      disposables.push(dash.geometry);
      dash.rotation.x = -Math.PI / 2.35;
      dash.position.set(0, -0.95 + r * -0.04, r * -1.4 + 0.02);
      ribbonGroup.add(dash);
    }

    // — Grit particles —
    const gritCount = Math.min(w0 > 768 ? 900 : 420, 1000);
    const gritGeo = new THREE.BufferGeometry();
    const gritPos = new Float32Array(gritCount * 3);
    const gritVel = new Float32Array(gritCount);
    for (let i = 0; i < gritCount; i++) {
      gritPos[i * 3] = (Math.random() - 0.5) * 24;
      gritPos[i * 3 + 1] = Math.random() * 6 - 1;
      gritPos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
      gritVel[i] = 0.004 + Math.random() * 0.012;
    }
    gritGeo.setAttribute('position', new THREE.BufferAttribute(gritPos, 3));
    disposables.push(gritGeo);

    const gritMat = new THREE.PointsMaterial({
      color: 0xc4c0b8,
      size: 0.035,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      sizeAttenuation: true,
    });
    disposables.push(gritMat);
    const grit = new THREE.Points(gritGeo, gritMat);
    scene.add(grit);

    // — Saffron ember streaks —
    const streakCount = 40;
    const streakGeo = new THREE.BufferGeometry();
    const streakPos = new Float32Array(streakCount * 3);
    const streakSpeed = new Float32Array(streakCount);
    for (let i = 0; i < streakCount; i++) {
      streakPos[i * 3] = (Math.random() - 0.5) * 20;
      streakPos[i * 3 + 1] = Math.random() * 4;
      streakPos[i * 3 + 2] = -Math.random() * 14;
      streakSpeed[i] = 0.02 + Math.random() * 0.05;
    }
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
    disposables.push(streakGeo);
    const streakMat = new THREE.PointsMaterial({
      color: 0xe0611c,
      size: 0.12,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(streakMat);
    const streaks = new THREE.Points(streakGeo, streakMat);
    scene.add(streaks);

    const ambient = new THREE.AmbientLight(0x6b7280, 0.55);
    const key = new THREE.DirectionalLight(0xffe7d1, 0.85);
    key.position.set(4, 8, 6);
    const rim = new THREE.DirectionalLight(0xe0611c, 0.35);
    rim.position.set(-6, 3, -4);
    scene.add(ambient, key, rim);

    const pointer = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    let raf = 0;
    let running = true;
    const clock = new THREE.Clock();

    const tick = () => {
      if (!running) return;
      const t = clock.getElapsedTime();

      ribbonGroup.rotation.z = Math.sin(t * 0.12) * 0.02;
      ribbonGroup.position.x = pointer.x * 0.35;
      ribbonGroup.position.y = -pointer.y * 0.15;

      camera.position.x = pointer.x * 0.55;
      camera.position.y = 2.4 + pointer.y * -0.25;
      camera.lookAt(pointer.x * 0.2, 0, 0);

      const gp = grit.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < gritCount; i++) {
        let z = gp.getZ(i) + gritVel[i];
        if (z > 8) z = -10;
        gp.setZ(i, z);
        gp.setX(i, gp.getX(i) + Math.sin(t + i) * 0.0015);
      }
      gp.needsUpdate = true;

      const sp = streaks.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < streakCount; i++) {
        let z = sp.getZ(i) + streakSpeed[i];
        let x = sp.getX(i) + streakSpeed[i] * 0.4;
        if (z > 6 || x > 12) {
          z = -14 - Math.random() * 4;
          x = -12 + Math.random() * 8;
          sp.setY(i, Math.random() * 4);
        }
        sp.setZ(i, z);
        sp.setX(i, x);
      }
      sp.needsUpdate = true;

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onResize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', onResize);
      disposables.forEach((d) => d.dispose());
      ribbonGroup.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* CSS fallback / underpaint when WebGL skipped */}
      <div className="landing-field-fallback absolute inset-0" />
    </div>
  );
}
