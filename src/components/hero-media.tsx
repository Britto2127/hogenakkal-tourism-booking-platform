import { Img } from "@/components/ui";

type HeroMediaProps = {
  src: string;
  alt: string;
  poster?: string;
  className?: string;
};

function getEmbedUrl(src: string) {
  try {
    const url = new URL(src, "https://hogenakkal.local");
    const host = url.hostname.replace(/^www\./, "");
    let videoId = "";

    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] ?? "";
    } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      videoId = url.searchParams.get("v") ?? url.pathname.match(/\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ?? "";
    }

    if (/^[\w-]{11}$/.test(videoId)) {
      const embed = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
      embed.search = new URLSearchParams({ autoplay: "1", controls: "0", loop: "1", mute: "1", playlist: videoId, playsinline: "1" }).toString();
      return embed.toString();
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const vimeoId = url.pathname.match(/(?:video\/)?(\d+)/)?.[1];
      if (vimeoId) {
        const embed = new URL(`https://player.vimeo.com/video/${vimeoId}`);
        embed.search = new URLSearchParams({ background: "1", autoplay: "1", loop: "1", muted: "1" }).toString();
        return embed.toString();
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function HeroMedia({
  src,
  alt,
  poster = "/images/hogenakkal-hero-3d-poster.jpg",
  className = "",
}: HeroMediaProps) {
  const embedUrl = getEmbedUrl(src);
  if (embedUrl) {
    return (
      <div className={`hero-media-frame ${className}`} aria-hidden="true">
        <Img src={poster} alt="" className="hero-media-poster" />
        <iframe
          className="hero-media-playback hero-media-embed"
          src={embedUrl}
          title="Hogenakkal travel video"
          tabIndex={-1}
          allow="autoplay; encrypted-media; picture-in-picture"
        />
      </div>
    );
  }

  let pathname = "";
  try {
    pathname = new URL(src, "https://hogenakkal.local").pathname;
  } catch {
    pathname = src;
  }

  const videoType = pathname.match(/\.(mp4|webm|ogv|ogg|m4v)$/i)?.[1]?.toLowerCase();
  if (videoType) {
    const mimeType = videoType === "ogv" ? "video/ogg" : `video/${videoType === "m4v" ? "mp4" : videoType}`;
    const webmFallback = src.endsWith("/hogenakkal-coracle-ride.m4v")
      ? src.replace(/\.m4v$/, ".webm")
      : null;
    return (
      <div className={`hero-media-frame ${className}`} aria-hidden="true">
        <Img src={poster} alt="" className="hero-media-poster" />
        <video className="hero-media-playback object-cover" autoPlay muted loop playsInline preload="metadata" poster={poster}>
          <source src={src} type={mimeType} />
          {webmFallback ? <source src={webmFallback} type="video/webm; codecs=vp9, opus" /> : null}
        </video>
      </div>
    );
  }

  return <Img src={src} alt={alt} className={className} />;
}