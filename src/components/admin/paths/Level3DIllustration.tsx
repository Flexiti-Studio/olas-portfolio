"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface Level3DIllustrationProps {
  levelNumber: number;
  color: string;
  size?: "sm" | "lg";
  interactive?: boolean;
  isActive?: boolean;
}

export default function Level3DIllustration({
  levelNumber,
  color,
  size = "sm",
  interactive = false,
  isActive = false,
}: Level3DIllustrationProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animationFrameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    const disposables: Array<{ dispose: () => void }> = [];

    try {
      const width = container.clientWidth || (size === "lg" ? 240 : 88);
      const height = container.clientHeight || (size === "lg" ? 200 : 88);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0.35, size === "lg" ? 4.4 : 4.1);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.setClearColor(0x000000, 0);

      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
      scene.add(ambientLight);

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
      keyLight.position.set(3, 4, 5);
      scene.add(keyLight);

      const accentLight = new THREE.PointLight(new THREE.Color(color), 2.2, 12);
      accentLight.position.set(-2.5, -1.5, 3);
      scene.add(accentLight);

      const root = new THREE.Group();
      scene.add(root);

      const primaryMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        metalness: 0.45,
        roughness: 0.25,
      });
      const highlightMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.3,
        roughness: 0.2,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.22,
      });
      const wireMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        wireframe: true,
        transparent: true,
        opacity: 0.35,
      });
      disposables.push(primaryMat, highlightMat, wireMat);

      if (levelNumber === 1) {
        // Level 1: Foundation - Stepped base + rising crystal sprout + outer ring
        const baseGeo = new THREE.CylinderGeometry(0.95, 1.1, 0.24, 6);
        const base = new THREE.Mesh(baseGeo, primaryMat);
        base.position.y = -0.65;
        root.add(base);

        const crystalGeo = new THREE.OctahedronGeometry(0.62, 0);
        const crystal = new THREE.Mesh(crystalGeo, highlightMat);
        crystal.scale.set(0.85, 1.3, 0.85);
        crystal.position.y = 0.15;
        root.add(crystal);

        const ringGeo = new THREE.TorusGeometry(1.18, 0.045, 12, 48);
        const ring = new THREE.Mesh(ringGeo, primaryMat);
        ring.rotation.x = Math.PI / 2.4;
        root.add(ring);

        disposables.push(baseGeo, crystalGeo, ringGeo);
      } else if (levelNumber === 2) {
        // Level 2: Core - Interlocking gear/torus + protective inner vault core
        const outerRingGeo = new THREE.TorusGeometry(1.0, 0.14, 16, 40);
        const outerRing = new THREE.Mesh(outerRingGeo, primaryMat);
        root.add(outerRing);

        const toothGeo = new THREE.BoxGeometry(0.24, 0.24, 0.28);
        disposables.push(outerRingGeo, toothGeo);
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2;
          const tooth = new THREE.Mesh(toothGeo, primaryMat);
          tooth.position.set(Math.cos(angle) * 1.16, Math.sin(angle) * 1.16, 0);
          tooth.rotation.z = angle;
          root.add(tooth);
        }

        const vaultGeo = new THREE.IcosahedronGeometry(0.54, 0);
        const vault = new THREE.Mesh(vaultGeo, highlightMat);
        root.add(vault);
        disposables.push(vaultGeo);
      } else if (levelNumber === 3) {
        // Level 3: Advanced - Ascending growth bars + orbiting star/diamond
        const heights = [0.55, 0.95, 1.4];
        const xOffsets = [-0.65, 0, 0.65];
        heights.forEach((h, idx) => {
          const barGeo = new THREE.BoxGeometry(0.42, h, 0.42);
          const bar = new THREE.Mesh(barGeo, idx === 2 ? highlightMat : primaryMat);
          bar.position.set(xOffsets[idx], -0.75 + h / 2, 0);
          root.add(bar);
          disposables.push(barGeo);
        });

        const starGeo = new THREE.OctahedronGeometry(0.32, 0);
        const star = new THREE.Mesh(starGeo, highlightMat);
        star.position.set(0.65, 0.95, 0);
        root.add(star);

        const orbitGeo = new THREE.TorusGeometry(1.25, 0.035, 10, 48);
        const orbit = new THREE.Mesh(orbitGeo, wireMat);
        orbit.rotation.x = Math.PI / 3;
        orbit.rotation.y = -Math.PI / 6;
        root.add(orbit);

        disposables.push(starGeo, orbitGeo);
      } else {
        // Level 4: Mastery - Trophy / Crown monument with dual orbital halos
        const pedestalGeo = new THREE.CylinderGeometry(0.65, 0.85, 0.25, 24);
        const pedestal = new THREE.Mesh(pedestalGeo, primaryMat);
        pedestal.position.y = -0.75;
        root.add(pedestal);

        const cupGeo = new THREE.CylinderGeometry(0.75, 0.35, 0.85, 24);
        const cup = new THREE.Mesh(cupGeo, primaryMat);
        cup.position.y = -0.15;
        root.add(cup);

        const crownGeo = new THREE.DodecahedronGeometry(0.42, 0);
        const crown = new THREE.Mesh(crownGeo, highlightMat);
        crown.position.y = 0.62;
        root.add(crown);

        const halo1Geo = new THREE.TorusGeometry(1.2, 0.04, 12, 48);
        const halo1 = new THREE.Mesh(halo1Geo, primaryMat);
        halo1.rotation.x = Math.PI / 2.6;
        halo1.rotation.y = Math.PI / 8;
        root.add(halo1);

        const halo2Geo = new THREE.TorusGeometry(1.2, 0.03, 12, 48);
        const halo2 = new THREE.Mesh(halo2Geo, wireMat);
        halo2.rotation.x = -Math.PI / 2.6;
        halo2.rotation.y = -Math.PI / 8;
        root.add(halo2);

        disposables.push(pedestalGeo, cupGeo, crownGeo, halo1Geo, halo2Geo);
      }

      // Pointer drag rotation for interactive mode
      let isDragging = false;
      let prevX = 0;
      let prevY = 0;
      let targetRotY = 0;
      let targetRotX = 0.15;

      const onPointerDown = (e: PointerEvent) => {
        if (!interactive) return;
        isDragging = true;
        prevX = e.clientX;
        prevY = e.clientY;
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!interactive || !isDragging) return;
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        targetRotY += dx * 0.012;
        targetRotX = Math.max(-0.8, Math.min(0.8, targetRotX + dy * 0.012));
        prevX = e.clientX;
        prevY = e.clientY;
      };
      const onPointerUp = () => {
        isDragging = false;
      };

      if (interactive) {
        container.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
      }

      const clock = new THREE.Clock();
      const animate = () => {
        animationFrameId = requestAnimationFrame(animate);
        const elapsed = clock.getElapsedTime();

        if (!isDragging) {
          targetRotY += isActive ? 0.014 : 0.008;
        }
        root.rotation.y += (targetRotY - root.rotation.y) * 0.1;
        root.rotation.x += (targetRotX - root.rotation.x) * 0.1;
        root.position.y = Math.sin(elapsed * 1.8 + levelNumber) * 0.07;

        renderer?.render(scene, camera);
      };
      animate();

      const handleResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      };
      window.addEventListener("resize", handleResize);

      return () => {
        cancelAnimationFrame(animationFrameId);
        window.removeEventListener("resize", handleResize);
        if (interactive) {
          container.removeEventListener("pointerdown", onPointerDown);
          window.removeEventListener("pointermove", onPointerMove);
          window.removeEventListener("pointerup", onPointerUp);
        }
        disposables.forEach((d) => d.dispose());
        renderer?.dispose();
        if (renderer?.domElement && renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      setWebglError(true);
      return undefined;
    }
  }, [levelNumber, color, size, interactive, isActive]);

  if (webglError) {
    return (
      <div
        className="flex items-center justify-center rounded-full font-bold"
        style={{
          width: size === "lg" ? 160 : 72,
          height: size === "lg" ? 160 : 72,
          color,
        }}
      >
        0{levelNumber}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`select-none ${interactive ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${
        size === "lg" ? "w-full h-52" : "w-full h-full"
      }`}
      aria-label={`3D illustration for Level ${levelNumber}`}
    />
  );
}

