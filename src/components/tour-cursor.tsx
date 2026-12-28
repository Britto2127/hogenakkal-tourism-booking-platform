"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";

export function TourCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!finePointer.matches || reducedMotion.matches) return;

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    const setDotX = gsap.quickSetter(dot, "x", "px");
    const setDotY = gsap.quickSetter(dot, "y", "px");
    document.body.classList.add("custom-cursor-enabled");

    const moveCursor = (event: PointerEvent) => {
      setIsVisible(true);
      setDotX(event.clientX);
      setDotY(event.clientY);
      gsap.to(ring, {
        x: event.clientX,
        y: event.clientY,
        duration: 0.35,
        ease: "power2.out",
        overwrite: "auto",
      });
    };
    const trackHover = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      setIsHovered(Boolean(target?.closest("a, button, input, textarea, select, [data-cursor=\"pointer\"]")));
    };
    const hideCursor = () => setIsVisible(false);

    window.addEventListener("pointermove", moveCursor);
    window.addEventListener("pointerover", trackHover);
    document.addEventListener("mouseleave", hideCursor);
    window.addEventListener("blur", hideCursor);

    return () => {
      window.removeEventListener("pointermove", moveCursor);
      window.removeEventListener("pointerover", trackHover);
      document.removeEventListener("mouseleave", hideCursor);
      window.removeEventListener("blur", hideCursor);
      document.body.classList.remove("custom-cursor-enabled");
      gsap.killTweensOf(ring);
    };
  }, []);

  return <>
    <div
      ref={dotRef}
      aria-hidden="true"
      style={{ backgroundColor: "var(--cursor-color, #f8fafc)" }}
      className={`pointer-events-none fixed left-0 top-0 z-[9999] h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-difference transition-opacity duration-150 ${isVisible ? "opacity-100" : "opacity-0"}`}
    />
    <div
      ref={ringRef}
      aria-hidden="true"
      style={{
        borderColor: "var(--cursor-color, #f8fafc)",
        backgroundColor: isHovered ? "color-mix(in srgb, var(--cursor-color, #f8fafc) 20%, transparent)" : "transparent",
      }}
      className={`pointer-events-none fixed left-0 top-0 z-[9998] h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border transition-[background-color,border-color,opacity,scale] duration-200 ${isVisible ? "opacity-100" : "opacity-0"} ${isHovered ? "scale-150 mix-blend-difference" : "scale-100"}`}
    />
  </>;
}