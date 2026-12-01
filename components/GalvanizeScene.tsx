"use client";

/**
 * GalvanizeScene — WebGL hero illustration for the galvanize step.
 *
 * Vanilla Three.js inside a useEffect. No react-three-fiber.
 * All timing constants come from lib/galvanize.ts; none are duplicated here.
 */

import { useEffect, useRef } from "react";
import type { ReanimationNode } from "@/lib/reanimation";
import { galvanizeState, cycleMs } from "@/lib/galvanize";
import * as THREE from "three";

interface Props {
  nodes: ReanimationNode[];
  repo: string;
}

// ─── palette (mirrors CSS variables) ──────────────────────────────────────────
const C_ECTO = 0x8dff5c;
const C_BLOOD = 0xff4d5e;
const C_FOG = 0x050807;
const C_LIGHTNING = 0xe9ffd9;
const C_TOMBSTONE = 0x3a0d12;
const C_TOMBSTONE_EMISSIVE = 0xff4d5e;

// ─── scene geometry constants ─────────────────────────────────────────────────
const RING_RADIUS = 2.6;
const RING_TILT = (20 * Math.PI) / 180;
const MAX_NODES = 10;

// ─── ECG-beat helper ──────────────────────────────────────────────────────────
/** Returns a 0–1 scale pulse: two quick peaks then a pause, period ~1.2s */
function ecgPulse(t: number): number {
  const p = t % 1.2;
  if (p < 0.08) return p / 0.08;
  if (p < 0.16) return 1 - (p - 0.08) / 0.08;
  if (p < 0.28) return (p - 0.16) / 0.12;
  if (p < 0.40) return 1 - (p - 0.28) / 0.12;
  return 0;
}

export function GalvanizeScene({ nodes: rawNodes, repo }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);

  // Cap to 10
  const nodes = rawNodes.slice(0, MAX_NODES);

  useEffect(() => {
    const canvasRaw = canvasRef.current;
    const labelsEl = labelsRef.current;
    if (!canvasRaw || !labelsEl) return;
    // Alias to a narrowed non-null constant so TypeScript accepts it in closures.
    const canvas: HTMLCanvasElement = canvasRaw;

    // ── renderer ──────────────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(C_FOG, 8, 22);

    // ── camera ────────────────────────────────────────────────────────────────
    const camera = new THREE.PerspectiveCamera(
      50,
      canvas.clientWidth / canvas.clientHeight,
      0.1,
      40,
    );
    camera.position.set(0, 0.8, 7);
    camera.lookAt(0, 0, 0);

    // ── lighting ──────────────────────────────────────────────────────────────
    const ambient = new THREE.AmbientLight(0xffffff, 0.15);
    scene.add(ambient);
    const coreLight = new THREE.PointLight(C_ECTO, 2.5, 6);
    coreLight.position.set(0, 0, 0);
    scene.add(coreLight);

    // ── core: wireframe icosahedron + inner sphere ─────────────────────────────
    const icoGeo = new THREE.IcosahedronGeometry(0.9, 0);
    const icoMat = new THREE.MeshBasicMaterial({
      color: C_ECTO,
      wireframe: true,
      transparent: true,
      opacity: 0.18,
    });
    const icoMesh = new THREE.Mesh(icoGeo, icoMat);
    scene.add(icoMesh);

    const sphereGeo = new THREE.SphereGeometry(0.42, 20, 20);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0x1a3a10,
      emissive: new THREE.Color(C_ECTO),
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.4,
    });
    const coreSphere = new THREE.Mesh(sphereGeo, sphereMat);
    scene.add(coreSphere);

    // ── particle field (ambient green drift) ─────────────────────────────────
    const PARTICLE_COUNT = 250;
    const particleGeo = new THREE.BufferGeometry();
    const pPositions = new Float32Array(PARTICLE_COUNT * 3);
    const pSeeds = new Float32Array(PARTICLE_COUNT); // random speed seed
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 7;
      pPositions[i * 3 + 1] = (Math.random() - 0.5) * 7;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 7;
      pSeeds[i] = 0.015 + Math.random() * 0.025;
    }
    particleGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: C_ECTO,
      size: 0.05,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // ── node ring ─────────────────────────────────────────────────────────────
    const n = nodes.length;

    // Build a tombstone for each node: box body + half-cylinder top
    const tombstones: THREE.Group[] = [];
    const greenSpheres: THREE.Mesh[] = [];
    const nodeLights: THREE.PointLight[] = [];
    const nodePositions: THREE.Vector3[] = [];
    // For burst particles per node
    const burstGeos: (THREE.BufferGeometry | null)[] = [];
    const burstMeshes: (THREE.Points | null)[] = [];
    const burstVelocities: (Float32Array | null)[] = [];

    for (let i = 0; i < n; i++) {
      const angle = (-Math.PI / 2) + (2 * Math.PI * i) / n;
      // Ring tilted ~20° on X
      const rx = RING_RADIUS * Math.cos(angle);
      const ry = RING_RADIUS * Math.sin(angle) * Math.cos(RING_TILT);
      const rz = -RING_RADIUS * Math.sin(angle) * Math.sin(RING_TILT);
      const pos = new THREE.Vector3(rx, ry, rz);
      nodePositions.push(pos);

      // Tombstone group
      const group = new THREE.Group();
      group.position.copy(pos);

      const bodyGeo = new THREE.BoxGeometry(0.28, 0.32, 0.1);
      const topGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12, 1, false, 0, Math.PI);
      const stoneMat = new THREE.MeshStandardMaterial({
        color: C_TOMBSTONE,
        emissive: new THREE.Color(C_TOMBSTONE_EMISSIVE),
        emissiveIntensity: 0.12,
        roughness: 0.9,
      });
      const body = new THREE.Mesh(bodyGeo, stoneMat);
      body.position.y = -0.07;
      const top = new THREE.Mesh(topGeo, stoneMat);
      top.position.y = 0.09;
      top.rotation.z = Math.PI; // flat side down
      group.add(body, top);
      scene.add(group);
      tombstones.push(group);

      // Green sphere (hidden until healed strike lands)
      const gsGeo = new THREE.SphereGeometry(0.22, 14, 14);
      const gsMat = new THREE.MeshStandardMaterial({
        color: 0x0d2a06,
        emissive: new THREE.Color(C_ECTO),
        emissiveIntensity: 1.4,
        roughness: 0.2,
        metalness: 0.5,
        transparent: true,
        opacity: 0,
      });
      const gs = new THREE.Mesh(gsGeo, gsMat);
      gs.position.copy(pos);
      gs.scale.setScalar(0);
      scene.add(gs);
      greenSpheres.push(gs);

      // Per-node flash light
      const nl = new THREE.PointLight(C_ECTO, 0, 3.5);
      nl.position.copy(pos);
      scene.add(nl);
      nodeLights.push(nl);

      // Burst particles (20 tiny points)
      const BURST_COUNT = 20;
      const bGeo = new THREE.BufferGeometry();
      const bPos = new Float32Array(BURST_COUNT * 3);
      for (let p = 0; p < BURST_COUNT; p++) {
        bPos[p * 3] = pos.x;
        bPos[p * 3 + 1] = pos.y;
        bPos[p * 3 + 2] = pos.z;
      }
      bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
      const bMat = new THREE.PointsMaterial({
        color: C_ECTO,
        size: 0.07,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const burst = new THREE.Points(bGeo, bMat);
      scene.add(burst);
      burstGeos.push(bGeo);
      burstMeshes.push(burst);

      // Burst velocity per particle
      const bVel = new Float32Array(BURST_COUNT * 3);
      for (let p = 0; p < BURST_COUNT; p++) {
        bVel[p * 3] = (Math.random() - 0.5) * 0.06;
        bVel[p * 3 + 1] = (Math.random() - 0.5) * 0.06;
        bVel[p * 3 + 2] = (Math.random() - 0.5) * 0.06;
      }
      burstVelocities.push(bVel);
    }

    // ── lightning geometry ────────────────────────────────────────────────────
    const LIGHTNING_SEGMENTS = 14;
    const lightningGeo = new THREE.BufferGeometry();
    const lightningPos = new Float32Array((LIGHTNING_SEGMENTS + 1) * 3);
    lightningGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(lightningPos, 3),
    );
    const lightningMat = new THREE.LineBasicMaterial({
      color: C_LIGHTNING,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lightning = new THREE.Line(lightningGeo, lightningMat);
    lightning.visible = false;
    scene.add(lightning);

    // ── mouse parallax state ──────────────────────────────────────────────────
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;
    const MAX_PARALLAX = (6 * Math.PI) / 180; // ±6°

    function onMouseMove(e: MouseEvent) {
      const rect = canvas.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseY = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    canvas.addEventListener("mousemove", onMouseMove);

    // ── label span management ─────────────────────────────────────────────────
    const labelSpans: HTMLSpanElement[] = [];
    const repoSpan = document.createElement("span");
    repoSpan.textContent = repo.replace(/\/.*/, "") === repo ? repo : repo.split("/")[1] ?? repo;
    repoSpan.style.cssText = "position:absolute;font-family:var(--mono);font-size:11px;color:var(--ecto);letter-spacing:0.08em;pointer-events:none;white-space:nowrap;text-shadow:0 0 8px rgba(141,255,92,0.6);transform:translate(-50%,-50%)";
    labelsEl.appendChild(repoSpan);

    for (let i = 0; i < n; i++) {
      const span = document.createElement("span");
      span.textContent = nodes[i].name;
      span.style.cssText = "position:absolute;font-family:var(--mono);font-size:11px;color:var(--muted);letter-spacing:0.06em;pointer-events:none;white-space:nowrap;transform:translate(-50%,-50%)";
      labelsEl.appendChild(span);
      labelSpans.push(span);
    }

    // Project a world position to canvas-relative CSS px
    function project(v: THREE.Vector3): { x: number; y: number } | null {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const ndc = v.clone().project(camera);
      if (ndc.z > 1) return null;
      return {
        x: ((ndc.x + 1) / 2) * w,
        y: ((-ndc.y + 1) / 2) * h,
      };
    }

    // ── IntersectionObserver — pause when off-screen ──────────────────────────
    let visible = true;
    const observer = new IntersectionObserver(
      (entries) => { visible = entries[0].isIntersecting; },
      { threshold: 0.01 },
    );
    observer.observe(canvas);

    // ── ResizeObserver ────────────────────────────────────────────────────────
    const resizeObs = new ResizeObserver(() => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    resizeObs.observe(canvas);

    // ── burst state tracker ───────────────────────────────────────────────────
    const burstActive = new Array<boolean>(n).fill(false);
    const burstAge = new Float32Array(n); // seconds since burst triggered

    // ── previous lit state to detect new landings ─────────────────────────────
    const prevLit = new Array<boolean>(n).fill(false);

    // ── flicker state for unhealed nodes ─────────────────────────────────────
    const flickerPhase = new Float32Array(n).map(() => Math.random() * Math.PI * 2);

    let rafId: number;
    const startTime = performance.now();
    let prevTime = startTime;

    function frame() {
      rafId = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;

      const nowMs = performance.now();
      const tMs = nowMs - startTime;
      const dt = (nowMs - prevTime) / 1000; // seconds
      prevTime = nowMs;
      const tSec = tMs / 1000;

      // ── galvanize state ──────────────────────────────────────────────────────
      const gs = galvanizeState(tMs, nodes);

      // ── auto-orbit ───────────────────────────────────────────────────────────
      const orbitAngle = (tSec / 40) * Math.PI * 2;
      targetX += (mouseX * MAX_PARALLAX - targetX) * 0.04;
      targetY += (mouseY * MAX_PARALLAX - targetY) * 0.04;
      const camR = 7;
      camera.position.x = camR * Math.sin(orbitAngle + targetX);
      camera.position.z = camR * Math.cos(orbitAngle + targetX);
      camera.position.y = 0.8 + targetY * 3;
      camera.lookAt(0, 0, 0);

      // ── core pulse ───────────────────────────────────────────────────────────
      const pulse = ecgPulse(tSec);
      const baseScale = 1.0 + pulse * 0.18;
      coreSphere.scale.setScalar(baseScale);
      icoMesh.scale.setScalar(1 + pulse * 0.08);
      sphereMat.emissiveIntensity = 0.9 + pulse * 0.6;
      coreLight.intensity = 2.5 + pulse * 1.5;

      // ── particle drift ───────────────────────────────────────────────────────
      const pBuf = particleGeo.attributes["position"] as THREE.BufferAttribute;
      const pArr = pBuf.array as Float32Array;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        pArr[i * 3 + 1] += pSeeds[i] * dt * 60 * 0.016;
        if (pArr[i * 3 + 1] > 3.5) pArr[i * 3 + 1] = -3.5;
      }
      pBuf.needsUpdate = true;

      // ── node updates ─────────────────────────────────────────────────────────
      for (let i = 0; i < n; i++) {
        const isLit = gs.lit[i];
        const healed = nodes[i].healed;
        const tsGroup = tombstones[i];
        const gs2 = greenSpheres[i];
        const nl = nodeLights[i];

        // Detect new landing
        if (isLit && !prevLit[i]) {
          prevLit[i] = true;
          if (healed) {
            burstActive[i] = true;
            burstAge[i] = 0;
            // Reset burst particle positions
            const bGeo = burstGeos[i];
            if (bGeo) {
              const bBuf = bGeo.attributes["position"] as THREE.BufferAttribute;
              const bArr = bBuf.array as Float32Array;
              const bVel = burstVelocities[i]!;
              for (let p = 0; p < 20; p++) {
                bArr[p * 3] = nodePositions[i].x;
                bArr[p * 3 + 1] = nodePositions[i].y;
                bArr[p * 3 + 2] = nodePositions[i].z;
                // Randomise velocity again
                bVel[p * 3] = (Math.random() - 0.5) * 0.06;
                bVel[p * 3 + 1] = (Math.random() - 0.5) * 0.06;
                bVel[p * 3 + 2] = (Math.random() - 0.5) * 0.06;
              }
              bBuf.needsUpdate = true;
            }
          }
        }

        // Reset when cycle wraps
        if (!isLit && prevLit[i]) {
          prevLit[i] = false;
          burstActive[i] = false;
          // Reset tombstone / sphere visibility
          tsGroup.visible = true;
          const tsMat = (tsGroup.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
          tsMat.transparent = true;
          tsMat.opacity = 1;
          const gsMat2 = gs2.material as THREE.MeshStandardMaterial;
          gsMat2.opacity = 0;
          gs2.scale.setScalar(0);
          nl.intensity = 0;
        }

        if (isLit && healed) {
          // Fade tombstone out, sphere in
          const tsMat = (tsGroup.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
          const targetOpacity = 0;
          tsMat.opacity += (targetOpacity - tsMat.opacity) * 0.08;
          tsGroup.children.forEach((c) => {
            (c as THREE.Mesh).material = tsMat;
          });

          const gsMat2 = gs2.material as THREE.MeshStandardMaterial;
          gsMat2.opacity = Math.min(gsMat2.opacity + 0.06, 1);
          const targetScale = 1;
          const curScale = gs2.scale.x;
          gs2.scale.setScalar(curScale + (targetScale - curScale) * 0.1);

          nl.intensity = Math.min(nl.intensity + 0.15, 1.8);
          nl.color.set(C_ECTO);
        } else if (isLit && !healed) {
          // Unhealed: flicker red tombstone
          flickerPhase[i] += dt * 8;
          const flicker = 0.12 + 0.1 * Math.sin(flickerPhase[i]);
          const tsMat = (tsGroup.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
          tsMat.emissiveIntensity = flicker;
          tsGroup.children.forEach((c) => { (c as THREE.Mesh).material = tsMat; });
          nl.intensity = flicker * 0.5;
          nl.color.set(C_BLOOD);
        }

        // Burst particle animation
        if (burstActive[i] && healed) {
          burstAge[i] += dt;
          const age = burstAge[i];
          const lifespan = 0.8;
          const bGeo = burstGeos[i];
          const burst = burstMeshes[i];
          if (bGeo && burst) {
            const bBuf = bGeo.attributes["position"] as THREE.BufferAttribute;
            const bArr = bBuf.array as Float32Array;
            const bVel = burstVelocities[i]!;
            for (let p = 0; p < 20; p++) {
              bArr[p * 3] += bVel[p * 3];
              bArr[p * 3 + 1] += bVel[p * 3 + 1];
              bArr[p * 3 + 2] += bVel[p * 3 + 2];
            }
            bBuf.needsUpdate = true;
            const bMat2 = burst.material as THREE.PointsMaterial;
            bMat2.opacity = Math.max(0, 0.9 * (1 - age / lifespan));
            if (age > lifespan) burstActive[i] = false;
          }
        }
      }

      // ── lightning ─────────────────────────────────────────────────────────
      if (gs.phase === "strikes" && gs.active !== null) {
        lightning.visible = true;
        const target = nodePositions[gs.active];
        const arc = gs.arc;
        const lBuf = lightningGeo.attributes["position"] as THREE.BufferAttribute;
        const lArr = lBuf.array as Float32Array;

        for (let s = 0; s <= LIGHTNING_SEGMENTS; s++) {
          const frac = s / LIGHTNING_SEGMENTS;
          if (frac > arc) {
            // Clamp remaining points to tip
            const prevFrac = (s - 1) / LIGHTNING_SEGMENTS;
            const tipT = Math.min(arc, prevFrac + 1 / LIGHTNING_SEGMENTS);
            lArr[s * 3] = tipT * target.x;
            lArr[s * 3 + 1] = tipT * target.y;
            lArr[s * 3 + 2] = tipT * target.z;
            continue;
          }
          // Jagged offset (regenerated every frame = jitter)
          const jitter = s > 0 && s < LIGHTNING_SEGMENTS ? 0.18 : 0;
          lArr[s * 3] = frac * target.x + (Math.random() - 0.5) * jitter;
          lArr[s * 3 + 1] = frac * target.y + (Math.random() - 0.5) * jitter;
          lArr[s * 3 + 2] = frac * target.z + (Math.random() - 0.5) * jitter;
        }
        lBuf.needsUpdate = true;
        lightningMat.opacity = 0.7 + Math.random() * 0.3;
      } else {
        lightning.visible = false;
      }

      // ── label projection ───────────────────────────────────────────────────
      // Core/repo label
      const coreProj = project(new THREE.Vector3(0, 1.1, 0));
      if (coreProj) {
        repoSpan.style.left = `${coreProj.x}px`;
        repoSpan.style.top = `${coreProj.y}px`;
        repoSpan.style.display = "";
      } else {
        repoSpan.style.display = "none";
      }

      for (let i = 0; i < n; i++) {
        const isLit = gs.lit[i];
        const healed = nodes[i].healed;
        const labelOffset = new THREE.Vector3(
          nodePositions[i].x,
          nodePositions[i].y - 0.52,
          nodePositions[i].z,
        );
        const p2 = project(labelOffset);
        const span = labelSpans[i];
        if (p2) {
          span.style.left = `${p2.x}px`;
          span.style.top = `${p2.y}px`;
          span.style.display = "";
          if (isLit && healed) {
            span.style.color = "var(--ecto)";
          } else if (isLit && !healed) {
            span.style.color = "var(--blood)";
            span.textContent = nodes[i].name + " — needs you";
          } else {
            span.style.color = "var(--muted)";
            span.textContent = nodes[i].name;
          }
        } else {
          span.style.display = "none";
        }
      }

      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(frame);

    // ── cleanup ───────────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObs.disconnect();
      canvas.removeEventListener("mousemove", onMouseMove);

      // Dispose geometries and materials
      icoGeo.dispose();
      icoMat.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      lightningGeo.dispose();
      lightningMat.dispose();
      for (let i = 0; i < n; i++) {
        tombstones[i].children.forEach((c) => {
          const m = c as THREE.Mesh;
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        });
        const gsGeo2 = greenSpheres[i].geometry;
        const gsMat2 = greenSpheres[i].material as THREE.Material;
        gsGeo2.dispose();
        gsMat2.dispose();
        burstGeos[i]?.dispose();
        (burstMeshes[i]?.material as THREE.Material | undefined)?.dispose();
      }
      renderer.dispose();

      // Remove label spans
      while (labelsEl.firstChild) labelsEl.removeChild(labelsEl.firstChild);
    };
  // Run once — nodes and repo are stable references from getSpecimen
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="galvanize-wrap"
      style={{ position: "relative", width: 520, height: 520, flexShrink: 0 }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ display: "block", width: "100%", height: "100%" }}
      />
      {/* Label overlay — absolutely positioned spans projected each frame */}
      <div
        ref={labelsRef}
        style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}
      />
      {/* Visually hidden accessibility sentence */}
      <span
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          clip: "rect(0,0,0,0)",
          whiteSpace: "nowrap",
        }}
      >
        Animation: five dead dependencies of the synthetic crypt-keeper specimen
        are replaced or removed by the engine and turn green.
      </span>
    </div>
  );
}
