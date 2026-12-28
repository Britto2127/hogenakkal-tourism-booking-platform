"use client";

import { useEffect, useRef } from "react";

/**
 * Interactive Three.js hero scene for the homepage.
 *
 * A stylised Hogenakkal gorge — layered rocks, animated waterfall sheets,
 * a river plane, drifting mist and bobbing coracles — rendered LARGE and
 * bright on a transparent canvas above the hero photo/video AND above the
 * dark scrim, so the 3D scene is unmistakable. The photo is still the
 * poster/fallback and the headline/CTAs stay readable on top of it all.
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
      scene.fog = new THREE.Fog(0x1d5c55, 19, 44);

      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
      camera.position.set(0, 1.4, 11.5);

      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, finePointer ? 1.75 : 1.5));
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      host.appendChild(renderer.domElement);

      const world = new THREE.Group();
      scene.add(world);

      scene.add(new THREE.AmbientLight(0xd8fff2, 1.7));
      const sun = new THREE.DirectionalLight(0xffe3b3, 3.6);
      sun.position.set(6, 9, 7);
      scene.add(sun);
      const fill = new THREE.PointLight(0x22d3ee, 42, 42);
      fill.position.set(-5, 2, 6);
      scene.add(fill);
      // Cyan rim light from behind the falls so rock edges glow against the photo.
      const rim = new THREE.DirectionalLight(0x67e8f9, 2.2);
      rim.position.set(2, 4, -10);
      scene.add(rim);

      const disposables: { dispose: () => void }[] = [];
      const track = <T extends { dispose: () => void }>(item: T): T => {
        disposables.push(item);
        return item;
      };

      /* ---------------- Rocky gorge (layered depth) ---------------- */
      const rockGeo = track(new THREE.DodecahedronGeometry(1, 0));
      const rockMats = [0x4a7a68, 0x63916f, 0x38655c, 0x86a05e].map((color) =>
        track(new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, emissive: 0x0d2b26, emissiveIntensity: 0.55 })),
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
          side * (3.1 + depth * 5.5 + rand() * 1.6),
          -3.6 + rand() * 7,
          -1.6 - depth * 7,
        );
        rock.scale.set(1.3 + rand() * 3, 1.8 + rand() * 4, 1.3 + rand() * 2.2);
        rock.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
        rocks.add(rock);
      }
      // Back wall behind the falls
      for (let i = 0; i < 14; i++) {
        const rock = new THREE.Mesh(rockGeo, rockMats[(i + 1) % rockMats.length]);
        rock.position.set(-6 + i * 0.95 + rand() * 0.4, 2.6 + rand() * 2.4, -9.5 - rand() * 2);
        rock.scale.set(2 + rand() * 2, 3 + rand() * 2.6, 1.7);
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
          for (let i = 0; i < 150; i++) {
            const x = Math.random() * 128;
            const len = 40 + Math.random() * 180;
            const grad = ctx.createLinearGradient(0, 0, 0, len);
            grad.addColorStop(0, "rgba(255,255,255,0)");
            grad.addColorStop(0.4, `rgba(240,253,255,${0.65 + Math.random() * 0.35})`);
            grad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = grad;
            ctx.save();
            ctx.translate(x, Math.random() * 256);
            ctx.fillRect(0, 0, 1.6 + Math.random() * 3.6, len);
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
        { x: 2, w: 3.6, h: 10.5, z: -6.2, opacity: 1, speed: 0.8 },
        { x: 4.3, w: 2.6, h: 9.4, z: -5.4, opacity: 0.95, speed: 1 },
        { x: 0, w: 2.1, h: 9.8, z: -7, opacity: 0.9, speed: 0.65 },
        { x: 6.1, w: 1.8, h: 8.2, z: -6.7, opacity: 0.85, speed: 0.9 },
        { x: 3.1, w: 1.5, h: 8.8, z: -4.6, opacity: 0.75, speed: 1.15 },
      ];
      for (const spec of fallSpecs) {
        const texture = makeStreakTexture();
        texture.repeat.set(2, 1.6);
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
          ctx.fillStyle = "#128277";
          ctx.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 140; i++) {
            ctx.strokeStyle = `rgba(190,250,255,${0.18 + Math.random() * 0.42})`;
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
            opacity: 0.97,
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
      const coracleRimGeo = track(new THREE.TorusGeometry(0.85, 0.1, 10, 32));
      const coracleMat = track(
        new THREE.MeshStandardMaterial({ color: 0xc07f3e, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x3a1e05, emissiveIntensity: 0.5 }),
      );
      const coracleDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: 0.85 }));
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
        // One large foreground coracle, bottom-right — impossible to miss.
        makeCoracle(4.7, -2.95, 2.4, 2),
        makeCoracle(6.6, -3.15, -1.2, 1.3),
        makeCoracle(1.9, -3.2, -2.8, 1),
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
      const mist = makeParticles(finePointer ? 560 : 320, 0xeafcff, 0.26, 0.8, [14, 6.5, 6], [2.4, -0.4, -4.2]);
      const spray = makeParticles(finePointer ? 380 : 220, 0xffffff, 0.13, 0.95, [8, 4, 3], [2.6, -2, -4.6]);
      const sparkles = makeParticles(130, 0xfbbf24, 0.1, 0.8, [16, 8, 5], [1.4, 0.8, -2]);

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

      const base = { x: 1.9, y: 0 };
      const resize = () => {
        const width = host.clientWidth || 1;
        const height = host.clientHeight || 1;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        // Big composition on the right on wide screens; still large and
        // right-of-centre on narrow ones so it clears the headline.
        const wide = camera.aspect > 1.15;
        base.x = wide ? 1.9 : 1.1;
        base.y = wide ? 0 : 0.5;
        world.scale.setScalar(wide ? 1.18 : 1.05);
        world.position.set(base.x, base.y, 0);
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

        // Strong mouse parallax plus a continuous idle sway, so the 3D
        // motion is obvious even before the visitor moves the mouse.
        world.rotation.y = pointer.x * 0.3 + Math.sin(t * 0.28) * 0.08;
        world.rotation.x = -pointer.y * 0.12 + Math.cos(t * 0.22) * 0.025;
        world.position.x = base.x + Math.sin(t * 0.18) * 0.22;
        world.position.y = base.y + Math.sin(t * 0.4) * 0.14;
        camera.position.x = pointer.x * 1.9;
        camera.position.y = 1.4 - pointer.y * 0.9 + Math.sin(t * 0.45) * 0.16;
        camera.lookAt(1.9, -0.3, -4);

        for (const sheet of fallsGroup.children) {
          const material = (sheet as import("three").Mesh).material as import("three").MeshBasicMaterial;
          if (material.map) material.map.offset.y = -(t * (sheet.userData.speed as number)) % 1;
        }
        riverTexture.offset.x = (t * 0.018) % 1;
        riverTexture.offset.y = (t * 0.03) % 1;

        for (const coracle of coracles) {
          const { baseY, phase, spin } = coracle.userData as { baseY: number; phase: number; spin: number };
          coracle.position.y = baseY + Math.sin(t * 1.15 + phase) * 0.16;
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
