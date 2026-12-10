import styles from "./Glows.module.css";

/*
 * Soft drifting colour glows behind a section, taken from the Coming Soon v2
 * page (v2/app/page.module.css .blobs / .glowWarm / .glowOrange /
 * .glowLavender). Each layout places the glows for one section; they bleed
 * across the section seams on purpose and sit under all section content
 * (z-index -1 inside the page's isolated stacking context, see .page).
 * Not used in the hero, which keeps its photo ground.
 */
export type GlowsLayout = "problem" | "features" | "steps" | "pricing" | "footer" | "aderir";

const LAYOUTS: Record<GlowsLayout, Array<[tone: string, spot: string]>> = {
  // Warm glow fills the empty right of the heading, lavender low on the left
  problem: [
    [styles.warm, styles.problemA],
    [styles.lavender, styles.problemB],
  ],
  // The key visual's layout: warm top-left, orange right edge, lavender low right
  features: [
    [styles.warm, styles.featuresA],
    [styles.orange, styles.featuresB],
    [styles.lavender, styles.featuresC],
  ],
  steps: [
    [styles.lavender, styles.stepsA],
    [styles.warm, styles.stepsB],
  ],
  pricing: [
    [styles.warm, styles.pricingA],
    [styles.orange, styles.pricingB],
    [styles.lavender, styles.pricingC],
  ],
  // Short band: warm glow rising from the bottom-left, lavender on the right
  footer: [
    [styles.warm, styles.footerA],
    [styles.orange, styles.footerB],
    [styles.lavender, styles.footerC],
  ],
  // /aderir page: the key visual's layout around the wizard card
  aderir: [
    [styles.warm, styles.aderirA],
    [styles.orange, styles.aderirB],
    [styles.lavender, styles.aderirC],
  ],
};

export function Glows({ layout }: { layout: GlowsLayout }) {
  return (
    <div className={styles.glows} aria-hidden="true">
      {LAYOUTS[layout].map(([tone, spot]) => (
        <span key={spot} className={`${tone} ${spot}`} />
      ))}
    </div>
  );
}
