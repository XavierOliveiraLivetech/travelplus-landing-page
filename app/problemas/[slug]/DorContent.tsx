import Link from "next/link";
import { FaArrowRight, FaCheck } from "react-icons/fa6";
import { DorPainVisual, type DorPainVisualId } from "@/components/DorPainVisuals";
import featureStyles from "@/components/FeaturesDial.module.css";
import { FeatureVisual } from "@/components/FeatureVisuals";
import { Glows } from "@/components/Glows";
import { HeroPhoto } from "@/components/HeroPhoto";
import { PlatformFlow, SearchWidget } from "@/components/PlatformFlow";
import { PropostaFlow } from "@/components/flow/PropostaFlow";
import { ReturnSectionTracker } from "@/components/ReturnSectionTracker";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SiteClosing } from "@/components/SiteClosing";
import { SiteHeader } from "@/components/SiteHeader";
import { ToolsMerge } from "@/components/ToolsMerge";
import { cx } from "@/lib/cx";
import {
  DORES,
  type Dor,
  type DorSolutionVisual,
  dorHref,
  FEATURES,
} from "@/lib/site-data";
import site from "../../site.module.css";
import styles from "./dor.module.css";

/**
 * One page per dor (pain point). Built only from the landing page's own
 * parts: the hero photo, the bento card look, the homepage's animated demos,
 * the scroll reveals, the colour glows, the closing CTA band and the footer.
 *
 * 1. Hero — compact: the landing's photo with the dor's title only
 * 2. #problema — the pain in the agency's words, beside a small animated
 *    scene of it (components/DorPainVisuals)
 * 3. #solucao — what TravelPlus does about it, beside the homepage demo that
 *    shows the fix (a bento card, ToolsMerge or PlatformFlow); the two
 *    splits mirror each other on desktop
 * 4. #outros-problemas — the other dores, as linked cards
 */
const BARE_SCENES: ReadonlySet<DorPainVisualId> = new Set(["tabs", "copy", "closed"]);

export function DorContent({ dor }: { dor: Dor }) {
  const others = DORES.filter((d) => d.slug !== dor.slug);

  return (
    <div className={site.page}>
      <a href="#conteudo-principal" className={site.skipLink}>
        Saltar para o conteúdo
      </a>
      <ScrollReveal />
      <ReturnSectionTracker />
      <SiteHeader />

      <main id="conteudo-principal">
        {/* Compact hero: the landing's photo and tint, the dor's title only */}
        <section className={styles.heroBlock} aria-labelledby="hero-title">
          <div className={site.hero}>
            <div className={site.heroMedia} aria-hidden="true">
              <HeroPhoto className={site.heroPhoto} />
              <div className={site.heroTint} />
            </div>

            <div className={cx(site.heroInner, styles.heroInner)}>
              <h1 id="hero-title" className={cx(site.heroTitle, styles.heroTitle)}>
                {dor.title}
              </h1>
            </div>
          </div>
        </section>

        <section id="problema" className={styles.section} aria-labelledby="problema-title">
          <Glows layout="problem" />
          <div className={cx(site.sectionInner, styles.split)}>
            <div className={styles.splitCopy} data-reveal data-reveal-group="problema">
              <h2 id="problema-title" className={site.sectionTitle}>
                {dor.pain.title}
              </h2>
              <p className={site.sectionLead}>{dor.pain.body}</p>
            </div>

            {/* Scenes that are a window of their own (the browser tabs) sit
                straight on the page; the rest keep the bento card around them.
                Copy and scene share a reveal group: on a tall screen the scene
                must not fade in (and start playing) before its text. */}
            <div
              className={
                BARE_SCENES.has(dor.pain.visual)
                  ? styles.sceneBare
                  : cx(featureStyles.card, styles.visualCard)
              }
              data-reveal data-reveal-group="problema"
            >
              <DorPainVisual id={dor.pain.visual} />
            </div>
          </div>
        </section>

        <section id="solucao" className={styles.section} aria-labelledby="solucao-title">
          <Glows layout="features" />
          <div className={cx(site.sectionInner, styles.split, styles.splitMirror)}>
            <div className={styles.splitCopy} data-reveal data-reveal-group="solucao">
              <h2 id="solucao-title" className={site.sectionTitle}>
                {dor.solution.title}
              </h2>
              <p className={site.sectionLead}>{dor.solution.lead}</p>

              <ul className={styles.points}>
                {dor.solution.points.map((point) => (
                  <li key={point.title} className={styles.point}>
                    <span className={styles.pointIcon} aria-hidden>
                      <FaCheck />
                    </span>
                    <span>
                      <strong className={styles.pointTitle}>{point.title}</strong>
                      {point.body && <span className={styles.pointBody}>{point.body}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <SolutionVisual visual={dor.solution.visual} />
          </div>
        </section>

        <section
          id="outros-problemas"
          className={styles.section}
          aria-labelledby="outros-title"
        >
          <Glows layout="steps" />
          <div className={site.sectionInner}>
            <header className={styles.head} data-reveal>
              <h2 id="outros-title" className={site.sectionTitle}>
                Outros problemas que resolvemos
              </h2>
              <p className={site.sectionLead}>
                Uma tecnologia capaz de resolver os problemas da tua agência.
              </p>
            </header>

            <ul className={styles.others}>
              {others.map((other) => (
                <li key={other.slug} data-reveal data-reveal-group="outros">
                  <Link href={dorHref(other.slug)} className={styles.other}>
                    <span className={styles.otherTitle}>{other.title}</span>
                    <span className={styles.otherArrow} aria-hidden>
                      <FaArrowRight />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <SiteClosing onHome={false} />
      </main>
    </div>
  );
}

/** The homepage demo that shows TravelPlus solving this dor */
function SolutionVisual({ visual }: { visual: DorSolutionVisual }) {
  if (visual.kind === "tools-merge") {
    return (
      <div className={styles.demo} data-reveal data-reveal-group="solucao">
        <ToolsMerge />
      </div>
    );
  }

  if (visual.kind === "search-widget") {
    return (
      <div className={styles.demo} data-reveal data-reveal-group="solucao">
        <SearchWidget />
      </div>
    );
  }

  if (visual.kind === "proposta") {
    return (
      <div className={styles.demo} data-reveal data-reveal-group="solucao">
        <PropostaFlow priceNote />
      </div>
    );
  }

  if (visual.kind === "platform") {
    return (
      <div className={styles.demo} data-reveal data-reveal-group="solucao">
        <PlatformFlow toggleInBar />
      </div>
    );
  }

  // One of the bento's cards, exactly as on the homepage (title, copy, demo)
  const feature = FEATURES.find((f) => f.id === visual.id);
  return (
    <div
      className={cx(featureStyles.card, styles.visualCard, styles.featureCard)}
      data-feature-card
      data-reveal data-reveal-group="solucao"
    >
      {feature && (
        <div className={featureStyles.copy}>
          <h3 className={featureStyles.title}>{feature.title}</h3>
          <p className={featureStyles.body}>{feature.body}</p>
        </div>
      )}
      <FeatureVisual id={visual.id} index={0} />
    </div>
  );
}
