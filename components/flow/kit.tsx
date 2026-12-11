import type { CssVars } from "@/lib/cssVars";
import { cx } from "@/lib/cx";
import styles from "./FlowDemo.module.css";

/**
 * Building blocks for the platform demos (same as the Coming Soon page's
 * flow kit; only what PropostaFlow uses). They animate through
 * FlowDemo.module.css, keyed off the shell's `.running .sceneActive` classes.
 */

export { styles as flowStyles };

/** Pointer that glides onto its parent element and "clicks" it. */
export function Cursor({
  at,
  from = "2.5rem, 2rem",
  chain = false,
}: {
  at: number;
  from?: string;
  /** Clicks its parent, then moves down by `--hop` and clicks again. */
  chain?: boolean;
}) {
  return (
    <span
      className={cx(styles.cursor, chain && styles.cursorChain)}
      style={{ "--at": `${at}ms`, "--from": from } as CssVars}
    />
  );
}
