"use client";

import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";

/**
 * Reusable pointer-tracked 3D tilt wrapper.
 *
 * Wrap any card (Link, article, div…) — semantics, hrefs and focus behaviour
 * of the child are untouched. The wrapper adds rotateX/rotateY, a moving
 * glare highlight and preserve-3d so children can use the `.tilt-layer-*`
 * utilities from globals.css for translateZ depth.
 *
 * Tilt only activates for fine pointers (mouse/trackpad) and is disabled
 * for touch and prefers-reduced-motion. Keyboard users get a gentle
 * focus-within lift via CSS instead.
 */
export function TiltCard({
  children,
  className = "",
  max = 12,
}: {
  children: ReactNode;
  className?: string;
  /** Maximum tilt in degrees. */
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  const reset = () => {
    cancelAnimationFrame(frame.current);
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--glare-x", "50%");
    el.style.setProperty("--glare-y", "50%");
    el.style.setProperty("--glare-opacity", "0");
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--tilt-x", `${((0.5 - py) * max * 2).toFixed(2)}deg`);
      el.style.setProperty("--tilt-y", `${((px - 0.5) * max * 2).toFixed(2)}deg`);
      el.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
      el.style.setProperty("--glare-opacity", "1");
    });
  };

  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      className={`tilt-card ${className}`}
      style={
        {
          "--tilt-x": "0deg",
          "--tilt-y": "0deg",
          "--glare-x": "50%",
          "--glare-y": "50%",
          "--glare-opacity": "0",
        } as CSSProperties
      }
    >
      {children}
      <span className="tilt-glare" aria-hidden="true" />
    </div>
  );
}
