import Image from "next/image";
import Link from "next/link";
import styles from "@/app/site.module.css";
import { assetPath } from "@/lib/assetPath";
import { CTA } from "@/lib/site-data";
import { Glows } from "./Glows";
import { GrowBand } from "./GrowBand";
import { PlatformFlow } from "./PlatformFlow";

const FOOTER_LINKS = [
  { id: "produto", label: "Produto" },
  { id: "como-funciona", label: "Como funciona" },
  { id: "planos", label: "Planos" },
] as const;

/**
 * Closing CTA band + footer, shared by the landing page and the /problemas
 * pages so both end exactly the same way. Off the landing page the footer's
 * section links point back to the landing ("/#produto").
 */
export function SiteClosing({ onHome = true }: { onHome?: boolean }) {
  return (
    <section id="contacto" className={styles.ctaBlock}>
      <GrowBand className={styles.cta}>
        <div className={styles.ctaInner}>
          <div className={styles.ctaCopy} data-reveal data-reveal-group="cta">
            <h2 className={styles.ctaTitle}>{CTA.title}</h2>
            <p className={styles.ctaLead}>{CTA.lead}</p>
            <div className={styles.ctaActions}>
              <Link href="/aderir" className={styles.primaryButton}>
                Aderir
              </Link>
            </div>
          </div>
          <div className={styles.ctaVisual} data-reveal data-reveal-group="cta">
            <PlatformFlow />
          </div>
        </div>
      </GrowBand>

      <footer className={styles.footer}>
        <Glows layout="footer" />
        <div className={styles.footerInner}>
          <div className={styles.footerTop}>
            <div className={styles.footerBrand}>
              <Image
                src={assetPath("/brand/logo-mark.png")}
                alt="TravelPlus"
                width={120}
                height={48}
                className={styles.footerLogo}
              />
            </div>

            <nav className={styles.footerNav} aria-label="Rodapé">
              <ul className={styles.footerList}>
                {FOOTER_LINKS.map((link) => (
                  <li key={link.id}>
                    {onHome ? (
                      <a href={`#${link.id}`}>{link.label}</a>
                    ) : (
                      <Link href={`/#${link.id}`}>{link.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>

            <div className={styles.footerCta}>
              <Link
                href="/aderir"
                className={`${styles.primaryButton} ${styles.footerCtaButton}`}
              >
                Aderir
              </Link>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <p>© {new Date().getFullYear()} TravelPlus. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>
    </section>
  );
}
