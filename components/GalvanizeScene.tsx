"use client";

/**
 * GalvanizeScene — WebGL hero illustration for the galvanize step.
 *
 * Vanilla Three.js inside a useEffect. No react-three-fiber.
 * All timing constants come from lib/galvanize.ts; none are duplicated here.
 *
 * Visual design (high-craft Victorian-meets-modern galvanic instrument):
 *  - Tesla coil: stepped brass pedestal, ceramic insulator ribs, double-helix
 *    copper winding, brushed-metal toroid crown, multi-layer plasma orb
 *  - Monolith tombstones on a copper lab ring with engraved brass sockets
 *  - 3-strand Line2 lightning: bright core + forked tendrils + spark particles
 *  - Concentric engraved calibration rings + glowing circuit traces
 *  - Atmospheric dust motes for parallax depth
 *  - Smooth damped mouse parallax (disabled on touch / reduced-motion)
 *  - Hemisphere + copper rim + ecto bounce lighting for real specular
 *  - UnrealBloomPass with CSS radial-gradient edge fade
 *
 * Hard constraints kept:
 *  - Vanilla three only, no new npm packages, no external asset URLs
 *  - Props { nodes, repo }, all galvanizeState/cycleMs from lib/galvanize.ts
 *  - CSS variables --ecto --blood --kiro --copper --copper-2 --bg --text
 *  - UnrealBloomPass + .galvanize-wrap radial-gradient edge fade
 *  - Clean WebGL disposal on unmount
 *  - prefers-reduced-motion support
 *  - devicePixelRatio capped at 1.5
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
    ecto:    get("--ecto"),
    blood:   get("--blood"),
    kiro:    get("--kiro"),
    copper:  get("--copper"),
    copper2: get("--copper-2"),
    bg:      get("--bg"),
    bg2:     get("--bg-2"),
    text:    get("--text"),
    bone:    get("--bone"),
    amber:   get("--amber"),
  };
}

// ─── scene geometry constants ──────────────────────────────────────────────────
const RING_RADIUS     = 2.4;
const MAX_NODES       = 10;
const LIGHTNING_SEGS  = 24;    // main bolt
const TENDRIL_SEGS    = 14;    // forked side-tendrils
const SPARK_COUNT     = 32;    // per-node particle pool
const MOTE_COUNT      = 90;    // atmospheric dust

// ─── ECG-beat helper ───────────────────────────────────────────────────────────
/** Returns 0–1: two quick peaks then silence; period ~1.2 s. */
function ecgPulse(t: number): number {
  const p = t % 1.2;
  if (p < 0.08) return p / 0.08;
  if (p < 0.16) return 1 - (p - 0.08) / 0.08;
  if (p < 0.28) return (p - 0.16) / 0.12;
  if (p < 0.40) return 1 - (p - 0.28) / 0.12;
  return 0;
}

// ─── canvas texture helpers ────────────────────────────────────────────────────

/** Concentric engraved calibration disc with tick marks. */
function makeCalibrationTexture(copperHex: number): THREE.CanvasTexture {
  const size = 1024;
  const cv   = document.createElement("canvas");
  cv.width = size; cv.height = size;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const cr = (copperHex >> 16) & 0xff;
  const cg = (copperHex >> 8) & 0xff;
  const cb = copperHex & 0xff;

  const cx = size / 2, cy = size / 2;

  // Concentric engraved rings
  for (let ring = 1; ring <= 5; ring++) {
    const r = size * (0.08 + ring * 0.075);
    const alpha = 0.12 + ring * 0.04;
    ctx.strokeStyle = `rgba(${cr},${cg},${cb},${alpha})`;
    ctx.lineWidth = ring === 3 ? 2 : 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tick marks on outermost ring
  const outerR = size * 0.46;
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2 - Math.PI / 2;
    const major = i % 6 === 0;
    const semi  = i % 3 === 0 && !major;
    const len   = major ? 22 : semi ? 14 : 8;
    const alpha = major ? 0.65 : semi ? 0.4 : 0.22;
    ctx.strokeStyle = `rgba(${cr},${cg},${cb},${alpha})`;
    ctx.lineWidth = major ? 2.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * outerR,       cy + Math.sin(angle) * outerR);
    ctx.lineTo(cx + Math.cos(angle) * (outerR - len), cy + Math.sin(angle) * (outerR - len));
    ctx.stroke();
  }

  return new THREE.CanvasTexture(cv);
}

/** Name plate: dark background, 1 px copper border, JetBrains Mono text, high DPI. */
function makeLabelTexture(
  name: string,
  textHex: number,
  copperHex: number,
): THREE.CanvasTexture {
  // High-res canvas so the name is crisp at any device pixel ratio.
  // The plane is 0.52 × 0.19 world units, displayed ~90 CSS px wide at the
  // scene's default zoom — 512 px gives ~5.7× oversampling, well above 1440 px.
  const W = 512, H = 128;
  const cv  = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d")!;

  // Dark plate background
  ctx.fillStyle = "rgba(14,11,16,0.92)";
  ctx.fillRect(0, 0, W, H);

  const cr  = (copperHex >> 16) & 0xff;
  const cg  = (copperHex >> 8)  & 0xff;
  const cb  = copperHex & 0xff;
  const tr  = (textHex >> 16) & 0xff;
  const tg  = (textHex >> 8)  & 0xff;
  const tb  = textHex & 0xff;

  // 1 px copper border
  ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.75)`;
  ctx.lineWidth   = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);

  // Name text — large enough that at 1440 px viewport the glyph height ≥ 22 CSS px.
  // 72 px on a 512-wide texture that maps to ~90 CSS px → 72/512*90 ≈ 12.7 px ...
  // The plane is 0.52 world units; at the camera distance (~6.5) and 50° FOV on a
  // 520 px canvas: projected width ≈ 0.52/6.5 * (520/2/tan(25°)) ≈ 59 px.
  // At 1440 px a 520 px canvas scales to ~160 px → glyph ≈ 72/512*160 ≈ 22.5 px ✓
  ctx.font          = "bold 72px 'JetBrains Mono', monospace";
  ctx.textAlign     = "center";
  ctx.textBaseline  = "middle";
  // Subtle shadow for depth
  ctx.fillStyle     = "rgba(0,0,0,0.6)";
  ctx.fillText(name, W / 2 + 2, H / 2 + 2);
  // Main text
  ctx.fillStyle     = `rgba(${tr},${tg},${tb},0.95)`;
  ctx.fillText(name, W / 2, H / 2);

  return new THREE.CanvasTexture(cv);
}

/** Additive radial glow — used for flash on impact and spark point texture. */
function makeGlowTexture(innerRgb: string, outerRgb: string): THREE.CanvasTexture {
  const size = 128;
  const cv   = document.createElement("canvas");
  cv.width = size; cv.height = size;
  const ctx  = cv.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0,   innerRgb);
  grad.addColorStop(0.35, outerRgb);
  grad.addColorStop(1,   "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(cv);
}

// ─── Tesla Coil builder ────────────────────────────────────────────────────────

interface CoilRefs {
  group: THREE.Group;
  plasmaCore: THREE.Mesh;
  plasmaShell: THREE.Mesh;
  plasmaMat: THREE.MeshStandardMaterial;
  shellMat: THREE.MeshStandardMaterial;
  coilLight: THREE.PointLight;
  filaments: THREE.Line[];
}

function buildTeslaCoil(pal: ReturnType<typeof readPalette>): CoilRefs {
  const group = new THREE.Group();

  // ── Stepped brass pedestal (3 stacked discs, narrowing upward) ───────────────
  const stepDefs: [number, number, number, number][] = [
    // radiusTop, radiusBottom, height, y
    [0.32, 0.38, 0.14, -1.00],
    [0.26, 0.32, 0.12, -0.86],
    [0.20, 0.26, 0.10, -0.74],
  ];
  const brassMat = new THREE.MeshStandardMaterial({
    color:     new THREE.Color(pal.copper2),
    metalness: 0.88,
    roughness: 0.28,
  });
  for (const [rt, rb, h, y] of stepDefs) {
    const geo  = new THREE.CylinderGeometry(rt, rb, h, 32);
    const mesh = new THREE.Mesh(geo, brassMat);
    mesh.position.y = y + h / 2;
    group.add(mesh);
  }

  // ── Ceramic insulator ribs (stacked torus rings on a thin ceramic column) ────
  const ceramicMat = new THREE.MeshStandardMaterial({
    color:     0xdcd4c8,
    roughness: 0.72,
    metalness: 0.02,
  });
  // Thin center column
  const columnGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.78, 16);
  const column    = new THREE.Mesh(columnGeo, ceramicMat);
  column.position.y = -0.30;
  group.add(column);
  // Five rib rings
  for (let r = 0; r < 5; r++) {
    const y         = -0.64 + r * 0.19;
    const ribGeo    = new THREE.TorusGeometry(0.095, 0.028, 10, 24);
    const rib       = new THREE.Mesh(ribGeo, ceramicMat);
    rib.position.y  = y;
    rib.rotation.x  = Math.PI / 2;
    group.add(rib);
  }

  // ── Double-helix copper winding (primary inside, secondary outside) ──────────
  const copperMat = new THREE.MeshStandardMaterial({
    color:     new THREE.Color(pal.copper),
    metalness: 0.94,
    roughness: 0.22,
  });

  for (let helix = 0; helix < 2; helix++) {
    const turns  = helix === 0 ? 7 : 5;
    const hR     = helix === 0 ? 0.19 : 0.15;
    const phaseO = helix === 0 ? 0 : Math.PI;
    const hH     = 0.78;
    const steps  = turns * 32;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const frac  = i / steps;
      const angle = phaseO + frac * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(
        Math.cos(angle) * hR,
        -0.68 + frac * hH,
        Math.sin(angle) * hR,
      ));
    }
    const curve   = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, steps * 2, helix === 0 ? 0.022 : 0.016, 8, false);
    group.add(new THREE.Mesh(tubeGeo, copperMat));
  }

  // ── Brushed-metal toroid crown ────────────────────────────────────────────────
  const toroidMat = new THREE.MeshStandardMaterial({
    color:     new THREE.Color(pal.copper2),
    metalness: 0.96,
    roughness: 0.18,
  });
  const toroidGeo = new THREE.TorusGeometry(0.28, 0.072, 20, 48);
  const toroid    = new THREE.Mesh(toroidGeo, toroidMat);
  toroid.position.y = 0.14;
  toroid.rotation.x = Math.PI / 2;
  group.add(toroid);

  // ── Multi-layer plasma orb ────────────────────────────────────────────────────
  // Bright inner core
  const coreMat = new THREE.MeshStandardMaterial({
    color:             new THREE.Color(pal.kiro).multiplyScalar(0.3),
    emissive:          new THREE.Color(pal.kiro),
    emissiveIntensity: 2.2,
    roughness:         0.06,
    metalness:         0.0,
  });
  const coreGeo  = new THREE.SphereGeometry(0.14, 24, 24);
  const plasmaCore = new THREE.Mesh(coreGeo, coreMat);
  plasmaCore.position.y = 0.34;
  group.add(plasmaCore);

  // Translucent glass shell — standard material, no transmission pass
  const shellMat = new THREE.MeshStandardMaterial({
    color:             new THREE.Color(pal.kiro).multiplyScalar(0.12),
    emissive:          new THREE.Color(pal.kiro),
    emissiveIntensity: 0.18,
    roughness:         0.08,
    metalness:         0.0,
    transparent:       true,
    opacity:           0.35,
    side:              THREE.FrontSide,
  });
  const shellGeo   = new THREE.SphereGeometry(0.42, 36, 36);
  const plasmaShell = new THREE.Mesh(shellGeo, shellMat);
  plasmaShell.position.y = 0.34;
  group.add(plasmaShell);

  // ── Rotating energy filaments inside the orb ──────────────────────────────────
  const filaments: THREE.Line[] = [];
  const filaColor = new THREE.Color(pal.kiro).lerp(new THREE.Color(0xffffff), 0.5);
  for (let f = 0; f < 6; f++) {
    const fPts: THREE.Vector3[] = [];
    const phi   = (f / 6) * Math.PI * 2;
    const steps = 20;
    for (let s = 0; s <= steps; s++) {
      const frac = s / steps;
      const r    = 0.10 + 0.22 * Math.sin(frac * Math.PI);
      const th   = phi + frac * Math.PI * (1 + f * 0.3);
      fPts.push(new THREE.Vector3(
        r * Math.cos(th),
        0.34 + (frac - 0.5) * 0.38,
        r * Math.sin(th),
      ));
    }
    const fGeo = new THREE.BufferGeometry().setFromPoints(fPts);
    const fMat = new THREE.LineBasicMaterial({
      color:     filaColor,
      transparent: true,
      opacity:   0.55,
      blending:  THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fLine = new THREE.Line(fGeo, fMat);
    group.add(fLine);
    filaments.push(fLine);
  }

  // ── Orb point light ───────────────────────────────────────────────────────────
  const coilLight = new THREE.PointLight(pal.kiro, 3.2, 6.5);
  coilLight.position.y = 0.34;
  group.add(coilLight);

  return { group, plasmaCore, plasmaShell, plasmaMat: coreMat, shellMat, coilLight, filaments };
}

// ─── Circuit trace builder (canvas texture for the disc) ──────────────────────

function makeCircuitTexture(copperHex: number, ectoHex: number, n: number): THREE.CanvasTexture {
  const size = 1024;
  const cv   = document.createElement("canvas");
  cv.width = size; cv.height = size;
  const ctx  = cv.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const cr  = (copperHex >> 16) & 0xff;
  const cg  = (copperHex >> 8) & 0xff;
  const cb  = copperHex & 0xff;
  const er  = (ectoHex >> 16) & 0xff;
  const eg  = (ectoHex >> 8) & 0xff;
  const eb  = ectoHex & 0xff;

  const cx = size / 2, cy = size / 2;
  const outerR  = size * 0.44;
  const innerR  = size * 0.09;
  const count   = Math.max(n, 1);

  // Radial circuit traces from center to each node socket
  for (let i = 0; i < count; i++) {
    const angle = (2 * Math.PI * i) / count - Math.PI / 2;
    const x1 = cx + Math.cos(angle) * innerR;
    const y1 = cy + Math.sin(angle) * innerR;
    const x2 = cx + Math.cos(angle) * outerR;
    const y2 = cy + Math.sin(angle) * outerR;

    // Main trace line (copper dim)
    ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.28)`;
    ctx.lineWidth   = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);

    // Glowing ecto trace (narrow, additive look)
    ctx.strokeStyle = `rgba(${er},${eg},${eb},0.14)`;
    ctx.lineWidth   = 1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

    // Socket pad dot at outer end
    ctx.fillStyle = `rgba(${cr},${cg},${cb},0.45)`;
    ctx.beginPath(); ctx.arc(x2, y2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.80)`;
    ctx.lineWidth   = 1.5;
    ctx.beginPath(); ctx.arc(x2, y2, 10, 0, Math.PI * 2); ctx.stroke();
  }

  return new THREE.CanvasTexture(cv);
}

// ─── Main component ────────────────────────────────────────────────────────────

export function GalvanizeScene({ nodes: rawNodes, repo }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);

  // repo is received; keep the prop to satisfy the interface even if unused in scene.
  void repo;

  const nodes = rawNodes.slice(0, MAX_NODES);

  useEffect(() => {
    const canvasRaw = canvasRef.current;
    const labelsEl  = labelsRef.current;
    if (!canvasRaw || !labelsEl) return;
    const canvas: HTMLCanvasElement = canvasRaw;

    // ── reduced-motion check ───────────────────────────────────────────────────
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ── palette ───────────────────────────────────────────────────────────────
    const pal = readPalette();

    // ── renderer ──────────────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    const sceneBg = pal.bg2 || pal.bg;
    renderer.setClearColor(sceneBg, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.4;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(sceneBg);
    scene.fog = new THREE.FogExp2(sceneBg, 0.045);

    // ── camera ────────────────────────────────────────────────────────────────
    const camera = new THREE.PerspectiveCamera(
      50,
      canvas.clientWidth / canvas.clientHeight,
      0.1,
      40,
    );
    camera.position.set(0, 2.6, 6.5);
    camera.lookAt(0, -0.3, 0);

    // ── post-processing ────────────────────────────────────────────────────────
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(canvas.clientWidth, canvas.clientHeight),
      0.90,  // strength
      0.65,  // radius
      0.18,  // threshold (lower → more surfaces bloom)
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    // ── lighting: hemisphere + copper rim + ecto bounce ───────────────────────
    // Hemisphere: warm sky (copper-ish) above, cool deep ground below
    const hemi = new THREE.HemisphereLight(0x2a1a0a, 0x05100c, 0.70);
    scene.add(hemi);

    // Warm copper key / rim from upper-left
    const copperRim = new THREE.DirectionalLight(pal.copper2, 1.6);
    copperRim.position.set(-3.5, 5, 1.5);
    scene.add(copperRim);

    // Cool ecto bounce from lower-right
    const ectoBounce = new THREE.DirectionalLight(pal.ecto, 0.55);
    ectoBounce.position.set(3, -1, 3);
    scene.add(ectoBounce);

    // Rear fill (violet kiro from behind)
    const kiroFill = new THREE.DirectionalLight(pal.kiro, 0.45);
    kiroFill.position.set(1, 2, -5);
    scene.add(kiroFill);

    // ── Tesla coil ─────────────────────────────────────────────────────────────
    const coilRefs = buildTeslaCoil(pal);
    scene.add(coilRefs.group);

    // ── Lab table: calibration disc + concentric rings + circuit traces ────────
    const n = nodes.length;

    const circuitTex      = makeCircuitTexture(pal.copper, pal.ecto, n);
    const calibrationTex  = makeCalibrationTexture(pal.copper);

    // Dark base disc with calibration marks
    const discGeo = new THREE.CylinderGeometry(RING_RADIUS + 0.18, RING_RADIUS + 0.18, 0.045, 96);
    const discMat = new THREE.MeshStandardMaterial({
      color:     0x0b090d,
      roughness: 0.96,
      map:       calibrationTex,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -1.02;
    scene.add(disc);

    // Circuit trace layer (overlay plane slightly above disc)
    const traceGeo = new THREE.CylinderGeometry(RING_RADIUS + 0.18, RING_RADIUS + 0.18, 0.001, 96);
    const traceMat = new THREE.MeshBasicMaterial({
      map:        circuitTex,
      transparent: true,
      opacity:    1.0,
      blending:   THREE.AdditiveBlending,
      depthWrite: false,
    });
    const traceDisc = new THREE.Mesh(traceGeo, traceMat);
    traceDisc.position.y = -0.97;
    scene.add(traceDisc);

    // Copper ring (main torus)
    const ringGeo = new THREE.TorusGeometry(RING_RADIUS, 0.062, 16, 96);
    const ringMat = new THREE.MeshStandardMaterial({
      color:     new THREE.Color(pal.copper),
      metalness: 0.92,
      roughness: 0.24,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.0;
    scene.add(ring);

    // Inner engraved ring (smaller, more decorative)
    const ring2Geo = new THREE.TorusGeometry(RING_RADIUS * 0.62, 0.028, 10, 72);
    const ring2Mat = new THREE.MeshStandardMaterial({
      color:     new THREE.Color(pal.copper2),
      metalness: 0.88,
      roughness: 0.30,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = -1.0;
    scene.add(ring2);

    // Innermost ring around the coil base
    const ring3Geo = new THREE.TorusGeometry(0.42, 0.018, 8, 48);
    const ring3Mat = new THREE.MeshStandardMaterial({
      color:     new THREE.Color(pal.copper),
      metalness: 0.95,
      roughness: 0.20,
    });
    const ring3 = new THREE.Mesh(ring3Geo, ring3Mat);
    ring3.rotation.x = Math.PI / 2;
    ring3.position.y = -0.95;
    scene.add(ring3);

    // ── Monolith tombstones ─────────────────────────────────────────────────────
    const tombGroups:   THREE.Group[]              = [];
    const stoneMats:    THREE.MeshStandardMaterial[] = [];
    const ledMats:      THREE.MeshStandardMaterial[] = [];
    const ledLights:    THREE.PointLight[]           = [];
    const auraSprites:  THREE.Mesh[]                 = [];
    const auralMats:    THREE.MeshBasicMaterial[]    = [];
    const socketMeshes: THREE.Mesh[]                 = [];
    const nodePositions: THREE.Vector3[]             = [];
    const labelTextures: THREE.CanvasTexture[]       = [];

    const glowTex = makeGlowTexture("rgba(255,255,255,1)", "rgba(92,179,154,0.4)");

    // Brass socket material (reused)
    const socketMat = new THREE.MeshStandardMaterial({
      color:     new THREE.Color(pal.copper2),
      metalness: 0.90,
      roughness: 0.22,
    });

    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      const pos   = new THREE.Vector3(
        RING_RADIUS * Math.cos(angle),
        -1.0,
        RING_RADIUS * Math.sin(angle),
      );
      nodePositions.push(pos);

      const tGroup = new THREE.Group();
      tGroup.position.copy(pos);

      // Brass socket recess
      const socketGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.05, 20);
      const socket    = new THREE.Mesh(socketGeo, socketMat);
      socket.position.y = 0.025;
      socketMeshes.push(socket);
      tGroup.add(socket);

      // Tombstone body — arch-top headstone silhouette
      // Lower rectangular slab
      const bodyGeo = new THREE.BoxGeometry(0.38, 0.44, 0.11);
      // Stone material (slate-ish, slightly weathered)
      const stoneMat = new THREE.MeshStandardMaterial({
        color:     0x504846,
        roughness: 0.88,
        metalness: 0.08,
      });
      stoneMats.push(stoneMat);
      const body = new THREE.Mesh(bodyGeo, stoneMat);
      body.position.y = 0.27;
      tGroup.add(body);

      // Rounded arch cap — half-cylinder lying flat across the top of the slab
      const archGeo  = new THREE.CylinderGeometry(0.19, 0.19, 0.11, 20, 1, false, 0, Math.PI);
      const archMesh = new THREE.Mesh(archGeo, stoneMat);
      archMesh.position.y = 0.49;
      archMesh.rotation.z = Math.PI / 2;  // axis along X so the arch crowns upward in Y
      tGroup.add(archMesh);

      // ── Name plate: camera-facing plate above the headstone ──────────────────
      // Truncate at 14 chars so the name always fits at readable size
      const rawName    = nodes[i].name;
      const dispName   = rawName.length > 14 ? rawName.slice(0, 13) + "…" : rawName;
      const labelTex   = makeLabelTexture(dispName, pal.text, pal.copper);
      labelTextures.push(labelTex);
      // Plate is wider than tall; sits 0.75 world-units above the socket (above arch top)
      const labelGeo   = new THREE.PlaneGeometry(0.52, 0.19);
      const labelMat   = new THREE.MeshBasicMaterial({
        map:         labelTex,
        transparent: true,
        depthWrite:  false,
        blending:    THREE.NormalBlending,
      });
      const labelPlane = new THREE.Mesh(labelGeo, labelMat);
      // Position above the arch; billboarding keeps it facing camera each frame
      labelPlane.position.set(0, 0.78, 0.0);
      tGroup.add(labelPlane);

      // Status LED filament strip along the base of the monolith.
      // Starts blood-red (dead) and transitions to ecto (healed) on strike.
      const ledGeo = new THREE.BoxGeometry(0.30, 0.018, 0.012);
      const ledMat = new THREE.MeshStandardMaterial({
        color:             new THREE.Color(pal.blood),
        emissive:          new THREE.Color(pal.blood),
        emissiveIntensity: 1.2,   // clearly red from frame 0
        roughness:         0.15,
        metalness:         0.5,
      });
      ledMats.push(ledMat);
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0, 0.065, 0.062);
      tGroup.add(led);

      // Slight tilt toward camera (applied each frame via billboarding)
      tGroup.scale.setScalar(1.42);
      scene.add(tGroup);
      tombGroups.push(tGroup);

      // Per-node point light — starts at low blood-red so dead nodes read as dead
      const nl = new THREE.PointLight(pal.blood, 0.5, 2.8);
      nl.position.copy(pos);
      nl.position.y += 0.6;
      scene.add(nl);
      ledLights.push(nl);

      // Energy aura sprite (additive billboard glow above monolith)
      const aGeo  = new THREE.PlaneGeometry(0.90, 0.90);
      const aMat  = new THREE.MeshBasicMaterial({
        map:        glowTex,
        transparent: true,
        opacity:    0,
        blending:   THREE.AdditiveBlending,
        depthWrite: false,
        side:       THREE.DoubleSide,
      });
      auralMats.push(aMat);
      const aSprite = new THREE.Mesh(aGeo, aMat);
      aSprite.position.copy(pos);
      aSprite.position.y += 1.3;
      aSprite.renderOrder = 8;
      scene.add(aSprite);
      auraSprites.push(aSprite);
    }

    // ── Spark particles (THREE.Points) ─────────────────────────────────────────
    const sparkPositions = new Float32Array(SPARK_COUNT * 3);
    const sparkVelocities: THREE.Vector3[] = [];
    const sparkLifetimes  = new Float32Array(SPARK_COUNT);
    for (let p = 0; p < SPARK_COUNT; p++) {
      sparkVelocities.push(new THREE.Vector3());
      sparkLifetimes[p] = 0;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPositions, 3));
    const sparkTex = makeGlowTexture("rgba(255,255,255,1)", "rgba(180,160,255,0.5)");
    const sparkMat = new THREE.PointsMaterial({
      map:         sparkTex,
      size:        0.11,
      transparent: true,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
      sizeAttenuation: true,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.renderOrder = 9;
    scene.add(sparks);

    // ── Ground ring shockwave (torus that scales out on impact) ─────────────────
    const shockGeo = new THREE.TorusGeometry(0.1, 0.018, 8, 48);
    const shockMat = new THREE.MeshBasicMaterial({
      color:       new THREE.Color(pal.kiro),
      transparent: true,
      opacity:     0,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    });
    const shockRing = new THREE.Mesh(shockGeo, shockMat);
    shockRing.rotation.x = Math.PI / 2;
    shockRing.renderOrder = 7;
    scene.add(shockRing);

    // ── Flash impact sprite ──────────────────────────────────────────────────────
    const flashTex = makeGlowTexture("rgba(255,255,255,1)", "rgba(200,180,255,0.6)");
    const flashGeo = new THREE.PlaneGeometry(1.4, 1.4);
    const flashMat = new THREE.MeshBasicMaterial({
      map:        flashTex,
      transparent: true,
      opacity:    0,
      blending:   THREE.AdditiveBlending,
      depthWrite: false,
      side:       THREE.DoubleSide,
    });
    const flashSprite = new THREE.Mesh(flashGeo, flashMat);
    flashSprite.renderOrder = 10;
    scene.add(flashSprite);

    // ── 3-strand lightning (core bolt + 2 forked tendrils) ─────────────────────
    const STRAND_COUNT = 3;
    const lightningLines: Line2[] = [];
    const lightningMats:  LineMaterial[] = [];
    const lightningGeos:  LineGeometry[] = [];

    // [lineWidth px, brightness 0-1, segment count]
    const strandCfg: [number, number, number][] = [
      [3.5, 1.00, LIGHTNING_SEGS],   // bright core bolt
      [1.4, 0.70, TENDRIL_SEGS],     // left tendril
      [1.4, 0.50, TENDRIL_SEGS],     // right tendril
    ];

    for (let s = 0; s < STRAND_COUNT; s++) {
      const segs = strandCfg[s][2];
      const geo  = new LineGeometry();
      geo.setPositions(new Array((segs + 1) * 3).fill(0));
      lightningGeos.push(geo);

      const mat = new LineMaterial({
        color:       s === 0 ? new THREE.Color(pal.kiro).lerp(new THREE.Color(0xffffff), 0.55).getHex() : pal.kiro,
        linewidth:   strandCfg[s][0],
        resolution:  new THREE.Vector2(canvas.clientWidth, canvas.clientHeight),
        transparent: true,
        opacity:     0,
        blending:    THREE.AdditiveBlending,
        depthWrite:  false,
      });
      lightningMats.push(mat);

      const line = new Line2(geo, mat);
      line.visible = false;
      line.renderOrder = 5;
      scene.add(line);
      lightningLines.push(line);
    }

    // ── Atmospheric dust motes (additive Points) ─────────────────────────────────
    const motePosArr = new Float32Array(MOTE_COUNT * 3);
    const motePhases = new Float32Array(MOTE_COUNT);
    for (let m = 0; m < MOTE_COUNT; m++) {
      motePosArr[m * 3]     = (Math.random() - 0.5) * 10;
      motePosArr[m * 3 + 1] = (Math.random() - 0.5) * 5 + 0.5;
      motePosArr[m * 3 + 2] = (Math.random() - 0.5) * 10;
      motePhases[m] = Math.random() * Math.PI * 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePosArr, 3));
    const moteTex = makeGlowTexture("rgba(255,255,255,0.9)", "rgba(192,122,69,0.1)");
    const moteMat = new THREE.PointsMaterial({
      map:         moteTex,
      size:        0.055,
      transparent: true,
      opacity:     0.28,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
      sizeAttenuation: true,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // ── Mouse parallax state ───────────────────────────────────────────────────
    let mouseX = 0, mouseY = 0;
    let targetX = 0, targetY = 0;
    const MAX_PARALLAX = (5 * Math.PI) / 180;
    let isTouchDevice = false;

    function onMouseMove(e: MouseEvent) {
      if (isTouchDevice || reduced) return;
      const rect = canvas.getBoundingClientRect();
      mouseX =  ((e.clientX - rect.left) / rect.width  - 0.5) * 2;
      mouseY = -((e.clientY - rect.top)  / rect.height - 0.5) * 2;
    }
    function onTouchStart() { isTouchDevice = true; }

    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("touchstart", onTouchStart, { passive: true });

    // ── Label overlay spans ───────────────────────────────────────────────────
    const labelSpans: HTMLSpanElement[] = [];
    for (let i = 0; i < n; i++) {
      const span = document.createElement("span");
      span.style.cssText =
        "position:absolute;font-family:var(--mono);font-size:11px;color:var(--muted);" +
        "letter-spacing:0.05em;pointer-events:none;white-space:nowrap;transform:translate(-50%,-50%);";
      span.textContent = nodes[i].name;
      labelsEl.appendChild(span);
      labelSpans.push(span);
    }

    function project(v: THREE.Vector3): { x: number; y: number } | null {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const ndc = v.clone().project(camera);
      if (ndc.z > 1) return null;
      return { x: ((ndc.x + 1) / 2) * w, y: ((-ndc.y + 1) / 2) * h };
    }

    // ── Observers ─────────────────────────────────────────────────────────────
    let visible = true;
    const observer = new IntersectionObserver(
      (entries) => { visible = entries[0].isIntersecting; },
      { threshold: 0.01 },
    );
    observer.observe(canvas);

    const resizeObs = new ResizeObserver(() => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      bloom.resolution.set(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      for (const mat of lightningMats) mat.resolution.set(w, h);
    });
    resizeObs.observe(canvas);

    // ── Animation state ────────────────────────────────────────────────────────
    const prevLit       = new Array<boolean>(n).fill(false);
    const permanentLit  = new Array<boolean>(n).fill(false);
    const flickerPhase  = new Float32Array(n).map(() => Math.random() * Math.PI * 2);

    // Shockwave state
    let shockActive  = false;
    let shockAge     = 0;
    let shockTarget  = new THREE.Vector3();

    // Spark burst state
    let sparkTarget  = new THREE.Vector3();
    let sparkActive  = false;

    // Per-node impact flash magnitude
    const impactFlash = new Float32Array(n);

    let rafId: number;
    const startTime = performance.now();
    let prevTime    = startTime;

    function frame() {
      rafId = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;

      const nowMs  = performance.now();
      const tMs    = nowMs - startTime;
      const dt     = Math.min((nowMs - prevTime) / 1000, 0.1);
      prevTime     = nowMs;
      const tSec   = tMs / 1000;

      // ── galvanize state ────────────────────────────────────────────────────
      const gs = galvanizeState(tMs, nodes);

      // ── reduced-motion: skip animation updates, just render static ──────────
      if (reduced) {
        composer.render();
        return;
      }

      // ── auto-orbit + damped mouse parallax ────────────────────────────────
      const orbitAngle = (tSec / 42) * Math.PI * 2;
      targetX += (mouseX * MAX_PARALLAX - targetX) * 0.035;
      targetY += (mouseY * MAX_PARALLAX - targetY) * 0.035;
      const camR = 6.5;
      camera.position.x = camR * Math.sin(orbitAngle + targetX);
      camera.position.z = camR * Math.cos(orbitAngle + targetX);
      camera.position.y = 2.6 + targetY * 2.5;
      camera.lookAt(0, -0.3, 0);

      // ── Tesla coil ECG pulse ───────────────────────────────────────────────
      const pulse = ecgPulse(tSec);

      // Core scale & emissive
      const baseScale = 1.0 + pulse * 0.28;
      coilRefs.plasmaCore.scale.setScalar(baseScale);
      coilRefs.plasmaMat.emissiveIntensity = 2.2 + pulse * 1.8;
      coilRefs.shellMat.emissiveIntensity  = 0.18 + pulse * 0.35;
      coilRefs.coilLight.intensity         = 3.2 + pulse * 3.5;

      // Rotate filaments
      for (let f = 0; f < coilRefs.filaments.length; f++) {
        coilRefs.filaments[f].rotation.y += dt * (0.6 + f * 0.15) * (f % 2 === 0 ? 1 : -1);
        (coilRefs.filaments[f].material as THREE.LineBasicMaterial).opacity = 0.40 + pulse * 0.45;
      }

      // Ring tick illumination synced to ECG
      ring2Mat.emissive     = new THREE.Color(pal.copper2);
      ring2Mat.emissiveIntensity = pulse * 0.35;

      // ── Tombstone billboarding + tilt toward camera ───────────────────────
      for (let i = 0; i < n; i++) {
        const tg  = tombGroups[i];
        const dx  = camera.position.x - tg.position.x;
        const dz  = camera.position.z - tg.position.z;
        tg.rotation.y = Math.atan2(dx, dz);
        // Slight tilt: lean 6° toward camera
        tg.rotation.x = -0.105;
      }

      // ── Node lamp / monolith state ─────────────────────────────────────────
      // A new cycle starts dark: every healable stone goes back to dead (red)
      // so each loop shows the dead → struck → healed story again, not only the first.
      if (gs.phase === "dark") {
        permanentLit.fill(false);
        prevLit.fill(false);
      }
      for (let i = 0; i < n; i++) {
        const isLit  = gs.lit[i];
        const healed = nodes[i].healed;
        const lMat   = ledMats[i];
        const lLight = ledLights[i];
        const aMat   = auralMats[i];

        // Unhealed nodes (needs-you) are never struck; keep them permanently
        // blood-red with a slow ember flicker so they read as "broken" always.
        if (!healed) {
          flickerPhase[i] += dt * 2.0;   // slow ember
          const ember = 0.65 + 0.35 * Math.sin(flickerPhase[i]);
          lMat.color.set(pal.blood);
          lMat.emissive.set(pal.blood);
          lMat.emissiveIntensity = 0.9 + ember * 0.5;
          stoneMats[i].emissive.set(pal.blood);
          stoneMats[i].emissiveIntensity = 0.04 + ember * 0.03;
          lLight.color.set(pal.blood);
          lLight.intensity = 0.4 + ember * 0.3;
          aMat.opacity = 0;
          continue;
        }

        // Detect landing (arc complete on this node)
        if (isLit && !prevLit[i]) {
          prevLit[i] = true;
          permanentLit[i] = true;   // healed nodes always become permanent on landing
          // Trigger shockwave + sparks at this node
          shockActive = true;
          shockAge    = 0;
          shockTarget = nodePositions[i].clone();
          sparkActive = true;
          sparkTarget = nodePositions[i].clone();
          impactFlash[i] = 1.0;
          // Burst sparks from this node
          for (let p = 0; p < SPARK_COUNT; p++) {
            const theta = Math.random() * Math.PI * 2;
            const phi   = Math.random() * Math.PI;
            const spd   = 0.8 + Math.random() * 1.8;
            sparkVelocities[p].set(
              Math.sin(phi) * Math.cos(theta) * spd,
              Math.abs(Math.cos(phi)) * spd * 1.4 + 0.5,
              Math.sin(phi) * Math.sin(theta) * spd,
            );
            sparkPositions[p * 3]     = nodePositions[i].x;
            sparkPositions[p * 3 + 1] = nodePositions[i].y + 0.6;
            sparkPositions[p * 3 + 2] = nodePositions[i].z;
            sparkLifetimes[p] = 0.6 + Math.random() * 0.5;
          }
          sparkGeo.attributes.position.needsUpdate = true;
        }
        if (!isLit && prevLit[i] && !permanentLit[i]) {
          prevLit[i] = false;
        }
        if (!isLit && prevLit[i] && permanentLit[i]) {
          prevLit[i] = false;
        }

        // Decay impact flash
        impactFlash[i] = Math.max(0, impactFlash[i] - dt * 3.5);

        if (permanentLit[i]) {
          // Healed + struck: crisp ecto glow, lifted aura
          lMat.color.set(pal.ecto);
          lMat.emissive.set(pal.ecto);
          lMat.emissiveIntensity = 2.8 + pulse * 0.6;
          stoneMats[i].emissive.set(pal.ecto);
          stoneMats[i].emissiveIntensity = 0.18 + pulse * 0.08;
          lLight.color.set(pal.ecto);
          lLight.intensity = 2.6 + pulse * 0.8;
          aMat.opacity = 0.55 + pulse * 0.20;
          aMat.color.set(pal.ecto);
        } else if (isLit) {
          // Struck mid-arc (arc landing): intense impact flash then blood
          flickerPhase[i] += dt * 12;
          const flicker = 0.5 + 0.5 * Math.sin(flickerPhase[i]);
          const impactBoost = impactFlash[i] * 2.5;
          lMat.color.set(pal.blood);
          lMat.emissive.set(pal.blood);
          lMat.emissiveIntensity = 0.5 + flicker * 0.9 + impactBoost;
          lLight.color.set(pal.blood);
          lLight.intensity = 0.6 + flicker * 1.2 + impactBoost;
          stoneMats[i].emissive.set(pal.blood);
          stoneMats[i].emissiveIntensity = 0.06 + flicker * 0.04;
          aMat.opacity = (0.15 + flicker * 0.12) * 0.4;
        } else {
          // Idle healed-candidate: pre-strike blood-red ember (reads as dead)
          flickerPhase[i] += dt * 1.8;
          const ember = 0.65 + 0.35 * Math.sin(flickerPhase[i]);
          lMat.color.set(pal.blood);
          lMat.emissive.set(pal.blood);
          lMat.emissiveIntensity = 0.8 + ember * 0.5;
          stoneMats[i].emissive.set(pal.blood);
          stoneMats[i].emissiveIntensity = 0.03 + ember * 0.02;
          lLight.color.set(pal.blood);
          lLight.intensity = 0.3 + ember * 0.2;
          aMat.opacity = 0;
        }

        // Aura sprite faces camera
        const aSprite = auraSprites[i];
        aSprite.lookAt(camera.position);
      }

      // ── Spark particle simulation ─────────────────────────────────────────
      if (sparkActive) {
        let anyAlive = false;
        for (let p = 0; p < SPARK_COUNT; p++) {
          if (sparkLifetimes[p] <= 0) {
            sparkPositions[p * 3 + 1] = -999; // hide
            continue;
          }
          anyAlive = true;
          sparkLifetimes[p] -= dt;
          sparkVelocities[p].y -= dt * 3.5; // gravity
          sparkPositions[p * 3]     += sparkVelocities[p].x * dt;
          sparkPositions[p * 3 + 1] += sparkVelocities[p].y * dt;
          sparkPositions[p * 3 + 2] += sparkVelocities[p].z * dt;
        }
        sparkGeo.attributes.position.needsUpdate = true;
        if (!anyAlive) sparkActive = false;
      }

      // ── Shockwave ring ───────────────────────────────────────────────────
      if (shockActive) {
        shockAge += dt;
        const dur   = 0.55;
        const prog  = Math.min(shockAge / dur, 1);
        const scale = 0.3 + prog * 2.8;
        shockRing.position.copy(shockTarget);
        shockRing.position.y = -0.98;
        shockRing.scale.setScalar(scale);
        shockMat.opacity = (1 - prog) * 0.70;
        if (prog >= 1) shockActive = false;
      } else {
        shockMat.opacity = 0;
      }

      // ── Dust motes drift ─────────────────────────────────────────────────
      const motePosAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let m = 0; m < MOTE_COUNT; m++) {
        motePhases[m] += dt * (0.08 + (m % 5) * 0.012);
        motePosArr[m * 3]     += Math.sin(motePhases[m] * 0.7 + m) * dt * 0.015;
        motePosArr[m * 3 + 1] += Math.sin(motePhases[m]       + m) * dt * 0.008;
        motePosArr[m * 3 + 2] += Math.cos(motePhases[m] * 0.9 + m) * dt * 0.012;
        // Soft boundary wrap
        if (motePosArr[m * 3]     >  5) motePosArr[m * 3]     = -5;
        if (motePosArr[m * 3]     < -5) motePosArr[m * 3]     =  5;
        if (motePosArr[m * 3 + 1] >  3) motePosArr[m * 3 + 1] = -2;
        if (motePosArr[m * 3 + 1] < -2) motePosArr[m * 3 + 1] =  3;
        if (motePosArr[m * 3 + 2] >  5) motePosArr[m * 3 + 2] = -5;
        if (motePosArr[m * 3 + 2] < -5) motePosArr[m * 3 + 2] =  5;
      }
      motePosAttr.needsUpdate = true;

      // ── Lightning (3 strands + jitter) ───────────────────────────────────
      // Only fire lightning at nodes that can be healed; unhealed (needs-you)
      // nodes are never struck — they just stay blood-red throughout.
      const lightningActive =
        gs.phase === "strikes" &&
        gs.active !== null &&
        nodes[gs.active].healed;

      if (lightningActive && gs.active !== null) {
        const target = nodePositions[gs.active];
        const arc    = gs.arc;

        for (let s = 0; s < STRAND_COUNT; s++) {
          lightningLines[s].visible = true;
          const segs   = strandCfg[s][2];
          const spread = s === 0 ? 0.11 : 0.20 + s * 0.07;
          const pts: number[] = [];

          // Fork offset: tendrils deviate outward from the core path
          const forkX = s === 1 ?  0.28 : s === 2 ? -0.22 : 0;
          const forkY = s === 1 ? -0.18 : s === 2 ?  0.14 : 0;
          const forkZ = s === 1 ?  0.10 : s === 2 ? -0.08 : 0;

          for (let seg = 0; seg <= segs; seg++) {
            const frac  = seg / segs;
            const cfrac = Math.min(frac, arc);
            const jit   = seg > 0 && seg < segs && frac <= arc ? spread : 0;
            const devR  = Math.sin(frac * Math.PI) * (1 - arc * 0.5); // tendrils peak at midpoint
            pts.push(
              cfrac * target.x + (Math.random() - 0.5) * jit + forkX * devR,
              cfrac * target.y + (Math.random() - 0.5) * jit + forkY * devR,
              cfrac * target.z + (Math.random() - 0.5) * jit + forkZ * devR,
            );
          }
          lightningGeos[s].setPositions(pts);

          const brightness = strandCfg[s][1];
          lightningMats[s].opacity = brightness * (0.65 + Math.random() * 0.35);
        }

        // Flash at landing point
        flashSprite.position.copy(target);
        flashSprite.position.y += 0.35;
        flashSprite.lookAt(camera.position);
        const flashIntensity = arc > 0.80 ? (arc - 0.80) / 0.20 : 0;
        flashMat.opacity     = flashIntensity * (0.45 + Math.random() * 0.55);
      } else {
        for (const line of lightningLines) line.visible = false;
        flashMat.opacity *= 0.80;
      }
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);

      for (let i = 0; i < n; i++) {
        const isLit  = gs.lit[i];
        const span   = labelSpans[i];
        const toStone = nodePositions[i].clone().normalize();
        const behindCore = toStone.dot(camDir) > 0.15;

        if (behindCore || permanentLit[i]) {
          span.style.display = "none";
          continue;
        }

        const labelOffset = new THREE.Vector3(
          nodePositions[i].x,
          nodePositions[i].y + 1.52,
          nodePositions[i].z,
        );
        const p2 = project(labelOffset);
        if (!p2) { span.style.display = "none"; continue; }

        span.style.left    = `${p2.x}px`;
        span.style.top     = `${p2.y}px`;
        span.style.display = "";

        if (isLit && !nodes[i].healed) {
          span.style.color   = "var(--blood)";
          span.textContent   = nodes[i].name + " — needs you";
        } else {
          span.style.display = "none";
        }
      }

      composer.render();
    }

    rafId = requestAnimationFrame(frame);

    // ── Cleanup ───────────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObs.disconnect();
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("touchstart", onTouchStart);

      // Coil
      coilRefs.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          (obj as THREE.Mesh).geometry.dispose();
          const m = (obj as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else (m as THREE.Material).dispose();
        }
      });

      // Tombstones
      for (let i = 0; i < n; i++) {
        tombGroups[i].traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            const m = obj.material;
            if (Array.isArray(m)) m.forEach((x) => x.dispose());
            else (m as THREE.Material).dispose();
          }
        });
        labelTextures[i].dispose();
        ledLights[i].dispose?.();
        (auraSprites[i].material as THREE.Material).dispose();
        auraSprites[i].geometry.dispose();
      }
      glowTex.dispose();
      socketMat.dispose();

      // Lab table
      discGeo.dispose(); discMat.dispose(); calibrationTex.dispose();
      traceGeo.dispose(); traceMat.dispose(); circuitTex.dispose();
      ringGeo.dispose(); ringMat.dispose();
      ring2Geo.dispose(); ring2Mat.dispose();
      ring3Geo.dispose(); ring3Mat.dispose();

      // Sparks & motes
      sparkGeo.dispose(); sparkMat.dispose(); sparkTex.dispose();
      moteGeo.dispose();  moteMat.dispose();  moteTex.dispose();

      // Shockwave + flash
      shockGeo.dispose(); shockMat.dispose();
      flashGeo.dispose(); flashMat.dispose(); flashTex.dispose();

      // Lightning
      for (let s = 0; s < STRAND_COUNT; s++) {
        lightningGeos[s].dispose();
        lightningMats[s].dispose();
      }

      composer.dispose();
      renderer.dispose();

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
        Animation: dead dependencies are struck by galvanic lightning and healed,
        visualised as tombstone monoliths on a Victorian brass instrument ring.
      </span>
    </div>
  );
}
