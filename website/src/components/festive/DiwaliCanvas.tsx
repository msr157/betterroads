import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface DiwaliCanvasProps {
  interactive?: boolean;
}

/**
 * High-performance 60fps Three.js WebGL festive lighting canvas.
 * Generates floating golden diya embers, radiant volumetric light orbs,
 * and celebratory sparkler micro-bursts on mouse/touch interaction.
 */
export default function DiwaliCanvas({ interactive = true }: DiwaliCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Check reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let animationFrameId: number;
    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || window.innerHeight;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 1000);
    camera.position.z = 100;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(renderer.domElement);

    // 2. Procedural Glow Sprite Texture (Self-contained, no external asset network delay)
    function createGlowTexture(color1: string, color2: string) {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;

      const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      gradient.addColorStop(0, color1);
      gradient.addColorStop(0.3, color2);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);

      const texture = new THREE.CanvasTexture(canvas);
      texture.needsUpdate = true;
      return texture;
    }

    const emberTexture = createGlowTexture('rgba(255, 230, 140, 1.0)', 'rgba(235, 120, 20, 0.6)');
    const sparkTexture = createGlowTexture('rgba(255, 255, 240, 1.0)', 'rgba(255, 180, 40, 0.8)');

    // 3. Floating Ambient Diya Embers — framed along flanks to keep center reading zone pristine
    const emberCount = Math.min(width > 768 ? 55 : 30, 70);
    const emberGeo = new THREE.BufferGeometry();
    const emberPositions = new Float32Array(emberCount * 3);
    const emberVelocities = new Float32Array(emberCount * 3);
    const emberScales = new Float32Array(emberCount);
    const emberPhases = new Float32Array(emberCount);

    function getFramedPosition() {
      // 80% of embers spawn along the left & right flanks, 20% near top/bottom edges
      // This leaves the central text corridor clear, legible, and uncluttered
      const isFlank = Math.random() < 0.8;
      let x = 0;
      let y = 0;
      if (isFlank) {
        const side = Math.random() > 0.5 ? 1 : -1;
        x = side * (width * 0.22 + Math.random() * (width * 0.28));
        y = (Math.random() - 0.5) * height;
      } else {
        const verticalSide = Math.random() > 0.5 ? 1 : -1;
        x = (Math.random() - 0.5) * width;
        y = verticalSide * (height * 0.28 + Math.random() * (height * 0.22));
      }
      return { x, y };
    }

    for (let i = 0; i < emberCount; i++) {
      const pos = getFramedPosition();
      emberPositions[i * 3] = pos.x;
      emberPositions[i * 3 + 1] = pos.y;
      emberPositions[i * 3 + 2] = 0;

      emberVelocities[i * 3] = (Math.random() - 0.5) * 0.25;
      emberVelocities[i * 3 + 1] = Math.random() * 0.5 + 0.2; // Gentle, buoyant upward drift

      emberScales[i] = Math.random() * 10 + 8;
      emberPhases[i] = Math.random() * Math.PI * 2;
    }

    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));

    const emberMat = new THREE.PointsMaterial({
      size: 12,
      map: emberTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.65,
    });

    const emberPoints = new THREE.Points(emberGeo, emberMat);
    scene.add(emberPoints);

    // 4. Interactive Sparkler Micro-Burst System
    const maxSparks = 180;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPositions = new Float32Array(maxSparks * 3);
    const sparkVelocities = new Float32Array(maxSparks * 3);
    const sparkLifetimes = new Float32Array(maxSparks); // 0 to 1

    for (let i = 0; i < maxSparks; i++) {
      sparkPositions[i * 3] = 999999;
      sparkPositions[i * 3 + 1] = 999999;
      sparkPositions[i * 3 + 2] = 0;
      sparkLifetimes[i] = 0;
    }

    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));

    const sparkMat = new THREE.PointsMaterial({
      size: 14,
      map: sparkTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.95,
    });

    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparkPoints);

    let sparkHead = 0;
    function emitSpark(x: number, y: number, count = 2) {
      const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < count; k++) {
        const idx = sparkHead;
        sparkHead = (sparkHead + 1) % maxSparks;

        posAttr.setXYZ(idx, x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 8, 0);

        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 2.8 + 1.2;
        sparkVelocities[idx * 3] = Math.cos(angle) * speed;
        sparkVelocities[idx * 3 + 1] = Math.sin(angle) * speed;
        sparkVelocities[idx * 3 + 2] = 0;

        sparkLifetimes[idx] = 1.0;
      }
      posAttr.needsUpdate = true;
    }

    // 5. Mouse / Pointer tracking
    const handlePointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      const rect = container.getBoundingClientRect();
      const clientX = e.clientX - rect.left - width / 2;
      const clientY = -(e.clientY - rect.top - height / 2);
      emitSpark(clientX, clientY, 2);
    };

    if (interactive) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
    }

    // 6. Animation Loop
    let clock = 0;
    const animate = () => {
      clock += 0.016;

      // Animate ambient floating embers
      const posAttr = emberGeo.attributes.position as THREE.BufferAttribute;
      const posArray = posAttr.array as Float32Array;

      for (let i = 0; i < emberCount; i++) {
        posArray[i * 3] += emberVelocities[i * 3] + Math.sin(clock + emberPhases[i]) * 0.25;
        posArray[i * 3 + 1] += emberVelocities[i * 3 + 1];

        // Wrap around vertically using framed position
        if (posArray[i * 3 + 1] > height / 2 + 25) {
          posArray[i * 3 + 1] = -height / 2 - 25;
          const pos = getFramedPosition();
          posArray[i * 3] = pos.x;
        }
        if (posArray[i * 3] < -width / 2 - 20) posArray[i * 3] = width / 2 + 20;
        if (posArray[i * 3] > width / 2 + 20) posArray[i * 3] = -width / 2 - 20;
      }
      posAttr.needsUpdate = true;

      // Animate interactive sparks
      const sparkPosAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const sparkPosArray = sparkPosAttr.array as Float32Array;

      for (let j = 0; j < maxSparks; j++) {
        if (sparkLifetimes[j] > 0) {
          sparkPosArray[j * 3] += sparkVelocities[j * 3];
          sparkPosArray[j * 3 + 1] += sparkVelocities[j * 3 + 1];
          // Gravity pull & air drag
          sparkVelocities[j * 3 + 1] -= 0.06;
          sparkVelocities[j * 3] *= 0.96;
          sparkVelocities[j * 3 + 1] *= 0.96;

          sparkLifetimes[j] -= 0.024;
          if (sparkLifetimes[j] <= 0) {
            sparkPosArray[j * 3] = 999999;
            sparkPosArray[j * 3 + 1] = 999999;
          }
        }
      }
      sparkPosAttr.needsUpdate = true;

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    // 7. Window resize handler
    const handleResize = () => {
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = height / 2;
      camera.bottom = -height / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    window.addEventListener('resize', handleResize);

    // 8. Clean up
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      if (interactive) {
        window.removeEventListener('pointermove', handlePointerMove);
      }
      emberGeo.dispose();
      emberMat.dispose();
      emberTexture.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      sparkTexture.dispose();
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [interactive]);

  return <div ref={containerRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />;
}
