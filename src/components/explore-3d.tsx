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

const MODES: Record<
  TimeMode,
  { sky: string; fog: number; ambient: number; ambientColor: number; sun: number; sunColor: number; sunPos: [number, number, number]; fill: number; stars: number }
> = {
  morning: {
    sky: "linear-gradient(180deg,#7dd3e8 0%,#bfe8df 42%,#173c3b 100%)",
    fog: 0x9fd8cf, ambient: 1.7, ambientColor: 0xd8f3ec, sun: 3.6, sunColor: 0xfff2cf,
    sunPos: [7, 10, 7], fill: 36, stars: 0,
  },
  sunset: {
    sky: "linear-gradient(180deg,#312e5f 0%,#c2410c 46%,#f59e0b 62%,#173c3b 100%)",
    fog: 0x8a5a44, ambient: 1.05, ambientColor: 0xffd9b3, sun: 3.1, sunColor: 0xff9a3c,
    sunPos: [-8, 3.2, 6], fill: 20, stars: 0.25,
  },
  night: {
    sky: "linear-gradient(180deg,#020617 0%,#0b2536 52%,#06231f 100%)",
    fog: 0x0a2e33, ambient: 0.55, ambientColor: 0x93c5fd, sun: 0.9, sunColor: 0xbfdbfe,
    sunPos: [-6, 9, 4], fill: 46, stars: 1,
  },
};

/**
 * Tideline-style interactive 3D Hogenakkal world.
 * Drag to look around (with inertia), Morning/Sunset/Night changes the
 * whole scene, and hotspot buttons jump to booking sections.
 * Canvas is decorative; all controls are real buttons/links outside it.
 * WebGL failure or reduced-motion leaves the poster + controls usable.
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
  const [film, setFilm] = useState(false);
  const filmRef = useRef(false);
  const toggleFilm = () => {
    setFilm((v) => {
      filmRef.current = !v;
      return !v;
    });
  };

  const chooseMode = (next: TimeMode) => {
    setMode(next);
    modeRef.current = next;
    applyModeRef.current?.(next);
  };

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
      scene.fog = new THREE.Fog(0x9fd8cf, 16, 42);
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 90);
      camera.position.set(0, 3, 20);
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 1.75 : 1.5));
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      host.appendChild(renderer.domElement);
      setReady(true);

      const world = new THREE.Group();
      scene.add(world);
      const ambient = new THREE.AmbientLight(0xd8f3ec, 1.7);
      scene.add(ambient);
      const sun = new THREE.DirectionalLight(0xfff2cf, 3.6);
      sun.position.set(7, 10, 7);
      scene.add(sun);
      const fill = new THREE.PointLight(0x22d3ee, 36, 34);
      fill.position.set(-5, 2, 7);
      scene.add(fill);
      const glow = new THREE.PointLight(0xf59e0b, 0, 22);
      glow.position.set(4.5, -1.5, 3);
      scene.add(glow);

      const disposables: { dispose: () => void }[] = [];
      const track = <T extends { dispose: () => void }>(item: T): T => {
        disposables.push(item);
        return item;
      };
      let seed = 1234;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      /* Rocky gorge */
      const rockGeo = track(new THREE.DodecahedronGeometry(1, 1));
      const rockMats = [0x5b6b5e, 0x6b7a63, 0x4c5f57, 0x7a7a63, 0x5f6e5a, 0x68705f].map((color) =>
        track(new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true, emissive: 0x0a201c, emissiveIntensity: 0.12 })),
      );
      for (let i = 0; i < 54; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const depth = rand();
        const rock = new THREE.Mesh(rockGeo, rockMats[i % rockMats.length]);
        rock.position.set(side * (4.6 + depth * 6.5 + rand() * 1.8), -3.8 + rand() * 6.4, -2.5 - depth * 8);
        rock.scale.set(0.9 + rand() * 1.9, 1.3 + rand() * 2.7, 0.9 + rand() * 1.6);
        rock.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
        world.add(rock);
      }
      for (let i = 0; i < 16; i++) {
        const rock = new THREE.Mesh(rockGeo, rockMats[(i + 1) % rockMats.length]);
        rock.position.set(-7 + i * 0.95 + rand() * 0.4, 2.4 + rand() * 2.2, -11 - rand() * 2);
        rock.scale.set(1.4 + rand() * 1.5, 2.1 + rand() * 1.9, 1.3);
        rock.rotation.set(rand(), rand() * Math.PI, rand());
        world.add(rock);
      }
      /* Green tree cones on the banks */
      const treeGeo = track(new THREE.ConeGeometry(0.55, 1.7, 7));
      const treeMats = [0x1d7a4f, 0x2c8a57, 0x17603f, 0x3d9968].map((color) =>
        track(new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true })),
      );
      for (let i = 0; i < 78; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const tree = new THREE.Mesh(treeGeo, treeMats[i % treeMats.length]);
        tree.position.set(side * (4.2 + rand() * 6.5), 0.6 + rand() * 3.8, -2.5 - rand() * 8);
        tree.scale.set(0.7 + rand() * 0.9, 0.9 + rand() * 1.5, 0.7 + rand() * 0.9);
        world.add(tree);
      }

      /* Waterfall sheets */
      const makeStreakTexture = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const wash = ctx.createLinearGradient(0, 0, 256, 0);
          wash.addColorStop(0, "rgba(240,253,255,0)");
          wash.addColorStop(0.5, "rgba(240,253,255,0.20)");
          wash.addColorStop(1, "rgba(240,253,255,0)");
          ctx.fillStyle = wash;
          ctx.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 320; i++) {
            const len = 60 + Math.random() * 190;
            const grad = ctx.createLinearGradient(0, 0, 0, len);
            grad.addColorStop(0, "rgba(255,255,255,0)");
            grad.addColorStop(0.4, `rgba(240,253,255,${0.16 + Math.random() * 0.38})`);
            grad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = grad;
            ctx.save();
            ctx.translate(Math.random() * 256, Math.random() * 256);
            ctx.fillRect(0, 0, 0.6 + Math.random() * 1.3, len);
            ctx.restore();
          }
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        return track(texture);
      };
      const falls = new THREE.Group();
      const fallSpecs = [
        { x: 1.6, w: 3.2, h: 10, z: -6.6, opacity: 0.82, speed: 0.6 },
        { x: 3.9, w: 2, h: 8.6, z: -5.8, opacity: 0.72, speed: 0.8 },
        { x: -0.2, w: 1.8, h: 9, z: -7.4, opacity: 0.68, speed: 0.5 },
        { x: 5.7, w: 1.4, h: 7.2, z: -7.2, opacity: 0.6, speed: 0.7 },
        { x: -2.2, w: 1.1, h: 6.6, z: -6.4, opacity: 0.55, speed: 0.55 },
      ];
      for (const spec of fallSpecs) {
        const texture = makeStreakTexture();
        texture.repeat.set(2.2, 1.25);
        const sheet = new THREE.Mesh(
          track(new THREE.PlaneGeometry(spec.w, spec.h, 1, 12)),
          track(new THREE.MeshBasicMaterial({
            map: texture, transparent: true, opacity: spec.opacity,
            depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
          })),
        );
        sheet.position.set(spec.x, 0.5, spec.z);
        sheet.userData.speed = spec.speed;
        falls.add(sheet);
      }
      world.add(falls);

      /* River */
      const riverTexture = (() => {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#0d6e66";
          ctx.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 170; i++) {
            ctx.strokeStyle = `rgba(190,250,255,${0.08 + Math.random() * 0.24})`;
            ctx.lineWidth = 1 + Math.random() * 2.4;
            ctx.beginPath();
            const y = Math.random() * 256;
            const x = Math.random() * 256;
            ctx.moveTo(x, y);
            ctx.bezierCurveTo(x + 24, y - 6, x + 48, y + 6, x + 76, y);
            ctx.stroke();
          }
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(3, 2);
        return track(texture);
      })();
      const river = new THREE.Mesh(
        track(new THREE.PlaneGeometry(34, 15)),
        track(new THREE.MeshStandardMaterial({ map: riverTexture, transparent: true, opacity: 0.97, roughness: 0.3, metalness: 0.08 })),
      );
      river.rotation.x = -Math.PI / 2.25;
      river.position.set(1.2, -3.7, -2.5);
      world.add(river);

      /* Coracles */
      const bodyGeo = track(new THREE.CylinderGeometry(0.85, 0.62, 0.34, 24, 1, true));
      const floorGeo = track(new THREE.CircleGeometry(0.66, 24));
      const rimGeo = track(new THREE.TorusGeometry(0.85, 0.09, 10, 32));
      const coracleMat = track(new THREE.MeshStandardMaterial({ color: 0xa86a35, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x2a1503, emissiveIntensity: 0.4 }));
      const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 }));
      const makeCoracle = (x: number, y: number, z: number, scale: number) => {
        const group = new THREE.Group();
        const floor = new THREE.Mesh(floorGeo, darkMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.14;
        const rim = new THREE.Mesh(rimGeo, darkMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.17;
        group.add(new THREE.Mesh(bodyGeo, coracleMat), floor, rim);
        group.position.set(x, y, z);
        group.scale.setScalar(scale);
        group.userData = { baseY: y, phase: rand() * Math.PI * 2, spin: 0.14 + rand() * 0.2 };
        world.add(group);
        return group;
      };
      const coracles = [
        makeCoracle(4.7, -3.3, 0.6, 1.25),
        makeCoracle(6.2, -3.4, -2.4, 1),
        makeCoracle(0.8, -3.45, -3.8, 0.8),
        makeCoracle(-3.6, -3.4, -1.8, 0.9),
      ];

      /* Particles: mist, spray, stars/fireflies (soft round sprites) */
      const softTexture = (() => {
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
          grad.addColorStop(0, "rgba(255,255,255,1)");
          grad.addColorStop(0.45, "rgba(255,255,255,0.55)");
          grad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 64, 64);
        }
        return track(new THREE.CanvasTexture(canvas));
      })();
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
      const mist = makeParticles(finePointer ? 560 : 320, 0xe8fbff, 0.38, 0.3, [15, 6, 6], [1.6, -0.6, -4.5]);
      const spray = makeParticles(finePointer ? 340 : 200, 0xffffff, 0.17, 0.5, [8, 3.6, 3], [1.8, -2.2, -4.8]);
      const stars = makeParticles(260, 0xfff7cc, 0.13, 0, [30, 12, 8], [0, 6, -9]);

      /* Sun / moon disc */
      const sunDisc = new THREE.Mesh(
        track(new THREE.CircleGeometry(1.15, 40)),
        track(new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: 0.95, depthWrite: false })),
      );
      sunDisc.position.set(7.5, 6.5, -13);
      world.add(sunDisc);

      const applyMode = (next: TimeMode) => {
        const m = MODES[next];
        (scene.fog as import("three").Fog).color.setHex(m.fog);
        ambient.intensity = m.ambient;
        ambient.color.setHex(m.ambientColor);
        sun.intensity = m.sun;
        sun.color.setHex(m.sunColor);
        sun.position.set(...m.sunPos);
        fill.intensity = m.fill;
        glow.intensity = next === "night" ? 30 : next === "sunset" ? 14 : 0;
        (stars.material as import("three").PointsMaterial).opacity = m.stars;
        (sunDisc.material as import("three").MeshBasicMaterial).color.setHex(
          next === "night" ? 0xe2e8f0 : next === "sunset" ? 0xff8a3c : 0xfff2cf,
        );
        sunDisc.position.set(next === "morning" ? 7.5 : -7.5, next === "sunset" ? 2.2 : 6.5, -13);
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
          riverTexture.offset.x = (t * 0.018) % 1;
          riverTexture.offset.y = (t * 0.03) % 1;
          mist.rotation.y = t * 0.016;
          mist.position.y = Math.sin(t * 0.22) * 0.24;
          spray.position.y = ((t * 0.32) % 1.1) - 0.55;
          stars.rotation.y = t * 0.006;
        }
        for (const coracle of coracles) {
          const { baseY, phase, spin } = coracle.userData as { baseY: number; phase: number; spin: number };
          coracle.position.y = baseY + (reducedMotion ? 0 : Math.sin(t * 1.15 + phase) * 0.13);
          coracle.rotation.y = (reducedMotion ? 0 : t * spin) + phase;
          coracle.rotation.z = reducedMotion ? 0 : Math.sin(t * 0.9 + phase) * 0.05;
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
        <button
          type="button"
          onClick={toggleFilm}
          aria-pressed={film}
          className="watch-film-3d absolute bottom-16 right-4 z-[4] rounded-full bg-white/92 px-4 py-2 text-xs font-bold text-slate-900 shadow-xl backdrop-blur transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {film ? `🌊 ${labels.explore3d ?? "Explore in 3D"}` : `🎬 ${labels.watchFilm ?? "Watch film"}`}
        </button>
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

      <p className="pointer-events-none absolute bottom-4 left-1/2 z-[4] -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/50 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur">
        ↔ {labels.drag}
      </p>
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
