"use client";

import { useEffect, useRef } from "react";

/**
 * Interactive Three.js hero scene for the homepage.
 *
 * A stylised Hogenakkal gorge — layered rocks, animated waterfall sheets,
 * a river plane, drifting mist and bobbing coracles — rendered on a
 * transparent canvas above the existing hero photo/video, so the photo is
 * always the poster/fallback and the headline/CTAs stay readable on top.
 *
 * Performance & accessibility:
 * - three.js is imported lazily inside an effect, so it never blocks LCP.
 * - Pixel ratio is capped, rendering pauses off-screen / when the tab is
 *   hidden, and everything is disposed on unmount.
 * - prefers-reduced-motion renders a single static frame.
 * - If WebGL is unavailable the canvas removes itself and the photo hero
 *   underneath is shown exactly as before.
 * - The canvas is aria-hidden and pointer-events-none; parallax listens on
 *   the hero section, so links/buttons remain fully clickable/tappable.
 */
export function Hero3D({ className = "" }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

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
        host.remove();
        return;
      }
      if (cancelled) return;

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const finePointer = window.matchMedia("(pointer: fine)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      } catch {
        host.remove();
        return;
      }

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x173c3b, 16, 34);

      const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 80);
      camera.position.set(0, 1.6, 15);

      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 1.75 : 1.5));
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      host.appendChild(renderer.domElement);

      const world = new THREE.Group();
      scene.add(world);

      scene.add(new THREE.AmbientLight(0xbfe8df, 1.15));
      const sun = new THREE.DirectionalLight(0xffe3b3, 2.4);
      sun.position.set(6, 9, 7);
      scene.add(sun);
      const fill = new THREE.PointLight(0x22d3ee, 18, 30);
      fill.position.set(-5, 2, 6);
      scene.add(fill);

      const disposables: { dispose: () => void }[] = [];
      const track = <T extends { dispose: () => void }>(item: T): T => {
        disposables.push(item);
        return item;
      };

      /* ---------------- Rocky gorge (layered depth) ---------------- */
      const rockGeo = track(new THREE.DodecahedronGeometry(1, 0));
      const rockMats = [0x2c4a44, 0x3a5a4e, 0x223d3a, 0x4a5d4a].map((color) =>
        track(new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true })),
      );
      // Deterministic pseudo-random so the composition is stable.
      let seed = 42;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const rocks = new THREE.Group();
      for (let i = 0; i < 46; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const depth = rand();
        const rock = new THREE.Mesh(rockGeo, rockMats[i % rockMats.length]);
        rock.position.set(
          side * (3.4 + depth * 5.5 + rand() * 1.6),
          -3.4 + rand() * 6.4,
          -2 - depth * 7,
        );
        rock.scale.set(1 + rand() * 2.4, 1.4 + rand() * 3.2, 1 + rand() * 1.8);
        rock.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
        rocks.add(rock);
      }
      // Back wall behind the falls
      for (let i = 0; i < 14; i++) {
        const rock = new THREE.Mesh(rockGeo, rockMats[(i + 1) % rockMats.length]);
        rock.position.set(-6 + i * 0.95 + rand() * 0.4, 2.6 + rand() * 2.4, -9.5 - rand() * 2);
        rock.scale.set(1.6 + rand() * 1.6, 2.4 + rand() * 2.2, 1.4);
        rock.rotation.set(rand(), rand() * Math.PI, rand());
        rocks.add(rock);
      }
      world.add(rocks);

      /* ---------------- Waterfall sheets ---------------- */
      const makeStreakTexture = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 128;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, 128, 256);
          for (let i = 0; i < 90; i++) {
            const x = Math.random() * 128;
            const len = 40 + Math.random() * 180;
            const grad = ctx.createLinearGradient(0, 0, 0, len);
            grad.addColorStop(0, "rgba(255,255,255,0)");
            grad.addColorStop(0.4, `rgba(224,247,250,${0.35 + Math.random() * 0.55})`);
            grad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = grad;
            ctx.save();
            ctx.translate(x, Math.random() * 256);
            ctx.fillRect(0, 0, 1 + Math.random() * 2.4, len);
            ctx.restore();
          }
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        return track(texture);
      };

      const fallsGroup = new THREE.Group();
      const fallTextures: import("three").CanvasTexture[] = [];
      const fallSpecs = [
        { x: 1.7, w: 2.5, h: 8.6, z: -6.4, opacity: 0.95, speed: 0.55 },
        { x: 3.6, w: 1.7, h: 7.6, z: -5.6, opacity: 0.8, speed: 0.75 },
        { x: 0.1, w: 1.4, h: 7.9, z: -7.1, opacity: 0.7, speed: 0.45 },
        { x: 5.2, w: 1.1, h: 6.4, z: -6.9, opacity: 0.6, speed: 0.65 },
      ];
      for (const spec of fallSpecs) {
        const texture = makeStreakTexture();
        texture.repeat.set(1.6, 1.4);
        fallTextures.push(texture);
        const material = track(
          new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            opacity: spec.opacity,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          }),
        );
        const geometry = track(new THREE.PlaneGeometry(spec.w, spec.h, 1, 12));
        const sheet = new THREE.Mesh(geometry, material);
        sheet.position.set(spec.x, 0.4, spec.z);
        sheet.rotation.x = 0.06;
        sheet.userData.speed = spec.speed;
        fallsGroup.add(sheet);
      }
      world.add(fallsGroup);

      /* ---------------- River ---------------- */
      const riverTexture = (() => {
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#0d5c57";
          ctx.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 140; i++) {
            ctx.strokeStyle = `rgba(165,243,252,${0.08 + Math.random() * 0.3})`;
            ctx.lineWidth = 1 + Math.random() * 2;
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
        track(new THREE.PlaneGeometry(30, 13)),
        track(
          new THREE.MeshStandardMaterial({
            map: riverTexture,
            transparent: true,
            opacity: 0.92,
            roughness: 0.35,
            metalness: 0.05,
          }),
        ),
      );
      river.rotation.x = -Math.PI / 2.25;
      river.position.set(1.5, -3.55, -2.5);
      world.add(river);

      /* ---------------- Coracles ---------------- */
      const coracleBodyGeo = track(new THREE.CylinderGeometry(0.85, 0.62, 0.34, 24, 1, true));
      const coracleFloorGeo = track(new THREE.CircleGeometry(0.66, 24));
      const coracleRimGeo = track(new THREE.TorusGeometry(0.85, 0.07, 10, 32));
      const coracleMat = track(
        new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.85, side: THREE.DoubleSide }),
      );
      const coracleDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x5d3b21, roughness: 0.9 }));
      const makeCoracle = (x: number, y: number, z: number, scale: number) => {
        const group = new THREE.Group();
        const body = new THREE.Mesh(coracleBodyGeo, coracleMat);
        const floor = new THREE.Mesh(coracleFloorGeo, coracleDarkMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.14;
        const rim = new THREE.Mesh(coracleRimGeo, coracleDarkMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.17;
        group.add(body, floor, rim);
        group.position.set(x, y, z);
        group.scale.setScalar(scale);
        group.userData = { baseY: y, phase: rand() * Math.PI * 2, spin: 0.12 + rand() * 0.18 };
        world.add(group);
        return group;
      };
      const coracles = [
        makeCoracle(3.4, -3.05, 0.6, 1.15),
        makeCoracle(5.6, -3.2, -2.4, 0.85),
        makeCoracle(1.2, -3.25, -3.6, 0.65),
      ];

      /* ---------------- Mist + spray particles ---------------- */
      const makeParticles = (count: number, color: number, size: number, opacity: number, spread: [number, number, number], centre: [number, number, number]) => {
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          positions[i * 3] = centre[0] + (rand() - 0.5) * spread[0];
          positions[i * 3 + 1] = centre[1] + (rand() - 0.5) * spread[1];
          positions[i * 3 + 2] = centre[2] + (rand() - 0.5) * spread[2];
        }
        const geometry = track(new THREE.BufferGeometry());
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const material = track(
          new THREE.PointsMaterial({
            color,
            size,
            transparent: true,
            opacity,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        const points = new THREE.Points(geometry, material);
        world.add(points);
        return points;
      };
      const mist = makeParticles(finePointer ? 420 : 240, 0xe0f7fa, 0.14, 0.5, [13, 5.5, 6], [2.2, -0.6, -4.5]);
      const spray = makeParticles(finePointer ? 260 : 150, 0xffffff, 0.07, 0.75, [7, 3.4, 3], [2.4, -2.2, -4.8]);
      const sparkles = makeParticles(90, 0xfbbf24, 0.06, 0.55, [15, 7, 5], [1, 0.6, -2]);

      /* ---------------- Interaction / sizing / loop ---------------- */
      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      const section = host.closest("section") ?? host;
      const onPointerMove = (event: PointerEvent) => {
        const rect = section.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        pointer.tx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        pointer.ty = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      };
      const onPointerLeave = () => {
        pointer.tx = 0;
        pointer.ty = 0;
      };
      if (finePointer && !reducedMotion) {
        section.addEventListener("pointermove", onPointerMove, { passive: true });
        section.addEventListener("pointerleave", onPointerLeave);
      }

      const resize = () => {
        const width = host.clientWidth || 1;
        const height = host.clientHeight || 1;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        // Keep the falls/coracle composition on the right on wide screens,
        // centred (behind the scrim) on narrow ones.
        world.position.x = camera.aspect > 1.15 ? 1.4 : 0.4;
        world.position.y = camera.aspect > 1.15 ? 0 : 0.7;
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
        pointer.x += (pointer.tx - pointer.x) * 0.045;
        pointer.y += (pointer.ty - pointer.y) * 0.045;

        world.rotation.y = pointer.x * 0.14 + Math.sin(t * 0.12) * 0.03;
        world.rotation.x = -pointer.y * 0.05;
        camera.position.x = pointer.x * 0.9;
        camera.position.y = 1.6 - pointer.y * 0.45 + Math.sin(t * 0.35) * 0.08;
        camera.lookAt(1.6, -0.3, -4);

        for (const sheet of fallsGroup.children) {
          const material = (sheet as import("three").Mesh).material as import("three").MeshBasicMaterial;
          if (material.map) material.map.offset.y = -(t * (sheet.userData.speed as number)) % 1;
        }
        riverTexture.offset.x = (t * 0.018) % 1;
        riverTexture.offset.y = (t * 0.03) % 1;

        for (const coracle of coracles) {
          const { baseY, phase, spin } = coracle.userData as { baseY: number; phase: number; spin: number };
          coracle.position.y = baseY + Math.sin(t * 1.15 + phase) * 0.09;
          coracle.rotation.y = t * spin + phase;
          coracle.rotation.z = Math.sin(t * 0.9 + phase) * 0.045;
          coracle.rotation.x = Math.cos(t * 0.8 + phase) * 0.035;
        }

        mist.rotation.y = t * 0.016;
        mist.position.y = Math.sin(t * 0.22) * 0.22;
        spray.position.y = ((t * 0.32) % 1.1) - 0.55;
        spray.rotation.y = -t * 0.03;
        sparkles.rotation.y = t * 0.02;

        renderer.render(scene, camera);
      };

      const loop = () => {
        if (!running) return;
        renderFrame();
        raf = requestAnimationFrame(loop);
      };
      const setRunning = (next: boolean) => {
        if (reducedMotion) return;
        if (next && !running) {
          running = true;
          clock.getDelta();
          raf = requestAnimationFrame(loop);
        } else if (!next && running) {
          running = false;
          cancelAnimationFrame(raf);
        }
      };

      if (reducedMotion) {
        renderFrame();
      } else {
        setRunning(true);
      }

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
        section.removeEventListener("pointermove", onPointerMove);
        section.removeEventListener("pointerleave", onPointerLeave);
        scene.traverse((object) => {
          const mesh = object as import("three").Mesh;
          if (mesh.geometry && !disposables.includes(mesh.geometry)) mesh.geometry.dispose();
        });
        for (const item of disposables) item.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    };

    void start();
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
