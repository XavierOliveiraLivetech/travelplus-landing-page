import { FeaturesDial } from "@/components/FeaturesDial";
import { Glows } from "@/components/Glows";
import { HeroPhoto } from "@/components/HeroPhoto";
import { PlatformFlow } from "@/components/PlatformFlow";
import { PricingSection } from "@/components/PricingSection";
import { ReturnSectionTracker } from "@/components/ReturnSectionTracker";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SiteClosing } from "@/components/SiteClosing";
import { SiteHeader } from "@/components/SiteHeader";
import { StepsJourney } from "@/components/StepsJourney";
import { ToolsMerge } from "@/components/ToolsMerge";
import Link from "next/link";
import { HERO, PROBLEM } from "@/lib/site-data";
import styles from "./site.module.css";

export function SiteContent() {
  return (
    <div className={styles.page}>
      <a href="#conteudo-principal" className={styles.skipLink}>
        Saltar para o conteúdo
      </a>
      <ScrollReveal />
      <ReturnSectionTracker />
      <SiteHeader />

      <main id="conteudo-principal">
        <section id="inicio" className={styles.heroBlock} aria-labelledby="hero-title">
          <div className={styles.hero}>
            <div className={styles.heroMedia} aria-hidden="true">
              <HeroPhoto className={styles.heroPhoto} />
              <div className={styles.heroTint} />
            </div>

            <div className={styles.heroInner}>
              <div className={styles.heroCopy}>
                <h1 id="hero-title" className={styles.heroTitle}>
                  {HERO.title}
                </h1>
                <p className={styles.heroLead}>{HERO.lead}</p>
                <div className={styles.heroActions}>
                  <Link href="/aderir" className={styles.primaryButton}>
                    Aderir
                  </Link>
                  <a href="#planos" className={styles.secondaryButton}>
                    Ver planos
                  </a>
                </div>
              </div>

              <div className={styles.heroVisual}>
                <PlatformFlow />
              </div>
            </div>
          </div>
        </section>

        <section id="produto" className={styles.problem} aria-labelledby="problem-title">
          <Glows layout="problem" />
          <div className={styles.sectionInner}>
            <div className={styles.problemCopy} data-reveal>
              <h2 id="problem-title" className={styles.sectionTitle}>
                {PROBLEM.title}
              </h2>
              <p className={styles.sectionLead}>{PROBLEM.lead}</p>
            </div>
            <ToolsMerge />
          </div>
        </section>

        <FeaturesDial />
        <StepsJourney />
        <PricingSection />

        <SiteClosing />
      </main>
    </div>
  );
}
