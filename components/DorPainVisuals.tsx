"use client";

import { assetPath } from "@/lib/assetPath";
import type { CssVars } from "@/lib/cssVars";
import { type ReactNode, useRef } from "react";
import {
  LuCalendarDays,
  LuClock,
  LuFileText,
  LuMail,
  LuMapPin,
  LuMoon,
  LuUsers,
} from "react-icons/lu";
import styles from "./DorPainVisuals.module.css";
import { useStepTurn } from "./StepVisuals";

/*
 * The pain side of each /problemas page: a small mock-UI scene of the
 * agency's day before TravelPlus. Same kit (--ui-* tokens, operator logos,
 * cursor) and the same motion rules as the homepage bento (FeatureVisuals):
 * a one-shot demo of DEMO_MS that plays when the card is on screen
 * (useStepTurn → [data-running]) and replays when it comes back. Before its
 * turn it holds the first frame; under reduced motion the finished frame
 * shows, still. Purely decorative: the page copy carries the meaning.
 */

export type DorPainVisualId = "tabs" | "copy" | "closed" | "time";

const op = (id: string) => assetPath(`/operators/${id}.png`);

/* ——— 1 · Pesquisa repetida: one operator site after another, the same
 * search typed again in each window as it piles up on the last ——— */

const SITE_OPS = [
  "soltour",
  "travelplan",
  "newblue",
  "solferias",
  "viajartours",
  "soltropico",
  "tui",
] as const;

function TabsVisual() {
  return (
    <div className={styles.stack}>
      {SITE_OPS.map((id, i) => (
        <div
          key={id}
          className={`${styles.frame} ${styles.opWindow}`}
          style={{ "--i": i } as CssVars}
        >
          <div className={styles.opBar}>
            <span className={styles.opDots}>
              <i />
              <i />
              <i />
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={op(id)} alt="" className={styles.opLogo} />
          </div>
          <div className={styles.opBody}>
            <div className={styles.searchRow}>
              <span className={styles.field}>
                <LuMapPin />
                <span className={styles.retyped}>Ilha do Sal</span>
              </span>
              <span className={styles.field}>
                <LuCalendarDays />
                21/01 · 7 noites
              </span>
              <span className={styles.field}>
                <LuUsers />2 adultos
              </span>
            </div>
            <span className={styles.skeleton} style={{ "--w": "88%" } as CssVars} />
            <span className={styles.skeleton} style={{ "--w": "70%" } as CssVars} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ——— 2 · Orçamentos à mão: each price typed by hand into a document ——— */

const SOURCES = [
  { key: "voo", label: "Voo", from: "soltour", price: "489 €", typed: "489 €" },
  // Typed wrong on purpose: 1 120 € becomes 1 210 € in the quote
  { key: "hotel", label: "Hotel", from: "travelplan", price: "1 120 €", typed: "1 210 €", slip: true },
  { key: "seguro", label: "Seguro", from: null, price: "46 €", typed: "46 €" },
] as const;

function CopyVisual() {
  return (
    <div className={styles.copyStage}>
      <div className={`${styles.frame} ${styles.sources}`}>
        {SOURCES.map((s, i) => (
          <span key={s.key} className={styles.source} style={{ "--i": i } as CssVars}>
            {s.from ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={op(s.from)} alt="" className={styles.sourceLogo} />
            ) : (
              <span className={styles.sourceMail}>
                <LuMail />
                Email
              </span>
            )}
            <span className={styles.sourcePrice}>{s.price}</span>
          </span>
        ))}
      </div>

      <div className={`${styles.frame} ${styles.doc}`}>
        <span className={styles.docHead}>
          <LuFileText />
          Orçamento_v3.docx
        </span>
        {SOURCES.map((s, i) => (
          <span
            key={s.key}
            className={styles.docLine}
            data-slip={"slip" in s ? "" : undefined}
            style={{ "--i": i } as CssVars}
          >
            <span>{s.label}</span>
            <span className={styles.docValue}>
              <span
                className={styles.docTyped}
                style={{ "--chars": s.typed.length } as CssVars}
              >
                {s.typed}
              </span>
              <span className={styles.caret} />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ——— 3 · Fora de horas: the client tries to book, the agency is closed ——— */

function ClosedVisual() {
  return (
    <div className={`${styles.frame} ${styles.site}`}>
      <div className={styles.siteBar}>
        <span className={styles.siteName}>A tua agência</span>
        <span className={styles.nightChip}>
          <LuMoon />
          Sáb · 23:47
        </span>
      </div>
      <div className={styles.siteBody}>
        <span className={styles.siteTitle}>Férias em Punta Cana</span>
        <span className={styles.siteText}>Pede-nos um orçamento sem compromisso.</span>
        {/* Already filled in: the client is about to send the request */}
        <span className={styles.siteField}>João Silva</span>
        <span className={styles.siteField}>joaosilva@mail.pt</span>
        <span className={styles.siteBtn}>
          Enviar pedido
          <span className={styles.cursor} />
        </span>
      </div>
      <span className={styles.closedToast}>
        <LuClock />
        <span>
          <strong>Estamos fechados.</strong> Respondemos segunda-feira.
        </span>
      </span>
    </div>
  );
}

/* ——— 4 · Falta de tempo: the day goes on tasks, little is left to sell ——— */

const DAY = [
  { key: "pesquisas", label: "Pesquisas em operadores", time: "3h30", share: 0.44 },
  { key: "orcamentos", label: "Orçamentos à mão", time: "2h45", share: 0.34 },
  { key: "emails", label: "Emails e seguimento", time: "1h15", share: 0.16 },
  { key: "vender", label: "A vender", time: "30 min", share: 0.06, sell: true },
] as const;

function TimeVisual() {
  return (
    <div className={`${styles.frame} ${styles.day}`}>
      <span className={styles.dayHead}>
        <span>O teu dia</span>
        <span className={styles.dayHours}>
          <LuClock />
          9h00 – 18h00
        </span>
      </span>
      <ul className={styles.dayRows}>
        {DAY.map((d, i) => (
          <li
            key={d.key}
            className={styles.dayRow}
            data-sell={"sell" in d ? "" : undefined}
            style={{ "--i": i, "--share": d.share } as CssVars}
          >
            <span className={styles.dayLabel}>{d.label}</span>
            <span className={styles.dayTime}>{d.time}</span>
            <span className={styles.dayTrack}>
              <span className={styles.dayFill} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const VISUALS: Record<DorPainVisualId, () => ReactNode> = {
  tabs: TabsVisual,
  copy: CopyVisual,
  closed: ClosedVisual,
  time: TimeVisual,
};

/** Length of each one-shot demo — must match its CSS animations. */
const DEMO_MS: Record<DorPainVisualId, number> = {
  tabs: 5200,
  copy: 5400,
  closed: 4400,
  time: 4200,
};

export function DorPainVisual({ id }: { id: DorPainVisualId }) {
  const ref = useRef<HTMLDivElement>(null);
  const running = useStepTurn(ref, 0, DEMO_MS[id]);
  const Visual = VISUALS[id];
  return (
    <div
      ref={ref}
      className={styles.visual}
      data-visual={id}
      data-running={running ? "" : undefined}
      aria-hidden="true"
    >
      <Visual />
    </div>
  );
}
