"use client";

/**
 * GalvanizeScene — WebGL hero illustration for the galvanize step.
 *
 * Vanilla Three.js inside a useEffect. No react-three-fiber.
 * All timing constants come from lib/galvanize.ts; none are duplicated here.
 *
 * Visual design:
 *  - Tesla coil (copper helix + glass sphere + plasma core) at centre
 *  - Tombstones on a copper lab ring, one per dependency
 *  - 3-strand Line2/LineMaterial lightning with bloom (UnrealBloomPass)
 *  - Colours read exclusively from CSS variables at mount
 *
 * Note: UnrealBloomPass renders to an opaque internal target, so true canvas
 * alpha is incompatible with bloom. The scene background is set to --bg and
 * the canvas edges are faded via a CSS radial-gradient mask on .galvanize-wrap.
 */

import { useEffect, useRef } from "react";
import type { ReanimationNode } from "@/lib/reanimation";
import { galvanizeState, cycleMs } from "@/lib/galvanize";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";

interface Props {
  nodes: ReanimationNode[];
  repo: string;
}

/** Parse a CSS hex colour string (#rrggbb or #rgb) to a Three.js hex number. */
function cssHex(val: string): number {
  const s = val.trim().replace(/^#/, "");
  if (s.length === 3) {
    return parseInt(s[0] + s[0] + s[1] + s[1] + s[2] + s[2], 16);
  }
  return parseInt(s.slice(0, 6), 16);
}

/** Read CSS variable values from the document root at mount time. */
function readPalette() {
  const style = getComputedStyle(document.documentElement);
  const get = (v: string) => cssHex(style.getPropertyValue(v));
  return {
    ecto: get("--ecto"),
    blood: get("--blood"),
    kiro: get("--kiro"),
    copper: get("--copper"),
    copper2: get("--copper-2"),
    bg: get("--bg"),
    text: get("--text"),
  };
}

// ─── scene geometry constants ─────────────────────────────────────────────────
const RING_RADIUS = 2.4;
const MAX_NODES = 10;
const LIGHTNING_SEGMENTS = 18;

// ─── ECG-beat helper ──────────────────────────────────────────────────────────
/** Returns 0–1: two quick peaks then silence; period ~1.2 s. */
function ecgPulse(t: number): number {
  const p = t % 1.2;
  if (p < 0.08) return p / 0.08;
  if (p < 0.16) return 1 - (p - 0.08) / 0.08;
  if (p < 0.28) return (p - 0.16) / 0.12;
  if (p < 0.40) return 1 - (p - 0.28) / 0.12;
  return 0;
}

// ─── canvas texture helpers ───────────────────────────────────────────────────

function makeTickTexture(copperHex: number): THREE.CanvasTexture {
  const size = 512;
  const cv = document.createElement("canvas");
  cv.width = size; cv.height = size;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const r = (copperHex >> 16) & 0xff;
  const g = (copperHex >> 8) & 0xff;
  const b = copperHex & 0xff;
  const copper25 = `rgba(${r},${g},${b},0.25)`;
  const copper60 = `rgba(${r},${g},${b},0.60)`;

  const cx = size / 2, cy = size / 2, rad = size * 0.46;
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    const len = major ? 18 : 10;
    const x1 = cx + Math.cos(angle) * rad;
    const y1 = cy + Math.sin(angle) * rad;
    const x2 = cx + Math.cos(angle) * (rad - len);
    const y2 = cy + Math.sin(angle) * (rad - len);
    ctx.strokeStyle = major ? copper60 : copper25;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(cv);
}

function makeLabelTexture(
  name: string,
  boneHex: number,
): THREE.CanvasTexture {
  const W = 256, H = 128;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);

  const r = (boneHex >> 16) & 0xff;
  const g = (boneHex >> 8) & 0xff;
  const b = boneHex & 0xff;

  // Engraved look: dark shadow slightly offset, then the lighter text
  ctx.font = "600 40px 'Fraunces Variable', Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // shadow / depth
  ctx.fillStyle = `rgba(0,0,0,0.55)`;
  ctx.fillText(name, W / 2 + 1, H / 2 + 1);
  // main engraved colour: bone at ~80%
  ctx.fillStyle = `rgba(${r},${g},${b},0.80)`;
  ctx.fillText(name, W / 2, H / 2);
  return new THREE.CanvasTexture(cv);
}

function makeFlashTexture(): THREE.CanvasTexture {
  const size = 128;
  const cv = document.createElement("canvas");
  cv.width = size; cv.height = size;
  const ctx = cv.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.3, "rgba(200,180,255,0.6)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(cv);
}

// ─── Tesla coil builder ───────────────────────────────────────────────────────

function buildTeslaCoil(pal: ReturnType<typeof readPalette>): THREE.Group {
  const group = new THREE.Group();

  // Dark base cylinder
  const baseGeo = new THREE.CylinderGeometry(0.22, 0.28, 0.35, 24);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1a1218,
    roughness: 0.9,
    metalness: 0.3,
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = -0.9;
  group.add(base);

  // Copper helix (TubeGeometry along a helical CatmullRomCurve3)
  const helixPoints: THREE.Vector3[] = [];
  const turns = 5;
  const helixHeight = 0.9;
  const helixR = 0.18;
  const helixSteps = turns * 24;
  for (let i = 0; i <= helixSteps; i++) {
    const t = i / helixSteps;
    const angle = t * turns * Math.PI * 2;
    helixPoints.push(new THREE.Vector3(
      Math.cos(angle) * helixR,
      -0.7 + t * helixHeight,
      Math.sin(angle) * helixR,
    ));
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPoints);
  const tubeGeo = new THREE.TubeGeometry(helixCurve, helixSteps * 2, 0.028, 8, false);
  const copperMat = new THREE.MeshStandardMaterial({
    color: pal.copper,
    metalness: 0.9,
    roughness: 0.35,
    envMapIntensity: 1.2,
  });
  const helix = new THREE.Mesh(tubeGeo, copperMat);
  group.add(helix);

  // Glass sphere (outer shell)
  const glassGeo = new THREE.SphereGeometry(0.46, 32, 32);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(pal.kiro).multiplyScalar(0.25),
    transmission: 0.6,
    roughness: 0.1,
    metalness: 0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.75,
    side: THREE.FrontSide,
  });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.y = 0.3;
  group.add(glass);

  // Inner plasma core (emissive)
  const plasmaGeo = new THREE.SphereGeometry(0.22, 20, 20);
  const plasmaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.kiro).multiplyScalar(0.4),
    emissive: new THREE.Color(pal.kiro),
    emissiveIntensity: 1.6,
    roughness: 0.1,
    metalness: 0.1,
  });
  const plasma = new THREE.Mesh(plasmaGeo, plasmaMat);
  plasma.position.y = 0.3;
  group.add(plasma);

  // Point light inside the sphere
  const sphereLight = new THREE.PointLight(pal.kiro, 3.0, 5);
  sphereLight.position.y = 0.3;
  group.add(sphereLight);

  // Store references for animation
  (group as unknown as Record<string, unknown>)._plasma = plasma;
  (group as unknown as Record<string, unknown>)._plasmaMat = plasmaMat;
  (group as unknown as Record<string, unknown>)._sphereLight = sphereLight;

  return group;
}

export function GalvanizeScene({ nodes: rawNodes, repo }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);

  const nodes = rawNodes.slice(0, MAX_NODES);

  useEffect(() => {
    const canvasRaw = canvasRef.current;
    const labelsEl = labelsRef.current;
    if (!canvasRaw || !labelsEl) return;
    const canvas: HTMLCanvasElement = canvasRaw;

    // ── palette from CSS variables ─────────────────────────────────────────────
    const pal = readPalette();

    // ── renderer ──────────────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      // alpha: false — bloom requires an opaque framebuffer; we fade edges via CSS
    });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    // Match the page's centre tone (--bg-2) so the masked canvas edge disappears.
    const sceneBg = cssHex(getComputedStyle(document.documentElement).getPropertyValue("--bg-2")) || pal.bg;
    renderer.setClearColor(sceneBg, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sceneBg);
    scene.fog = new THREE.Fog(sceneBg, 9, 24);

    // ── camera ────────────────────────────────────────────────────────────────
    const camera = new THREE.PerspectiveCamera(
      50,
      canvas.clientWidth / canvas.clientHeight,
      0.1,
      40,
    );
    // ~22° down tilt: y = sin(22°) * r
    camera.position.set(0, 2.5, 6.4);
    camera.lookAt(0, -0.45, 0);

    // ── post-processing (bloom) ───────────────────────────────────────────────
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(canvas.clientWidth, canvas.clientHeight),
      0.8,   // strength
      0.6,   // radius
      0.2,   // threshold
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    // ── lighting ──────────────────────────────────────────────────────────────
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);
    const fillLight = new THREE.DirectionalLight(pal.copper2, 1.3);
    fillLight.position.set(-3, 4, 2);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(pal.kiro, 1.1);
    rimLight.position.set(2, 3, -4);
    scene.add(rimLight);

    // ── Tesla coil (centre) ───────────────────────────────────────────────────
    const coil = buildTeslaCoil(pal);
    scene.add(coil);
    const plasma = (coil as unknown as Record<string, unknown>)._plasma as THREE.Mesh;
    const plasmaMat = (coil as unknown as Record<string, unknown>)._plasmaMat as THREE.MeshStandardMaterial;
    const coilLight = (coil as unknown as Record<string, unknown>)._sphereLight as THREE.PointLight;

    // ── lab table: copper ring + tick disc ───────────────────────────────────
    const ringGeo = new THREE.TorusGeometry(RING_RADIUS, 0.055, 12, 80);
    const ringMat = new THREE.MeshStandardMaterial({
      color: pal.copper,
      metalness: 0.9,
      roughness: 0.3,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.0;
    scene.add(ring);

    // Dark disc with tick marks
    const tickTex = makeTickTexture(pal.copper);
    const discGeo = new THREE.CylinderGeometry(RING_RADIUS + 0.1, RING_RADIUS + 0.1, 0.04, 80);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x0e0c10,
      roughness: 0.95,
      map: tickTex,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -1.02;
    scene.add(disc);

    // ── tombstones ────────────────────────────────────────────────────────────
    const n = nodes.length;
    const tombstoneGroups: THREE.Group[] = [];
    const stoneMaterials: THREE.MeshStandardMaterial[] = [];
    const lampMeshes: THREE.Mesh[] = [];
    const lampMaterials: THREE.MeshStandardMaterial[] = [];
    const lampLights: THREE.PointLight[] = [];
    const nodePositions: THREE.Vector3[] = [];
    const labelTextures: THREE.CanvasTexture[] = [];

    // bone hex for label texture
    const boneHex = cssHex(
      getComputedStyle(document.documentElement).getPropertyValue("--bone"),
    );

    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      const pos = new THREE.Vector3(
        RING_RADIUS * Math.cos(angle),
        -1.0,
        RING_RADIUS * Math.sin(angle),
      );
      nodePositions.push(pos);

      const group = new THREE.Group();
      group.position.copy(pos);

      // Tombstone body (box)
      const bodyGeo = new THREE.BoxGeometry(0.42, 0.52, 0.12);
      // Rounded top: rounded cylinder cap
      const topGeo = new THREE.SphereGeometry(0.21, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0x6a5e5c,
        roughness: 0.85,
        metalness: 0.05,
      });
      const body = new THREE.Mesh(bodyGeo, stoneMat);
      body.position.y = 0.26;
      const topCap = new THREE.Mesh(topGeo, stoneMat);
      topCap.position.y = 0.52;

      // Engraved label texture on front face
      const labelTex = makeLabelTexture(nodes[i].name, boneHex);
      labelTextures.push(labelTex);
      const labelGeo = new THREE.PlaneGeometry(0.36, 0.18);
      const labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        depthWrite: false,
      });
      const labelPlane = new THREE.Mesh(labelGeo, labelMat);
      labelPlane.position.set(0, 0.3, 0.07);

      // Small round lamp on top of tombstone
      const lampGeo = new THREE.SphereGeometry(0.085, 12, 12);
      const lampMat = new THREE.MeshStandardMaterial({
        color: pal.blood,
        emissive: new THREE.Color(pal.blood),
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.3,
      });
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.y = 0.64;
      lampMeshes.push(lamp);
      lampMaterials.push(lampMat);

      group.add(body, topCap, labelPlane, lamp);
      group.scale.setScalar(1.45);
      stoneMaterials.push(stoneMat);

      // Billboard: face the camera on Y only (applied each frame)
      scene.add(group);
      tombstoneGroups.push(group);

      // Per-node point light (dim until lit)
      const nl = new THREE.PointLight(pal.blood, 0, 2.5);
      nl.position.copy(pos);
      nl.position.y += 0.6;
      scene.add(nl);
      lampLights.push(nl);
    }

    // ── flash sprite (additive radial gradient) ───────────────────────────────
    const flashTex = makeFlashTexture();
    const flashGeo = new THREE.PlaneGeometry(1.2, 1.2);
    const flashMat = new THREE.MeshBasicMaterial({
      map: flashTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flashSprite = new THREE.Mesh(flashGeo, flashMat);
    flashSprite.renderOrder = 10;
    scene.add(flashSprite);

    // ── 3 lightning strands (Line2) ───────────────────────────────────────────
    const STRAND_COUNT = 3;
    const lightningLines: Line2[] = [];
    const lightningMats: LineMaterial[] = [];
    const lightningGeos: LineGeometry[] = [];

    // Strand config: [lineWidth, brightness 0-1]
    const strandConfig: [number, number][] = [
      [3.0, 1.0],   // bright core
      [1.5, 0.65],  // branch 1
      [1.5, 0.45],  // branch 2
    ];

    for (let s = 0; s < STRAND_COUNT; s++) {
      const geo = new LineGeometry();
      // Placeholder positions (updated each frame)
      const pts = new Array((LIGHTNING_SEGMENTS + 1) * 3).fill(0);
      geo.setPositions(pts);
      lightningGeos.push(geo);

      const mat = new LineMaterial({
        color: pal.kiro,
        linewidth: strandConfig[s][0],
        resolution: new THREE.Vector2(canvas.clientWidth, canvas.clientHeight),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      lightningMats.push(mat);

      const line = new Line2(geo, mat);
      line.visible = false;
      line.renderOrder = 5;
      scene.add(line);
      lightningLines.push(line);
    }

    // ── mouse parallax state ──────────────────────────────────────────────────
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;
    const MAX_PARALLAX = (6 * Math.PI) / 180;

    function onMouseMove(e: MouseEvent) {
      const rect = canvas.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseY = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    canvas.addEventListener("mousemove", onMouseMove);

    // ── label overlay spans ───────────────────────────────────────────────────
    const labelSpans: HTMLSpanElement[] = [];

    for (let i = 0; i < n; i++) {
      const span = document.createElement("span");
      span.style.cssText =
        "position:absolute;font-family:var(--mono);font-size:11px;color:var(--muted);" +
        "letter-spacing:0.06em;pointer-events:none;white-space:nowrap;transform:translate(-50%,-50%);";
      span.textContent = nodes[i].name;
      labelsEl.appendChild(span);
      labelSpans.push(span);
    }

    // Project world → canvas-relative CSS px; returns null when behind camera.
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
      composer.setSize(w, h);
      bloom.resolution.set(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      for (const mat of lightningMats) {
        mat.resolution.set(w, h);
      }
    });
    resizeObs.observe(canvas);

    // ── animation state ───────────────────────────────────────────────────────
    const prevLit = new Array<boolean>(n).fill(false);
    const flickerPhase = new Float32Array(n).map(() => Math.random() * Math.PI * 2);
    // "Healed" lamps stay on once lit (don't reset on cycle wrap)
    const permanentlyLit = new Array<boolean>(n).fill(false);

    let rafId: number;
    const startTime = performance.now();
    let prevTime = startTime;

    function frame() {
      rafId = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;

      const nowMs = performance.now();
      const tMs = nowMs - startTime;
      const dt = Math.min((nowMs - prevTime) / 1000, 0.1);
      prevTime = nowMs;
      const tSec = tMs / 1000;

      // ── galvanize state ──────────────────────────────────────────────────
      const gs = galvanizeState(tMs, nodes);

      // ── auto-orbit + mouse parallax ───────────────────────────────────────
      const orbitAngle = (tSec / 40) * Math.PI * 2;
      targetX += (mouseX * MAX_PARALLAX - targetX) * 0.04;
      targetY += (mouseY * MAX_PARALLAX - targetY) * 0.04;
      const camR = 6.4;
      camera.position.x = camR * Math.sin(orbitAngle + targetX);
      camera.position.z = camR * Math.cos(orbitAngle + targetX);
      camera.position.y = 2.5 + targetY * 3;
      camera.lookAt(0, -0.45, 0);

      // ── Tesla coil ECG pulse ──────────────────────────────────────────────
      const pulse = ecgPulse(tSec);
      const baseScale = 1.0 + pulse * 0.22;
      plasma.scale.setScalar(baseScale);
      plasmaMat.emissiveIntensity = 1.6 + pulse * 1.2;
      coilLight.intensity = 3.0 + pulse * 2.5;

      // ── tombstone Y-axis billboarding ─────────────────────────────────────
      for (let i = 0; i < n; i++) {
        const group = tombstoneGroups[i];
        // Face camera on Y axis only
        const dx = camera.position.x - group.position.x;
        const dz = camera.position.z - group.position.z;
        group.rotation.y = Math.atan2(dx, dz);
      }

      // ── node lamp updates ─────────────────────────────────────────────────
      for (let i = 0; i < n; i++) {
        const isLit = gs.lit[i];
        const healed = nodes[i].healed;
        const lMat = lampMaterials[i];
        const lLight = lampLights[i];

        // Detect new landing
        if (isLit && !prevLit[i]) {
          prevLit[i] = true;
          if (healed) {
            permanentlyLit[i] = true;
          }
        }
        // Cycle wrap reset — only for non-healed lamps (healed: false NEVER shows ecto)
        if (!isLit && prevLit[i] && !permanentlyLit[i]) {
          prevLit[i] = false;
        }
        if (!isLit && prevLit[i] && permanentlyLit[i]) {
          prevLit[i] = false; // allow tracking to reset, permanentlyLit stays
        }

        if (permanentlyLit[i]) {
          // Healed: lamp glows ecto
          lMat.color.set(pal.ecto);
          lMat.emissive.set(pal.ecto);
          lMat.emissiveIntensity = 2.6;
          stoneMaterials[i].emissive.set(pal.ecto);
          stoneMaterials[i].emissiveIntensity = 0.22;
          lLight.color.set(pal.ecto);
          lLight.intensity = 2.4;
        } else if (isLit && !healed) {
          // Unhealed and struck: flicker blood
          flickerPhase[i] += dt * 10;
          const flicker = 0.5 + 0.5 * Math.sin(flickerPhase[i]);
          lMat.color.set(pal.blood);
          lMat.emissive.set(pal.blood);
          lMat.emissiveIntensity = 0.4 + flicker * 0.6;
          lLight.color.set(pal.blood);
          lLight.intensity = 0.5 + flicker * 0.8;
        } else {
          // Dark / idle
          lMat.color.set(pal.blood);
          lMat.emissive.set(pal.blood);
          lMat.emissiveIntensity = 0.35;
          lLight.intensity = 0;
          stoneMaterials[i].emissiveIntensity = 0;
        }
      }

      // ── label visibility: hide when stone is behind the core ─────────────
      // "Behind" = stone dot product with camera direction is negative when
      // relative to the coil centre.
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);

      for (let i = 0; i < n; i++) {
        const isLit = gs.lit[i];
        const healed = nodes[i].healed;
        const span = labelSpans[i];

        // Vector from scene centre to stone, project onto camDir
        const toStone = nodePositions[i].clone().normalize();
        const behindCore = toStone.dot(camDir) > 0.15; // positive = same dir as camera looks → behind

        if (behindCore) {
          span.style.display = "none";
          continue;
        }

        const labelOffset = new THREE.Vector3(
          nodePositions[i].x,
          nodePositions[i].y + 1.45,
          nodePositions[i].z,
        );
        const p2 = project(labelOffset);
        if (!p2) {
          span.style.display = "none";
          continue;
        }

        span.style.left = `${p2.x}px`;
        span.style.top = `${p2.y}px`;
        span.style.display = "";

        if (permanentlyLit[i]) {
          // Healed: the stone itself turns verdigris and carries the engraved name.
          span.style.display = "none";
        } else if (isLit && !healed) {
          span.style.color = "var(--blood)";
          span.textContent = nodes[i].name + " — needs you";
        } else {
          // Dark: the name is already engraved on the stone.
          span.style.display = "none";
        }
      }

      // ── lightning (3 strands) ─────────────────────────────────────────────
      if (gs.phase === "strikes" && gs.active !== null) {
        const target = nodePositions[gs.active];
        const arc = gs.arc;

        for (let s = 0; s < STRAND_COUNT; s++) {
          lightningLines[s].visible = true;
          const pts: number[] = [];
          const spread = s === 0 ? 0.14 : 0.22 + s * 0.08;

          for (let seg = 0; seg <= LIGHTNING_SEGMENTS; seg++) {
            const frac = seg / LIGHTNING_SEGMENTS;
            const clampedFrac = Math.min(frac, arc);
            const jitter = seg > 0 && seg < LIGHTNING_SEGMENTS && frac <= arc ? spread : 0;
            // Core strand: minimal deviation; branches: more
            const bx = s === 0 ? 0 : (s === 1 ? 0.3 : -0.25) * (1 - arc) * frac;
            const by = s === 0 ? 0 : (s === 1 ? -0.2 : 0.15) * (1 - arc) * frac;
            pts.push(
              clampedFrac * target.x + (Math.random() - 0.5) * jitter + bx,
              clampedFrac * target.y + (Math.random() - 0.5) * jitter + by,
              clampedFrac * target.z + (Math.random() - 0.5) * jitter,
            );
          }
          lightningGeos[s].setPositions(pts);

          const brightness = strandConfig[s][1];
          const flick = 0.7 + Math.random() * 0.3;
          lightningMats[s].opacity = brightness * flick;

          // Mix kiro toward white for the core strand
          if (s === 0) {
            const c = new THREE.Color(pal.kiro);
            c.lerp(new THREE.Color(0xffffff), 0.55);
            lightningMats[s].color = c;
          }
        }

        // Flash sprite at landing point
        flashSprite.position.copy(target);
        flashSprite.position.y += 0.3;
        flashSprite.lookAt(camera.position);
        const flashIntensity = arc > 0.85 ? (arc - 0.85) / 0.15 : 0;
        flashMat.opacity = flashIntensity * (0.5 + Math.random() * 0.5);
      } else {
        for (const line of lightningLines) line.visible = false;
        flashMat.opacity *= 0.85; // fade out
      }

      composer.render();
    }

    rafId = requestAnimationFrame(frame);

    // ── cleanup ───────────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObs.disconnect();
      canvas.removeEventListener("mousemove", onMouseMove);

      // Dispose coil geometries / materials
      coil.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });

      // Tombstones
      for (let i = 0; i < n; i++) {
        tombstoneGroups[i].traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
        labelTextures[i].dispose();
        lampLights[i].dispose?.();
      }

      // Lab table
      ringGeo.dispose(); ringMat.dispose();
      discGeo.dispose(); discMat.dispose();
      tickTex.dispose();

      // Flash sprite
      flashGeo.dispose(); flashMat.dispose(); flashTex.dispose();

      // Lightning
      for (let s = 0; s < STRAND_COUNT; s++) {
        lightningGeos[s].dispose();
        lightningMats[s].dispose();
      }

      // Composer render targets
      composer.dispose();
      renderer.dispose();

      // Label spans
      while (labelsEl.firstChild) labelsEl.removeChild(labelsEl.firstChild);
    };
  // Run once — nodes and repo are stable references from getSpecimen
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="galvanize-wrap" style={{ position: "relative", width: 520, height: 520, flexShrink: 0 }}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ display: "block", width: "100%", height: "100%" }}
      />
      <div
        ref={labelsRef}
        style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}
      />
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
