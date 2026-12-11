"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ComponentProps, type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { FaArrowRight, FaChevronDown } from "react-icons/fa6";
import styles from "@/app/site.module.css";
import { assetPath } from "@/lib/assetPath";
import type { CssVars } from "@/lib/cssVars";
import { cx } from "@/lib/cx";
import { DORES, dorHref } from "@/lib/site-data";

const NAV_LINKS = [
  { href: "#produto", label: "Produto", hint: "Conhece a nossa plataforma" },
  { href: "#como-funciona", label: "Como funciona", hint: "Três passos até começar a vender" },
  { href: "#planos", label: "Planos", hint: "Os nossos planos" },
] as const;

/** The "Problemas" dropdown sits after this many plain links (0 = first) */
const DORES_AFTER = 0;
const DORES_LABEL = "Problemas";
const DORES_HINT = "Os problemas que resolvemos";

type SectionLinkProps = Omit<ComponentProps<"a">, "href"> & {
  /** "#produto" — a section of the landing page */
  href: string;
  onHome: boolean;
};

/**
 * Link to a landing section: a plain in-page "#id" jump on the landing
 * (components/InPageLinks), a route change to "/#id" from any other page.
 */
function SectionLink({ href, onHome, ...rest }: SectionLinkProps) {
  if (onHome) return <a href={href} {...rest} />;
  return <Link href={`/${href}`} {...rest} />;
}

/** Section currently under the header — used to mark the active menu row */
function findActiveHref(): string | null {
  const probe = window.innerHeight * 0.35;
  let active: string | null = null;
  for (const link of NAV_LINKS) {
    const el = document.querySelector<HTMLElement>(link.href);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top <= probe && rect.bottom > probe) active = link.href;
  }
  return active;
}

const HEADER_SOLID_OFFSET_PX = 72;

/** Status/browser bar colours: the hero's tinted top edge, or the solid header */
const THEME_ON_HERO = "#31205e";
const THEME_SOLID = "#ffffff";

export function SiteHeader() {
  const menuId = useId();
  // usePathname has no basePath; the static export adds a trailing slash
  const pathname = (usePathname() || "/").replace(/(.)\/$/, "$1");
  const onHome = pathname === "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string | null>(null);
  const doresId = useId();
  const mobileDoresId = useId();
  const [doresOpen, setDoresOpen] = useState(false);
  const [mobileDoresOpen, setMobileDoresOpen] = useState(false);
  const doresRef = useRef<HTMLDivElement>(null);
  const doresToggleRef = useRef<HTMLButtonElement>(null);
  /** Transparent over dark hero media until the hero title reaches the nav */
  const [overHero, setOverHero] = useState(true);
  const router = useRouter();

  // A menu is open: fetch every page it leads to now, so the tap that follows
  // swaps pages at once. (<Link> only prefetches links on screen, and the
  // "Problemas" rows stay hidden until their group is expanded.)
  useEffect(() => {
    if (!menuOpen && !doresOpen) return;
    for (const href of ["/", "/aderir", ...DORES.map((dor) => dorHref(dor.slug))]) {
      if (href !== pathname) router.prefetch(href);
    }
  }, [menuOpen, doresOpen, pathname, router]);

  useEffect(() => {
    const title = document.getElementById("hero-title");
    if (!title) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no hero on the page: header is solid from the start
      setOverHero(false);
      return;
    }

    const syncFromTitle = () => {
      const top = title.getBoundingClientRect().top;
      // Transparent only while the title is still fully below the nav
      setOverHero(top > HEADER_SOLID_OFFSET_PX);
    };

    const observer = new IntersectionObserver(syncFromTitle, {
      rootMargin: `-${HEADER_SOLID_OFFSET_PX}px 0px 0px 0px`,
      threshold: [0, 0.01, 0.1, 0.25, 0.5, 1],
    });

    syncFromTitle();
    observer.observe(title);
    window.addEventListener("scroll", syncFromTitle, { passive: true });
    window.addEventListener("resize", syncFromTitle);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", syncFromTitle);
      window.removeEventListener("resize", syncFromTitle);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- active row is read from the page layout when the menu opens
    setActiveHref(findActiveHref());

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  // Desktop dropdown: close on outside press or Escape
  useEffect(() => {
    if (!doresOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!doresRef.current?.contains(event.target as Node)) setDoresOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDoresOpen(false);
      doresToggleRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [doresOpen]);

  // While the menu is open the header melts into the dark scrim
  const solid = !overHero && !menuOpen;

  // Tint the phone's status bar so the strip above the header continues the
  // hero (or the white header) instead of showing a plain band.
  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = solid ? THEME_SOLID : THEME_ON_HERO;
    // Leaving the page: back to the default other pages expect
    return () => {
      if (meta) meta.content = THEME_SOLID;
    };
  }, [solid]);

  function closeMenu() {
    setMenuOpen(false);
    setMobileDoresOpen(false);
  }

  /**
   * A menu link was tapped. When it slides to another page
   * (HistorySlideTransition has prevented the click), the menu stays open: the
   * slide snapshots the screen with the menu on it, and closing it in the same
   * tap would flip the header and the status bar colour behind that snapshot.
   * The new page brings its own, closed header.
   */
  function closeMenuOnLink(event: MouseEvent<HTMLAnchorElement>) {
    if (!event.defaultPrevented) closeMenu();
  }

  // Same header kept across a page change (e.g. one dor page to another)
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
    setMobileDoresOpen(false);
    setDoresOpen(false);
  }

  return (
    <>
      <header
        data-site-header
        className={cx(styles.header, solid ? styles.headerSolid : styles.headerOnHero)}
      >
        <div className={styles.headerInner}>
          <Link href="/" className={styles.logoLink} aria-label="TravelPlus">
            <Image
              src={assetPath(solid ? "/brand/logo-mark.png" : "/brand/logo-on-dark.png")}
              alt="TravelPlus"
              width={140}
              height={56}
              className={styles.logoImg}
              priority
            />
          </Link>

          <nav className={styles.nav} aria-label="Principal">
            {NAV_LINKS.slice(0, DORES_AFTER).map((link) => (
              <SectionLink
                key={link.href}
                href={link.href}
                onHome={onHome}
                className={styles.navLink}
              >
                {link.label}
              </SectionLink>
            ))}

            <div
              ref={doresRef}
              className={cx(styles.navDrop, doresOpen && styles.navDropOpen)}
            >
              <button
                ref={doresToggleRef}
                type="button"
                className={cx(styles.navLink, styles.navDropToggle)}
                aria-expanded={doresOpen}
                aria-controls={doresId}
                onClick={() => setDoresOpen((open) => !open)}
              >
                {DORES_LABEL}
                <FaChevronDown className={styles.navDropChevron} aria-hidden />
              </button>

              <div id={doresId} className={styles.navDropPanel} inert={!doresOpen}>
                <ul className={styles.mnavList}>
                  {DORES.map((dor, index) => {
                    const href = dorHref(dor.slug);
                    const current = pathname === href;
                    return (
                    <li
                      key={dor.slug}
                      className={styles.navDropItem}
                      style={{ "--mnav-i": String(index) } as CssVars}
                    >
                      <Link
                        href={href}
                        className={cx(styles.mnavLink, current && styles.mnavLinkActive)}
                        aria-current={current ? "page" : undefined}
                        onClick={() => setDoresOpen(false)}
                      >
                        <span className={styles.mnavText}>
                          <span className={styles.mnavLabel}>{dor.title}</span>
                        </span>
                        <span className={styles.mnavArrow} aria-hidden>
                          <FaArrowRight />
                        </span>
                      </Link>
                    </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            {NAV_LINKS.slice(DORES_AFTER).map((link) => (
              <SectionLink
                key={link.href}
                href={link.href}
                onHome={onHome}
                className={styles.navLink}
              >
                {link.label}
              </SectionLink>
            ))}
          </nav>

          <Link href="/aderir" className={styles.headerCta}>
            Aderir
          </Link>

          <button
            type="button"
            className={cx(styles.fabToggle, menuOpen && styles.fabToggleOpen)}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
          >
            <span className={styles.fabGlyph} aria-hidden>
              <span className={styles.fabLid} />
              <span className={styles.fabBase} />
            </span>
          </button>
        </div>
      </header>

      <div
        className={cx(styles.fabRoot, menuOpen && styles.fabRootOpen)}
      >
        <button
          type="button"
          className={styles.fabBackdrop}
          tabIndex={menuOpen ? 0 : -1}
          aria-label="Fechar menu"
          aria-hidden={!menuOpen}
          onClick={closeMenu}
        />

        <nav
          id={menuId}
          className={styles.mnavSheet}
          aria-label="Principal móvel"
          aria-hidden={!menuOpen}
        >
          <ul className={styles.mnavList}>
            {NAV_LINKS.map((link, linkIndex) => {
              const isActive = activeHref === link.href;
              // The dropdown row takes slot DORES_AFTER in the stagger
              const index = linkIndex >= DORES_AFTER ? linkIndex + 1 : linkIndex;
              const linkItem = (
                <li
                  key={link.href}
                  className={styles.mnavItem}
                  style={{ "--mnav-i": String(index) } as CssVars}
                >
                  <SectionLink
                    href={link.href}
                    onHome={onHome}
                    className={cx(styles.mnavLink, isActive && styles.mnavLinkActive)}
                    aria-current={isActive ? "location" : undefined}
                    tabIndex={menuOpen ? 0 : -1}
                    onClick={closeMenuOnLink}
                  >
                    <span className={styles.mnavText}>
                      <span className={styles.mnavLabel}>{link.label}</span>
                      <span className={styles.mnavHint}>{link.hint}</span>
                    </span>
                    <span className={styles.mnavArrow} aria-hidden>
                      <FaArrowRight />
                    </span>
                  </SectionLink>
                </li>
              );
              if (linkIndex !== DORES_AFTER) return linkItem;
              return [
                <li
                  key="dores"
                  className={cx(styles.mnavItem, styles.mnavGroup, mobileDoresOpen && styles.mnavGroupOpen)}
                  style={{ "--mnav-i": String(DORES_AFTER) } as CssVars}
                >
                  <button
                    type="button"
                    className={cx(styles.mnavLink, styles.mnavGroupToggle)}
                    aria-expanded={mobileDoresOpen}
                    aria-controls={mobileDoresId}
                    tabIndex={menuOpen ? 0 : -1}
                    onClick={() => setMobileDoresOpen((open) => !open)}
                  >
                    <span className={styles.mnavText}>
                      <span className={styles.mnavLabel}>{DORES_LABEL}</span>
                      <span className={styles.mnavHint}>{DORES_HINT}</span>
                    </span>
                    <span className={cx(styles.mnavArrow, styles.mnavGroupChevron)} aria-hidden>
                      <FaChevronDown />
                    </span>
                  </button>

                  <div className={styles.mnavGroupBody} inert={!menuOpen || !mobileDoresOpen}>
                    <ul id={mobileDoresId} className={styles.mnavSubList}>
                      {DORES.map((dor) => {
                        const href = dorHref(dor.slug);
                        const current = pathname === href;
                        return (
                          <li key={dor.slug}>
                            <Link
                              href={href}
                              className={cx(styles.mnavSubLink, current && styles.mnavSubLinkActive)}
                              aria-current={current ? "page" : undefined}
                              onClick={closeMenuOnLink}
                            >
                              <span className={styles.mnavLabel}>{dor.title}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </li>,
                linkItem,
              ];
            })}
          </ul>

          <div
            className={[styles.mnavItem, styles.mnavCta].join(" ")}
            style={{ "--mnav-i": String(NAV_LINKS.length + 1) } as CssVars}
          >
            <Link
              href="/aderir"
              className={styles.mnavCtaButton}
              tabIndex={menuOpen ? 0 : -1}
              onClick={closeMenuOnLink}
            >
              Aderir
              <FaArrowRight aria-hidden />
            </Link>
          </div>
        </nav>
      </div>
    </>
  );
}
