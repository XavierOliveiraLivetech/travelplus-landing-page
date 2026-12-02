const HERO_PHOTO =
  "https://images.unsplash.com/photo-1436491865332-7a61a109cc05";

/** Widths offered to the browser; 2000 is the original fixed size. */
const WIDTHS = [640, 828, 1080, 1440, 2000];

const url = (w: number) => `${HERO_PHOTO}?auto=format&fit=crop&w=${w}&q=80`;

/**
 * Hero background photo. The static export ships next/image unoptimized
 * (it ignores loaders there), so every device downloaded the 2000px photo.
 * Unsplash resizes on its side, so this srcset lets phones pick a width that
 * fits their screen. Same box as next/image `fill`.
 */
export function HeroPhoto({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url(2000)}
      srcSet={WIDTHS.map((w) => `${url(w)} ${w}w`).join(", ")}
      sizes="100vw"
      alt=""
      fetchPriority="high"
      decoding="async"
      className={className}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        color: "transparent",
      }}
    />
  );
}
