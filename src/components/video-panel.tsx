"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Cinematic 3D experience video that only plays while on screen.
 * Poster is shown first, for reduced-motion, and if the video fails.
 * Decorative: the surrounding heading/copy carries the meaning.
 */
export function ExperienceVideo({
  src,
  poster,
  className = "",
  eager = false,
}: {
  src: string;
  poster: string;
  className?: string;
  eager?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.pause();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            void video.play().catch(() => undefined);
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className={`experience-video h-full w-full object-cover ${className}`}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload={eager ? "metadata" : "none"}
      aria-hidden="true"
      tabIndex={-1}
    />
  );
}

/** Full-width video header band for inner pages, with title over scrim. */
export function PageVideoHero({
  src,
  poster,
  eyebrow,
  title,
  subtitle,
  action,
  tall = false,
}: {
  src: string;
  poster: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  tall?: boolean;
}) {
  return (
    <section
      className={`page-video-hero relative isolate overflow-hidden bg-[#173c3b] text-white ${
        tall ? "min-h-[420px]" : "min-h-[320px]"
      }`}
    >
      <div className="absolute inset-0 z-0" aria-hidden="true">
        <ExperienceVideo src={src} poster={poster} eager />
      </div>
      <div className="page-video-scrim pointer-events-none absolute inset-0 z-[1]" aria-hidden="true" />
      <div className="relative z-[2] mx-auto flex min-h-[inherit] w-full max-w-7xl flex-col justify-end px-4 py-12 sm:px-6">
        <div className="hero-copy-3d max-w-3xl">
          {eyebrow ? (
            <span className="inline-flex border-l-2 border-amber-300 pl-3 text-xs font-semibold uppercase">
              {eyebrow}
            </span>
          ) : null}
          <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">{title}</h1>
          {subtitle ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">{subtitle}</p> : null}
          {action ? <div className="mt-6 flex flex-wrap gap-3">{action}</div> : null}
        </div>
      </div>
    </section>
  );
}

/** Alternating home experience panel: big video + copy + booking CTA. */
export function ExperiencePanel({
  id,
  src,
  poster,
  icon,
  title,
  body,
  ctaLabel,
  ctaHref,
  flip = false,
}: {
  id: string;
  src: string;
  poster: string;
  icon: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  flip?: boolean;
}) {
  return (
    <article
      id={id}
      className="experience-panel section-depth grid scroll-mt-24 overflow-hidden rounded-[2rem] border border-slate-200 bg-white lg:grid-cols-2"
    >
      <div className={`relative min-h-[260px] overflow-hidden sm:min-h-[340px] ${flip ? "lg:order-2" : ""}`}>
        <ExperienceVideo src={src} poster={poster} className="absolute inset-0" />
        <span
          className="absolute left-4 top-4 z-[2] inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 text-2xl shadow-lg backdrop-blur"
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <div className={`flex flex-col justify-center p-7 sm:p-10 ${flip ? "lg:order-1" : ""}`}>
        <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">{body}</p>
        <div className="mt-6">
          <Link
            href={ctaHref}
            className="btn-3d rounded-full bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
          >
            {ctaLabel} →
          </Link>
        </div>
      </div>
    </article>
  );
}
