"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

type TimeMode = "morning" | "sunset" | "night";

export type Explore3DLabels = {
  drag: string;
  morning: string;
  sunset: string;
  night: string;
  coracle: string;
  food: string;
  massage: string;
  stay: string;
  watchFilm?: string;
  explore3d?: string;
  scroll?: string;
};

type ModeConfig = {
  sky: string;
  skyTop: number;
  skyHorizon: number;
  skyBottom: number;
  fog: number;
  ambient: number;
  ambientColor: number;
  hemi: number;
  hemiSky: number;
  hemiGround: number;
  sun: number;
  sunColor: number;
  sunPos: [number, number, number];
  fill: number;
  stars: number;
  exposure: number;
  lantern: number;
};

const MODES: Record<TimeMode, ModeConfig> = {
  morning: {
    sky: "linear-gradient(180deg,#7dd3e8 0%,#bfe8df 42%,#173c3b 100%)",
    skyTop: 0x63b7dc, skyHorizon: 0xcfe9dc, skyBottom: 0x173c3b,
    fog: 0xa9d6c9, ambient: 0.55, ambientColor: 0xd8f3ec,
    hemi: 1.15, hemiSky: 0xbfe3ff, hemiGround: 0x3d5a43,
    sun: 3.4, sunColor: 0xfff0c8, sunPos: [8, 11, 7], fill: 22, stars: 0,
    exposure: 1.08, lantern: 0.15,
  },
  sunset: {
    sky: "linear-gradient(180deg,#312e5f 0%,#c2410c 46%,#f59e0b 62%,#173c3b 100%)",
    skyTop: 0x2c2a5e, skyHorizon: 0xf08a3c, skyBottom: 0x1d2f2b,
    fog: 0x9a6a4e, ambient: 0.38, ambientColor: 0xffd9b3,
    hemi: 0.72, hemiSky: 0x8a7bd8, hemiGround: 0x4a3826,
    sun: 3.0, sunColor: 0xff8f38, sunPos: [-9, 3.4, 6], fill: 12, stars: 0.3,
    exposure: 1.12, lantern: 1.6,
  },
  night: {
    sky: "linear-gradient(180deg,#020617 0%,#0b2536 52%,#06231f 100%)",
    skyTop: 0x020617, skyHorizon: 0x10344a, skyBottom: 0x041a17,
    fog: 0x0a2e33, ambient: 0.28, ambientColor: 0x93c5fd,
    hemi: 0.42, hemiSky: 0x35507a, hemiGround: 0x10231d,
    sun: 1.05, sunColor: 0xbfdbfe, sunPos: [-7, 10, 4], fill: 30, stars: 1,
    exposure: 1.0, lantern: 2.6,
  },
};

/**
 * Tideline-style interactive 3D Hogenakkal world.
 *
 * Realism comes from procedural canvas textures (rock strata, foliage,
 * flowing river water, woven coracle bamboo, waterfall streams), displaced
 * irregular rock/canopy geometry, instanced trees and rocks, foam and wake
 * rings, a gradient sky dome, ACES tone mapping and one capped shadow map.
 * No binary assets are added, so the patch stays text-only.
 *
 * Drag to look around (with inertia), Morning/Sunset/Night relights the
 * whole scene, and hotspot buttons jump to booking sections. Canvas is
 * decorative; all controls are real buttons/links outside it. WebGL failure
 * or reduced-motion leaves the poster + controls usable.
 */
export function Explore3D({
  labels,
  variant = "section",
  filmSrc,
  children,
}: {
  labels: Explore3DLabels;
  variant?: "section" | "hero";
  filmSrc?: string;
  children?: ReactNode;
}) {
  const isHero = variant === "hero";
  const hostRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<TimeMode>("morning");
  const applyModeRef = useRef<((mode: TimeMode) => void) | null>(null);
  const [mode, setMode] = useState<TimeMode>("morning");
  const [ready, setReady] = useState(false);
  // Main hero opens with the cinematic film playing full-screen;
  // the interactive 3D world is one obvious tap away.
  const [film, setFilm] = useState(isHero && Boolean(filmSrc));
  const filmRef = useRef(isHero && Boolean(filmSrc));
  const videoRef = useRef<HTMLVideoElement>(null);
  const setFilmMode = (next: boolean) => {
    filmRef.current = next;
    setFilm(next);
  };

  const chooseMode = (next: TimeMode) => {
    setMode(next);
    modeRef.current = next;
    applyModeRef.current?.(next);
    // Time-of-day relights the 3D world, so switch to it.
    if (filmRef.current) setFilmMode(false);
  };

  // Only one heavy media plays at a time; reduced-motion keeps poster.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!film || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.pause();
    } else {
      void video.play().catch(() => undefined);
    }
  }, [film]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const start = async () => {
      let THREE: typeof import("three");
      try {
        THREE = await import("three");
      } catch {
        return;
      }
      if (cancelled) return;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const finePointer = window.matchMedia("(pointer: fine)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      } catch {
        return;
      }
      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0xa9d6c9, 17, 46);
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 110);
      camera.position.set(0, 3, 20);
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 1.75 : 1.35));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      host.appendChild(renderer.domElement);
      setReady(true);

      const world = new THREE.Group();
      scene.add(world);

      const disposables: { dispose: () => void }[] = [];
      const track = <T extends { dispose: () => void }>(item: T): T => {
        disposables.push(item);
        return item;
      };
      let seed = 987654;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

      /* ---------------------------------------------------------- */
      /* Procedural canvas textures (no binary assets)              */
      /* ---------------------------------------------------------- */
      const makeTexture = (
        size: number,
        draw: (ctx: CanvasRenderingContext2D, s: number) => void,
        repeat: [number, number] = [1, 1],
      ) => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) draw(ctx, size);
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat[0], repeat[1]);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = maxAniso;
        return track(texture);
      };
      // Bump maps must be linear, so clone the colour map without sRGB.
      const bumpFrom = (texture: import("three").CanvasTexture) => {
        const bump = texture.clone();
        bump.colorSpace = THREE.NoColorSpace;
        bump.needsUpdate = true;
        return track(bump);
      };

      const rockTexture = makeTexture(512, (ctx, s) => {
        const base = ctx.createLinearGradient(0, 0, 0, s);
        base.addColorStop(0, "#7b7668");
        base.addColorStop(0.45, "#655f52");
        base.addColorStop(1, "#4c4a40");
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, s, s);
        // Sedimentary strata bands with wavy edges.
        const strata = ["rgba(146,132,108,0.55)", "rgba(84,80,68,0.6)", "rgba(112,104,86,0.5)", "rgba(66,64,54,0.55)", "rgba(128,116,92,0.45)"];
        for (let y = -20; y < s + 20; y += 22 + rand() * 30) {
          ctx.fillStyle = strata[Math.floor(rand() * strata.length)];
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (let x = 0; x <= s; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + y) * 7 + rand() * 5);
          ctx.lineTo(s, y + 14 + rand() * 18);
          ctx.lineTo(0, y + 14 + rand() * 18);
          ctx.closePath();
          ctx.fill();
        }
        // Granular speckle.
        for (let i = 0; i < 11000; i++) {
          const light = rand() > 0.5;
          ctx.fillStyle = light ? `rgba(226,218,196,${0.05 + rand() * 0.16})` : `rgba(28,28,24,${0.06 + rand() * 0.2})`;
          ctx.fillRect(rand() * s, rand() * s, 1 + rand() * 2.4, 1 + rand() * 2.4);
        }
        // Cracks.
        ctx.strokeStyle = "rgba(30,30,26,0.5)";
        for (let i = 0; i < 46; i++) {
          ctx.lineWidth = 0.6 + rand() * 1.4;
          ctx.beginPath();
          let x = rand() * s;
          let y = rand() * s;
          ctx.moveTo(x, y);
          for (let j = 0; j < 6; j++) {
            x += (rand() - 0.5) * 54;
            y += rand() * 44;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        // Moss / algae patches, heavier toward the base.
        for (let i = 0; i < 340; i++) {
          const y = s * (0.35 + rand() * 0.65);
          ctx.fillStyle = `rgba(${44 + rand() * 30},${96 + rand() * 44},${52 + rand() * 26},${0.1 + rand() * 0.3})`;
          ctx.beginPath();
          ctx.ellipse(rand() * s, y, 4 + rand() * 20, 3 + rand() * 10, rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }, [2, 2]);

      const foliageTexture = makeTexture(384, (ctx, s) => {
        ctx.fillStyle = "#143d27";
        ctx.fillRect(0, 0, s, s);
        const greens = ["#1d5c36", "#2a7a44", "#359457", "#1a4f30", "#48a35e", "#6fae4e", "#255f3d"];
        for (let i = 0; i < 3400; i++) {
          ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
          ctx.globalAlpha = 0.55 + rand() * 0.45;
          ctx.beginPath();
          ctx.ellipse(rand() * s, rand() * s, 3 + rand() * 8, 1.6 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        // Sunlit flecks.
        for (let i = 0; i < 260; i++) {
          ctx.fillStyle = `rgba(214,240,170,${0.12 + rand() * 0.3})`;
          ctx.beginPath();
          ctx.ellipse(rand() * s, rand() * s * 0.7, 2 + rand() * 5, 1.2 + rand() * 3, rand() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }, [2, 2]);

      const waterTexture = makeTexture(512, (ctx, s) => {
        const base = ctx.createLinearGradient(0, 0, s, s);
        base.addColorStop(0, "#0e6e66");
        base.addColorStop(0.5, "#0a5957");
        base.addColorStop(1, "#073f45");
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 90; i++) {
          ctx.fillStyle = `rgba(${18 + rand() * 30},${120 + rand() * 50},${110 + rand() * 40},${0.08 + rand() * 0.14})`;
          ctx.beginPath();
          ctx.ellipse(rand() * s, rand() * s, 30 + rand() * 110, 8 + rand() * 26, rand() * 0.6 - 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        // Flowing current streaks.
        for (let i = 0; i < 420; i++) {
          const y = rand() * s;
          const x = rand() * s;
          const len = 34 + rand() * 130;
          ctx.strokeStyle = `rgba(196,246,250,${0.05 + rand() * 0.2})`;
          ctx.lineWidth = 0.7 + rand() * 2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.bezierCurveTo(x + len * 0.35, y - 5 - rand() * 7, x + len * 0.7, y + 5 + rand() * 7, x + len, y);
          ctx.stroke();
        }
        // Sparkle.
        for (let i = 0; i < 700; i++) {
          ctx.fillStyle = `rgba(255,252,220,${0.1 + rand() * 0.4})`;
          ctx.fillRect(rand() * s, rand() * s, 1 + rand() * 2.6, 1);
        }
      }, [4, 3]);

      const weaveTexture = makeTexture(384, (ctx, s) => {
        ctx.fillStyle = "#8a5a2e";
        ctx.fillRect(0, 0, s, s);
        const strip = s / 12;
        for (let row = 0; row < 12; row++) {
          for (let col = 0; col < 12; col++) {
            const over = (row + col) % 2 === 0;
            const shade = over ? 150 + rand() * 46 : 112 + rand() * 36;
            ctx.fillStyle = `rgb(${shade},${Math.round(shade * 0.66)},${Math.round(shade * 0.36)})`;
            if (over) ctx.fillRect(col * strip, row * strip + 1.5, strip, strip - 3);
            else ctx.fillRect(col * strip + 1.5, row * strip, strip - 3, strip);
            ctx.fillStyle = "rgba(60,36,14,0.35)";
            if (over) ctx.fillRect(col * strip, row * strip + strip - 3, strip, 2);
            else ctx.fillRect(col * strip + strip - 3, row * strip, 2, strip);
          }
        }
        for (let i = 0; i < 1600; i++) {
          ctx.fillStyle = `rgba(52,32,12,${0.06 + rand() * 0.16})`;
          ctx.fillRect(rand() * s, rand() * s, 1 + rand() * 5, 1);
        }
      }, [6, 2]);

      const fallsTexture = () => makeTexture(384, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const wash = ctx.createLinearGradient(0, 0, s, 0);
        wash.addColorStop(0, "rgba(226,248,252,0)");
        wash.addColorStop(0.5, "rgba(226,248,252,0.34)");
        wash.addColorStop(1, "rgba(226,248,252,0)");
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, s, s);
        // Individual falling streams, slightly wavy, varied width/alpha.
        for (let i = 0; i < 210; i++) {
          const x = s * (0.06 + rand() * 0.88);
          const drift = (rand() - 0.5) * 22;
          ctx.strokeStyle = `rgba(248,254,255,${0.16 + rand() * 0.5})`;
          ctx.lineWidth = 0.8 + rand() * 3.4;
          ctx.beginPath();
          ctx.moveTo(x, -10);
          ctx.bezierCurveTo(x + drift * 0.3, s * 0.35, x + drift * 0.7, s * 0.7, x + drift, s + 10);
          ctx.stroke();
        }
        // Aerated foam flecks, denser at the base.
        for (let i = 0; i < 1500; i++) {
          const y = s * Math.pow(rand(), 0.55);
          ctx.fillStyle = `rgba(255,255,255,${0.14 + rand() * 0.5})`;
          ctx.beginPath();
          ctx.arc(s * (0.08 + rand() * 0.84), y, 0.7 + rand() * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        // Fade the sheet edges so it blends into the cliff.
        ctx.globalCompositeOperation = "destination-in";
        const edge = ctx.createLinearGradient(0, 0, s, 0);
        edge.addColorStop(0, "rgba(0,0,0,0)");
        edge.addColorStop(0.22, "rgba(0,0,0,1)");
        edge.addColorStop(0.78, "rgba(0,0,0,1)");
        edge.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, s, s);
        ctx.globalCompositeOperation = "source-over";
      }, [1.6, 1.3]);

      const foamTexture = makeTexture(256, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        for (let i = 0; i < 900; i++) {
          const angle = rand() * Math.PI * 2;
          const radius = Math.pow(rand(), 0.6) * s * 0.48;
          const x = s / 2 + Math.cos(angle) * radius;
          const y = s / 2 + Math.sin(angle) * radius * 0.62;
          ctx.fillStyle = `rgba(252,255,255,${0.16 + rand() * 0.55})`;
          ctx.beginPath();
          ctx.arc(x, y, 1 + rand() * 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      const softTexture = makeTexture(64, (ctx, s) => {
        const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        grad.addColorStop(0, "rgba(255,255,255,1)");
        grad.addColorStop(0.45, "rgba(255,255,255,0.5)");
        grad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, s, s);
      });

      /* ---------------------------------------------------------- */
      /* Lighting + sky dome                                         */
      /* ---------------------------------------------------------- */
      const ambient = new THREE.AmbientLight(0xd8f3ec, 0.55);
      scene.add(ambient);
      const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x3d5a43, 1.15);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xfff0c8, 3.4);
      sun.position.set(8, 11, 7);
      sun.castShadow = true;
      sun.shadow.mapSize.set(finePointer ? 1024 : 512, finePointer ? 1024 : 512);
      sun.shadow.camera.left = -16;
      sun.shadow.camera.right = 16;
      sun.shadow.camera.top = 14;
      sun.shadow.camera.bottom = -10;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 45;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.05;
      scene.add(sun);
      scene.add(sun.target);
      sun.target.position.set(0, -2, -5);
      const fill = new THREE.PointLight(0x7dd8e8, 22, 36);
      fill.position.set(-5, 2, 7);
      scene.add(fill);
      const glow = new THREE.PointLight(0xf59e0b, 0, 24);
      glow.position.set(4.5, -1.5, 3);
      scene.add(glow);

      const skyUniforms = {
        topColor: { value: new THREE.Color(MODES.morning.skyTop) },
        horizonColor: { value: new THREE.Color(MODES.morning.skyHorizon) },
        bottomColor: { value: new THREE.Color(MODES.morning.skyBottom) },
      };
      const sky = new THREE.Mesh(
        track(new THREE.SphereGeometry(52, 24, 14)),
        track(new THREE.ShaderMaterial({
          uniforms: skyUniforms,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
          vertexShader: "varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
          fragmentShader:
            "uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; varying vec3 vPos;" +
            "void main(){ float h = normalize(vPos).y; vec3 c = h > 0.12 ? mix(horizonColor, topColor, smoothstep(0.12, 0.65, h)) : mix(bottomColor, horizonColor, smoothstep(-0.35, 0.12, h)); gl_FragColor = vec4(c, 1.0); }",
        })),
      );
      sky.position.set(0, 2, -8);
      sky.renderOrder = -1;
      scene.add(sky);

      /* ---------------------------------------------------------- */
      /* Materials                                                   */
      /* ---------------------------------------------------------- */
      const rockMat = track(new THREE.MeshStandardMaterial({
        map: rockTexture, bumpMap: bumpFrom(rockTexture), bumpScale: 0.9, roughness: 0.97, metalness: 0.02,
      }));
      const foliageMat = track(new THREE.MeshStandardMaterial({
        map: foliageTexture, bumpMap: bumpFrom(foliageTexture), bumpScale: 0.55, roughness: 1,
      }));
      const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5d4630, roughness: 1 }));
      const hillMat = track(new THREE.MeshStandardMaterial({
        map: foliageTexture, color: 0x9db8a4, roughness: 1,
      }));
      const bankMat = track(new THREE.MeshStandardMaterial({
        map: foliageTexture, bumpMap: bumpFrom(foliageTexture), bumpScale: 0.4, color: 0xb9c4a8, roughness: 1,
      }));

      /* ---------------------------------------------------------- */
      /* Displaced irregular geometry                                */
      /* ---------------------------------------------------------- */
      // Displacement is a pure function of direction, so duplicated vertices
      // on the polyhedron move together and no cracks open up.
      const displaced = (geo: import("three").BufferGeometry, amount: number, freq: number, phase: number) => {
        const pos = geo.attributes.position as import("three").BufferAttribute;
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i);
          const d = v.clone().normalize();
          const n =
            Math.sin(d.x * freq + phase) * 0.45 +
            Math.sin(d.y * freq * 1.35 + phase * 1.7) * 0.35 +
            Math.sin(d.z * freq * 0.8 + phase * 2.3) * 0.3 +
            Math.sin((d.x + d.y) * freq * 2.1 + phase) * 0.18;
          v.multiplyScalar(1 + n * amount);
          pos.setXYZ(i, v.x, v.y, v.z);
        }
        geo.computeVertexNormals();
        return track(geo);
      };
      const rockGeos = [0, 1, 2, 3].map((i) => displaced(new THREE.IcosahedronGeometry(1, 2), 0.3, 3.4 + i * 0.7, i * 2.17));
      const canopyGeo = displaced(new THREE.IcosahedronGeometry(1, 1), 0.22, 4.6, 1.3);
      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();

      /* Distant layered hills (fog does the depth grading) */
      const hillGeo = displaced(new THREE.SphereGeometry(1, 18, 12), 0.16, 2.2, 4.1);
      const hills: [number, number, number, number, number][] = [
        [-15, 1.5, -21, 13, 6.5], [13, 2, -22, 14, 7.5], [0, 3.2, -26, 17, 8.5],
        [-19, 0.5, -15, 10, 5], [19, 0.8, -15, 10, 5.4],
      ];
      for (const [x, y, z, sx, sy] of hills) {
        const hill = new THREE.Mesh(hillGeo, hillMat);
        hill.position.set(x, y, z);
        hill.scale.set(sx, sy, 6);
        world.add(hill);
      }

      /* River banks sloping into the gorge */
      const bankGeo = track(new THREE.BoxGeometry(10, 1.1, 19, 6, 1, 10));
      for (const side of [-1, 1]) {
        const bank = new THREE.Mesh(bankGeo, bankMat);
        bank.position.set(side * 8.6, -3.85, -2.5);
        bank.rotation.z = side * -0.14;
        bank.receiveShadow = true;
        world.add(bank);
      }

      /* Rocky gorge: instanced displaced rocks, V-valley composition */
      const rockPlacements: { pos: [number, number, number]; scale: [number, number, number]; rot: number }[] = [];
      // Side walls.
      for (let i = 0; i < 56; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const depth = rand();
        rockPlacements.push({
          pos: [side * (5 + depth * 6.2 + rand() * 1.7), -3.9 + rand() * 6.2, 0.5 - depth * 9.5],
          scale: [1 + rand() * 2, 1.5 + rand() * 3, 1 + rand() * 1.8],
          rot: rand() * Math.PI * 2,
        });
      }
      // Back cliff behind/around the falls.
      for (let i = 0; i < 26; i++) {
        const x = -10.5 + i * 0.85 + rand() * 0.5;
        rockPlacements.push({
          pos: [x, 0.4 + rand() * 5.4, -9.6 - rand() * 2.2],
          scale: [1.3 + rand() * 1.7, 2.4 + rand() * 3, 1.4 + rand()],
          rot: rand() * Math.PI * 2,
        });
      }
      // Foreground boulders in/near the water.
      for (let i = 0; i < 14; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        rockPlacements.push({
          pos: [side * (3.4 + rand() * 4.6), -4 + rand() * 0.9, 1.8 - rand() * 7],
          scale: [0.55 + rand() * 1.1, 0.5 + rand() * 0.9, 0.55 + rand()],
          rot: rand() * Math.PI * 2,
        });
      }
      rockGeos.forEach((geo, variant) => {
        const subset = rockPlacements.filter((_, i) => i % rockGeos.length === variant);
        const instanced = new THREE.InstancedMesh(geo, rockMat, subset.length);
        subset.forEach((rock, i) => {
          dummy.position.set(...rock.pos);
          dummy.scale.set(...rock.scale);
          dummy.rotation.set(rock.rot * 0.37, rock.rot, rock.rot * 0.61);
          dummy.updateMatrix();
          instanced.setMatrixAt(i, dummy.matrix);
          tint.setHSL(0.24 + rand() * 0.07, 0.1 + rand() * 0.16, 0.78 + rand() * 0.22);
          instanced.setColorAt(i, tint);
        });
        instanced.castShadow = true;
        instanced.receiveShadow = true;
        world.add(instanced);
      });

      /* Trees: instanced trunks + layered displaced canopies */
      const treeCount = finePointer ? 66 : 46;
      const trunkGeo = track(new THREE.CylinderGeometry(0.07, 0.13, 1.15, 6));
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
      const canopies = new THREE.InstancedMesh(canopyGeo, foliageMat, treeCount * 3);
      let canopyIndex = 0;
      for (let i = 0; i < treeCount; i++) {
        const side = i % 3 === 0 ? -1 : 1; // denser on the right, title stays clear
        const x = side * (4.9 + rand() * 6.4);
        const z = 1.6 - rand() * 11;
        const groundY = -3.35 + Math.abs(x) * 0.16 + rand() * 1.7;
        const treeScale = 0.85 + rand() * 1.25;
        dummy.position.set(x, groundY + 0.55 * treeScale, z);
        dummy.scale.set(treeScale, treeScale, treeScale);
        dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI, (rand() - 0.5) * 0.14);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        for (let layer = 0; layer < 3; layer++) {
          const r = (1.05 - layer * 0.24) * treeScale * (0.85 + rand() * 0.35);
          dummy.position.set(
            x + (rand() - 0.5) * 0.55 * treeScale,
            groundY + (1.25 + layer * 0.62) * treeScale,
            z + (rand() - 0.5) * 0.55 * treeScale,
          );
          dummy.scale.set(r, r * (0.78 + rand() * 0.25), r);
          dummy.rotation.set(0, rand() * Math.PI * 2, 0);
          dummy.updateMatrix();
          canopies.setMatrixAt(canopyIndex, dummy.matrix);
          tint.setHSL(0.31 + rand() * 0.06, 0.42 + rand() * 0.3, 0.74 + rand() * 0.26);
          canopies.setColorAt(canopyIndex, tint);
          canopyIndex++;
        }
      }
      trunks.castShadow = true;
      canopies.castShadow = true;
      canopies.receiveShadow = true;
      world.add(trunks, canopies);

      /* ---------------------------------------------------------- */
      /* Waterfalls with foam bases                                  */
      /* ---------------------------------------------------------- */
      const falls = new THREE.Group();
      const fallSpecs = [
        { x: 1.6, w: 3.3, h: 9.6, z: -6.7, opacity: 0.92, speed: 0.62 },
        { x: 4, w: 2.1, h: 8.4, z: -6, opacity: 0.84, speed: 0.82 },
        { x: -0.3, w: 1.9, h: 8.8, z: -7.5, opacity: 0.8, speed: 0.52 },
        { x: 5.8, w: 1.5, h: 7.2, z: -7.3, opacity: 0.72, speed: 0.72 },
        { x: -2.3, w: 1.2, h: 6.8, z: -6.5, opacity: 0.66, speed: 0.57 },
      ];
      const foamPads: { mesh: import("three").Mesh; phase: number; base: number }[] = [];
      const foamMat = track(new THREE.MeshBasicMaterial({
        map: foamTexture, transparent: true, opacity: 0.9, depthWrite: false,
      }));
      for (const spec of fallSpecs) {
        // Curved sheet: bows toward the viewer at the base, like real falls.
        const geo = new THREE.PlaneGeometry(spec.w, spec.h, 10, 24);
        const pos = geo.attributes.position as import("three").BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const v = (y + spec.h / 2) / spec.h; // 0 base, 1 top
          pos.setZ(i, Math.pow(1 - v, 2) * 1.15 - Math.pow(Math.abs(x) / (spec.w / 2), 2) * 0.35);
        }
        geo.computeVertexNormals();
        const sheet = new THREE.Mesh(
          track(geo),
          track(new THREE.MeshBasicMaterial({
            map: fallsTexture(), transparent: true, opacity: spec.opacity,
            depthWrite: false, side: THREE.DoubleSide,
          })),
        );
        sheet.position.set(spec.x, 0.75, spec.z);
        sheet.userData.speed = spec.speed;
        falls.add(sheet);
        // Foam pad where the sheet hits the river.
        const foam = new THREE.Mesh(track(new THREE.CircleGeometry(spec.w * 0.85, 26)), foamMat);
        foam.rotation.x = -Math.PI / 2.18;
        foam.position.set(spec.x, -3.58, spec.z + 1.35);
        foam.scale.set(1, 0.55, 1);
        world.add(foam);
        foamPads.push({ mesh: foam, phase: rand() * Math.PI * 2, base: 1 });
      }
      world.add(falls);

      /* ---------------------------------------------------------- */
      /* River                                                       */
      /* ---------------------------------------------------------- */
      const riverGeo = new THREE.PlaneGeometry(38, 17, 36, 14);
      {
        const pos = riverGeo.attributes.position as import("three").BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          pos.setZ(i, Math.sin(x * 0.55 + y * 0.8) * 0.05 + Math.sin(x * 1.7 - y * 1.1) * 0.025);
        }
        riverGeo.computeVertexNormals();
      }
      const waterBump = bumpFrom(waterTexture);
      const river = new THREE.Mesh(
        track(riverGeo),
        track(new THREE.MeshPhysicalMaterial({
          map: waterTexture, bumpMap: waterBump, bumpScale: 0.6,
          roughness: 0.16, metalness: 0.05, clearcoat: 0.65, clearcoatRoughness: 0.32,
          transparent: true, opacity: 0.97, envMapIntensity: 0.9,
        })),
      );
      river.rotation.x = -Math.PI / 2.16;
      river.position.set(0.8, -3.72, -2.2);
      river.receiveShadow = true;
      world.add(river);

      /* ---------------------------------------------------------- */
      /* Coracles: lathe hull, woven texture, people, wake, lantern  */
      /* ---------------------------------------------------------- */
      const hullProfile = [
        new THREE.Vector2(0.02, -0.3), new THREE.Vector2(0.42, -0.29),
        new THREE.Vector2(0.68, -0.2), new THREE.Vector2(0.82, -0.02),
        new THREE.Vector2(0.87, 0.18),
      ];
      const hullGeo = track(new THREE.LatheGeometry(hullProfile, 30));
      const floorGeo = track(new THREE.CircleGeometry(0.68, 26));
      const rimGeo = track(new THREE.TorusGeometry(0.87, 0.075, 10, 36));
      const benchGeo = track(new THREE.BoxGeometry(1.05, 0.07, 0.3));
      const weaveMat = track(new THREE.MeshStandardMaterial({
        map: weaveTexture, bumpMap: bumpFrom(weaveTexture), bumpScale: 0.5,
        roughness: 0.88, side: THREE.DoubleSide,
      }));
      const darkWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x5d3d20, roughness: 0.92 }));
      const skinMat = track(new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.75 }));
      const vestMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 }));
      const shirtMats = [0x2563eb, 0xdb2777, 0x059669, 0xeab308].map((color) =>
        track(new THREE.MeshStandardMaterial({ color, roughness: 0.8 })),
      );
      const torsoGeo = track(new THREE.CapsuleGeometry(0.16, 0.3, 4, 10));
      const headGeo = track(new THREE.SphereGeometry(0.14, 14, 11));
      const lanternMat = track(new THREE.MeshStandardMaterial({
        color: 0xffc46b, emissive: 0xff9a2e, emissiveIntensity: 0.15, roughness: 0.4,
      }));
      const lanternGeo = track(new THREE.SphereGeometry(0.1, 12, 10));
      const poleGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6));
      const wakeGeo = track(new THREE.RingGeometry(0.92, 1.04, 40));
      const wakeMat = track(new THREE.MeshBasicMaterial({
        color: 0xe8fbff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide,
      }));
      const wakes: { mesh: import("three").Mesh; phase: number }[] = [];

      const makePerson = (shirt: import("three").Material, withVest: boolean) => {
        const person = new THREE.Group();
        const torso = new THREE.Mesh(torsoGeo, withVest ? vestMat : shirt);
        torso.position.y = 0.32;
        torso.castShadow = true;
        const head = new THREE.Mesh(headGeo, skinMat);
        head.position.y = 0.72;
        head.castShadow = true;
        person.add(torso, head);
        return person;
      };
      const makeCoracle = (x: number, y: number, z: number, scale: number, people: number, boatman: boolean) => {
        const group = new THREE.Group();
        const hull = new THREE.Mesh(hullGeo, weaveMat);
        hull.castShadow = true;
        hull.receiveShadow = true;
        const floor = new THREE.Mesh(floorGeo, weaveMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.2;
        const rim = new THREE.Mesh(rimGeo, darkWoodMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.18;
        rim.castShadow = true;
        const bench = new THREE.Mesh(benchGeo, darkWoodMat);
        bench.position.y = -0.02;
        group.add(hull, floor, rim, bench);
        for (let i = 0; i < people; i++) {
          const person = makePerson(shirtMats[Math.floor(rand() * shirtMats.length)], true);
          const angle = (i / Math.max(1, people)) * Math.PI * 1.5 + 0.5;
          person.position.set(Math.cos(angle) * 0.34, -0.05, Math.sin(angle) * 0.34);
          person.rotation.y = angle + Math.PI / 2;
          group.add(person);
        }
        if (boatman) {
          const man = makePerson(shirtMats[0], false);
          man.position.set(-0.48, 0.02, 0);
          man.rotation.y = Math.PI / 2;
          const oar = new THREE.Mesh(poleGeo, darkWoodMat);
          oar.position.set(-0.72, 0.18, 0.22);
          oar.rotation.z = 0.85;
          oar.rotation.x = 0.3;
          group.add(man, oar);
        }
        // Lantern on a short pole — glows at sunset/night.
        const pole = new THREE.Mesh(poleGeo, darkWoodMat);
        pole.position.set(0.62, 0.42, -0.4);
        const lantern = new THREE.Mesh(lanternGeo, lanternMat);
        lantern.position.set(0.62, 0.88, -0.4);
        group.add(pole, lantern);
        group.position.set(x, y, z);
        group.scale.setScalar(scale);
        group.userData = { baseY: y, phase: rand() * Math.PI * 2, spin: 0.13 + rand() * 0.18 };
        world.add(group);
        const wake = new THREE.Mesh(wakeGeo, wakeMat.clone());
        track(wake.material as import("three").Material);
        wake.rotation.x = -Math.PI / 2.16;
        wake.position.set(x, y - 0.24, z);
        wake.scale.setScalar(scale);
        wake.userData.baseScale = scale;
        world.add(wake);
        wakes.push({ mesh: wake, phase: group.userData.phase as number });
        return group;
      };
      const coracles = [
        makeCoracle(4.7, -3.32, 0.7, 1.18, 2, true),
        makeCoracle(6.4, -3.42, -2.5, 0.95, 2, true),
        makeCoracle(0.7, -3.46, -3.9, 0.78, 1, true),
        makeCoracle(-3.7, -3.42, -1.7, 0.88, 2, false),
      ];

      /* ---------------------------------------------------------- */
      /* Particles: mist, spray, stars (soft round sprites)          */
      /* ---------------------------------------------------------- */
      const makeParticles = (count: number, color: number, size: number, opacity: number, spread: [number, number, number], centre: [number, number, number]) => {
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          positions[i * 3] = centre[0] + (rand() - 0.5) * spread[0];
          positions[i * 3 + 1] = centre[1] + (rand() - 0.5) * spread[1];
          positions[i * 3 + 2] = centre[2] + (rand() - 0.5) * spread[2];
        }
        const geometry = track(new THREE.BufferGeometry());
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const material = track(new THREE.PointsMaterial({
          color, size, map: softTexture, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
        }));
        const points = new THREE.Points(geometry, material);
        world.add(points);
        return points;
      };
      const mist = makeParticles(finePointer ? 440 : 260, 0xeefaff, 0.55, 0.22, [15, 5.5, 6], [1.6, -0.9, -4.6]);
      const spray = makeParticles(finePointer ? 300 : 180, 0xffffff, 0.16, 0.55, [8.5, 3.4, 3], [1.8, -2.3, -4.9]);
      const stars = makeParticles(240, 0xfff7cc, 0.12, 0, [34, 13, 8], [0, 7, -11]);

      /* Sun / moon disc + halo */
      const sunDisc = new THREE.Mesh(
        track(new THREE.CircleGeometry(1.05, 40)),
        track(new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: 0.96, depthWrite: false, fog: false })),
      );
      sunDisc.position.set(9, 7.5, -17);
      scene.add(sunDisc);
      const haloMat = track(new THREE.SpriteMaterial({
        map: softTexture, color: 0xffe9b0, transparent: true, opacity: 0.55, depthWrite: false, fog: false,
      }));
      const halo = new THREE.Sprite(haloMat);
      halo.scale.setScalar(7);
      halo.position.copy(sunDisc.position);
      scene.add(halo);

      let lanternBase = MODES.morning.lantern;
      const applyMode = (next: TimeMode) => {
        const m = MODES[next];
        (scene.fog as import("three").Fog).color.setHex(m.fog);
        skyUniforms.topColor.value.setHex(m.skyTop);
        skyUniforms.horizonColor.value.setHex(m.skyHorizon);
        skyUniforms.bottomColor.value.setHex(m.skyBottom);
        ambient.intensity = m.ambient;
        ambient.color.setHex(m.ambientColor);
        hemi.intensity = m.hemi;
        hemi.color.setHex(m.hemiSky);
        hemi.groundColor.setHex(m.hemiGround);
        sun.intensity = m.sun;
        sun.color.setHex(m.sunColor);
        sun.position.set(...m.sunPos);
        fill.intensity = m.fill;
        glow.intensity = next === "night" ? 30 : next === "sunset" ? 15 : 0;
        renderer.toneMappingExposure = m.exposure;
        lanternBase = m.lantern;
        lanternMat.emissiveIntensity = m.lantern;
        (stars.material as import("three").PointsMaterial).opacity = m.stars;
        (sunDisc.material as import("three").MeshBasicMaterial).color.setHex(
          next === "night" ? 0xe8eef7 : next === "sunset" ? 0xff8a3c : 0xfff2cf,
        );
        haloMat.color.setHex(next === "night" ? 0xaec6e8 : next === "sunset" ? 0xff9a4d : 0xffe9b0);
        haloMat.opacity = next === "night" ? 0.32 : 0.55;
        sunDisc.position.set(next === "morning" ? 9 : -9, next === "sunset" ? 2.6 : 7.5, -17);
        halo.position.copy(sunDisc.position);
        if (reducedMotion) renderFrame();
      };
      applyModeRef.current = applyMode;

      /* Drag to look around + parallax + inertia */
      const view = { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0, velYaw: 0, velPitch: 0, dragging: false, px: 0, py: 0, parX: 0, parY: 0 };
      const section = host.closest("[data-explore-3d]") as HTMLElement | null ?? host;
      const onDown = (e: PointerEvent) => {
        if ((e.target as HTMLElement).closest("a,button")) return;
        view.dragging = true;
        view.px = e.clientX;
        view.py = e.clientY;
        view.velYaw = 0;
        view.velPitch = 0;
        section.setPointerCapture?.(e.pointerId);
      };
      const onMove = (e: PointerEvent) => {
        const rect = section.getBoundingClientRect();
        if (!view.dragging) {
          if (finePointer && rect.width > 0) {
            view.parX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
            view.parY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          }
          return;
        }
        const dx = e.clientX - view.px;
        const dy = e.clientY - view.py;
        view.px = e.clientX;
        view.py = e.clientY;
        view.velYaw = -dx * 0.0032;
        view.velPitch = -dy * 0.0022;
        view.targetYaw = Math.max(-0.95, Math.min(0.95, view.targetYaw + view.velYaw));
        view.targetPitch = Math.max(-0.38, Math.min(0.38, view.targetPitch + view.velPitch));
      };
      const onUp = () => {
        view.dragging = false;
      };
      if (!reducedMotion) {
        section.addEventListener("pointerdown", onDown);
        section.addEventListener("pointermove", onMove, { passive: true });
        section.addEventListener("pointerup", onUp);
        section.addEventListener("pointercancel", onUp);
        section.addEventListener("pointerleave", onUp);
      }

      const resize = () => {
        const width = host.clientWidth || 1;
        const height = host.clientHeight || 1;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        world.scale.setScalar(camera.aspect > 1.15 ? 0.92 : 0.8);
        world.position.x = camera.aspect > 1.15 ? 0.9 : 0;
        camera.updateProjectionMatrix();
      };
      resize();
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);

      let raf = 0;
      let running = false;
      let visible = true;
      const clock = new THREE.Clock();
      const renderFrame = () => {
        const t = clock.getElapsedTime();
        if (!view.dragging) {
          view.targetYaw = Math.max(-0.95, Math.min(0.95, view.targetYaw + view.velYaw));
          view.targetPitch = Math.max(-0.38, Math.min(0.38, view.targetPitch + view.velPitch));
          view.velYaw *= 0.94;
          view.velPitch *= 0.94;
        }
        view.yaw += (view.targetYaw - view.yaw) * 0.07;
        view.pitch += (view.targetPitch - view.pitch) * 0.07;
        const idle = reducedMotion ? 0 : Math.sin(t * 0.16) * 0.045;
        world.rotation.y = view.yaw + view.parX * 0.08 + idle;
        world.rotation.x = view.pitch + view.parY * 0.03;
        const intro = reducedMotion ? 1 : Math.min(1, t / 2.6);
        const ease = 1 - Math.pow(1 - intro, 3);
        camera.position.z = 20 - ease * 4.8;
        camera.position.x = view.parX * 0.7 + Math.sin(view.yaw) * 2.2;
        camera.position.y = 3 - ease * 0.65 - view.parY * 0.35 + (reducedMotion ? 0 : Math.sin(t * 0.35) * 0.09);
        camera.lookAt(0.6, -0.25, -4);
        for (const sheet of falls.children) {
          const material = (sheet as import("three").Mesh).material as import("three").MeshBasicMaterial;
          if (material.map && !reducedMotion) material.map.offset.y = -(t * (sheet.userData.speed as number)) % 1;
        }
        if (!reducedMotion) {
          waterTexture.offset.x = (t * 0.016) % 1;
          waterTexture.offset.y = (t * 0.026) % 1;
          waterBump.offset.copy(waterTexture.offset);
          mist.rotation.y = t * 0.014;
          mist.position.y = Math.sin(t * 0.22) * 0.24;
          spray.position.y = ((t * 0.32) % 1.1) - 0.55;
          stars.rotation.y = t * 0.006;
          for (const foam of foamPads) {
            const pulse = 1 + Math.sin(t * 1.7 + foam.phase) * 0.09;
            foam.mesh.scale.set(foam.base * pulse, 0.55 * pulse, 1);
          }
          for (const wake of wakes) {
            const cycle = ((t * 0.32 + wake.phase) % 1 + 1) % 1;
            wake.mesh.scale.setScalar((wake.mesh.userData.baseScale as number) * (1 + cycle * 0.85));
            (wake.mesh.material as import("three").MeshBasicMaterial).opacity = 0.42 * (1 - cycle);
          }
          lanternMat.emissiveIntensity = lanternBase * (1 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 13.7) * 0.05);
        }
        for (const coracle of coracles) {
          const { baseY, phase, spin } = coracle.userData as { baseY: number; phase: number; spin: number };
          coracle.position.y = baseY + (reducedMotion ? 0 : Math.sin(t * 1.15 + phase) * 0.11);
          coracle.rotation.y = (reducedMotion ? 0 : t * spin) + phase;
          coracle.rotation.z = reducedMotion ? 0 : Math.sin(t * 0.9 + phase) * 0.045;
          coracle.rotation.x = reducedMotion ? 0 : Math.cos(t * 0.8 + phase) * 0.03;
        }
        renderer.render(scene, camera);
      };
      const loop = () => {
        if (!running) return;
        if (!filmRef.current) renderFrame();
        raf = requestAnimationFrame(loop);
      };
      const setRunning = (next: boolean) => {
        if (reducedMotion) return;
        if (next && !running) {
          running = true;
          raf = requestAnimationFrame(loop);
        } else if (!next && running) {
          running = false;
          cancelAnimationFrame(raf);
        }
      };
      applyMode(modeRef.current);
      if (reducedMotion) renderFrame();
      else setRunning(true);
      const intersection = new IntersectionObserver(
        (entries) => {
          visible = entries[0]?.isIntersecting ?? true;
          setRunning(visible && !document.hidden);
        },
        { threshold: 0.02 },
      );
      intersection.observe(host);
      const onVisibility = () => setRunning(visible && !document.hidden);
      document.addEventListener("visibilitychange", onVisibility);

      cleanup = () => {
        setRunning(false);
        cancelAnimationFrame(raf);
        intersection.disconnect();
        resizeObserver.disconnect();
        document.removeEventListener("visibilitychange", onVisibility);
        section.removeEventListener("pointerdown", onDown);
        section.removeEventListener("pointermove", onMove);
        section.removeEventListener("pointerup", onUp);
        section.removeEventListener("pointercancel", onUp);
        section.removeEventListener("pointerleave", onUp);
        for (const item of disposables) item.dispose();
        renderer.dispose();
        renderer.domElement.remove();
        applyModeRef.current = null;
      };
    };
    void start();
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  const hotspots = isHero
    ? [
        { label: labels.coracle, icon: "🚣", href: "#experience-coracle", className: "left-[66%] top-[66%]" },
        { label: labels.food, icon: "🍽️", href: "#experience-food", className: "left-[84%] top-[46%] hidden sm:inline-flex" },
        { label: labels.massage, icon: "💆", href: "#experience-massage", className: "left-[60%] top-[30%] hidden md:inline-flex" },
        { label: labels.stay, icon: "🏠", href: "#experience-stay", className: "left-[86%] top-[74%] hidden lg:inline-flex" },
      ]
    : [
        { label: labels.coracle, icon: "🚣", href: "#experience-coracle", className: "left-[58%] top-[62%]" },
        { label: labels.food, icon: "🍽️", href: "#experience-food", className: "left-[16%] top-[58%] hidden sm:inline-flex" },
        { label: labels.massage, icon: "💆", href: "#experience-massage", className: "left-[78%] top-[34%] hidden md:inline-flex" },
        { label: labels.stay, icon: "🏠", href: "#experience-stay", className: "left-[10%] top-[30%]" },
      ];
  const modeButtons: { key: TimeMode; label: string; icon: string }[] = [
    { key: "morning", label: labels.morning, icon: "☀️" },
    { key: "sunset", label: labels.sunset, icon: "🌅" },
    { key: "night", label: labels.night, icon: "🌙" },
  ];

  return (
    <div
      data-explore-3d
      data-fullscreen-hero={isHero || undefined}
      className={`explore-3d relative isolate cursor-grab touch-pan-y select-none overflow-hidden active:cursor-grabbing ${
        isHero ? "h-[100svh] min-h-[640px] w-full" : "h-[520px] rounded-[2rem] shadow-2xl sm:h-[580px]"
      }`}
      style={{ background: MODES[mode].sky, transition: "background 0.8s ease" }}
    >
      {/* Poster fallback until WebGL is ready / if it fails */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/hogenakkal-hero-3d-poster.jpg"
        alt=""
        aria-hidden="true"
        className={`absolute inset-0 z-0 h-full w-full object-cover transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
      />
      <div ref={hostRef} aria-hidden="true" className="hero-3d-canvas pointer-events-none absolute inset-0 z-[1]" />
      {film && filmSrc ? (
        <video
          ref={videoRef}
          src={filmSrc}
          poster="/images/hogenakkal-hero-3d-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
          className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover"
        />
      ) : null}
      {isHero ? <div className="home-hero-scrim pointer-events-none absolute inset-0 z-[2]" aria-hidden="true" /> : null}
      {children}

      {/* Time of day */}
      <div className={`absolute right-4 z-[4] flex gap-1.5 rounded-full bg-slate-950/45 p-1.5 backdrop-blur ${isHero ? "top-28 sm:top-24" : "top-4"}`} role="group" aria-label="Time of day">
        {modeButtons.map((b) => (
          <button
            key={b.key}
            type="button"
            onClick={() => chooseMode(b.key)}
            aria-pressed={mode === b.key}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              mode === b.key ? "bg-amber-400 text-slate-950" : "text-white hover:bg-white/15"
            }`}
          >
            <span aria-hidden="true">{b.icon}</span> {b.label}
          </button>
        ))}
      </div>

      {isHero && filmSrc ? (
        <div
          role="group"
          aria-label="Hero view"
          className="absolute bottom-20 left-1/2 z-[4] flex -translate-x-1/2 gap-1.5 rounded-full bg-slate-950/55 p-1.5 shadow-2xl backdrop-blur sm:left-auto sm:right-4 sm:translate-x-0"
        >
          <button
            type="button"
            onClick={() => setFilmMode(true)}
            aria-pressed={film}
            className={`watch-film-3d whitespace-nowrap rounded-full px-5 py-3 text-sm font-extrabold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              film ? "bg-amber-400 text-slate-950" : "bg-white/92 text-slate-900 hover:scale-105"
            }`}
          >
            🎬 {labels.watchFilm ?? "Watch film"}
          </button>
          <button
            type="button"
            onClick={() => setFilmMode(false)}
            aria-pressed={!film}
            className={`watch-film-3d whitespace-nowrap rounded-full px-5 py-3 text-sm font-extrabold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              !film ? "bg-amber-400 text-slate-950" : "bg-white/92 text-slate-900 hover:scale-105"
            }`}
          >
            🌊 {labels.explore3d ?? "Explore in 3D"}
          </button>
        </div>
      ) : null}

      {/* Hotspots */}
      {hotspots.map((h) => (
        <Link
          key={h.href}
          href={h.href}
          className={`hotspot-3d absolute z-[4] inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-white/92 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-xl ring-1 ring-white/60 backdrop-blur transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${h.className}`}
        >
          <span className="hotspot-dot" aria-hidden="true" />
          <span aria-hidden="true">{h.icon}</span> {h.label}
        </Link>
      ))}

      {!film ? (
        <p className="pointer-events-none absolute bottom-4 left-1/2 z-[4] -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/50 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur">
          ↔ {labels.drag}
        </p>
      ) : null}
      {isHero && labels.scroll ? (
        <Link
          href="#journey"
          className="absolute bottom-4 left-4 z-[4] inline-flex items-center gap-2 rounded-full bg-slate-950/50 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-slate-950/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {labels.scroll} <span className="scroll-cue" aria-hidden="true">↓</span>
        </Link>
      ) : null}
    </div>
  );
}
