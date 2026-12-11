"use client";

import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect } from "react";
import { REDUCED_MOTION_QUERY } from "@/lib/motionQueries";

/**
 * Page slides between routes, using a snapshot of the *visible screen* only.
 *
 * React's <ViewTransition> around each page named the page element, so the
 * browser snapshotted the whole page (8000+ px tall on the landing) on every
 * navigation, which took seconds on iPhone Safari. Here the transition is
 * started by hand and only the root is captured: the root snapshot is the
 * viewport, whatever the page height.
 *
 * - Link clicks to another page (capture phase): the default navigation is
 *   cancelled (Next's <Link> skips prevented clicks; its own onClick still
 *   runs) and router.push runs inside document.startViewTransition.
 * - Browser back/forward: the native `popstate` is caught before Next's router
 *   listener and replayed inside the view transition.
 * - The transition's update finishes in the layout effect of the commit that
 *   renders the new page, after the scroll position has been set.
 * - Direction: to the landing the new page comes from the left, anywhere else
 *   from the right (html[data-page-slide], styles in globals.css).
 *
 * Scroll restoration is manual: the position of every history entry is
 * remembered here and applied, without smooth scrolling, in the same commit
 * that renders the page it belongs to.
 */

const POSITIONS_KEY = "tp-scroll-positions";

let currentPath: string | null = null;
let replaying = false;
/** Scroll target for the page a popstate is switching to (null = none). */
let pendingRestore: number | null = null;
/** Last known scroll position per history entry URL. */
let positions: Record<string, number> = {};
/** Next's router, set once the component has mounted. */
let router: ReturnType<typeof useRouter> | null = null;
/** Ends the running page slide's DOM update (set while one is pending). */
let finishSwap: (() => void) | null = null;

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** Longest the old screen may stay frozen while the next page loads. */
const SWAP_TIMEOUT_MS = 2500;

/** "/travelplus/aderir/" → "/aderir" (no basePath, no trailing slash). */
function routePath(pathname: string) {
  const path = BASE_PATH && pathname.startsWith(BASE_PATH) ? pathname.slice(BASE_PATH.length) : pathname;
  return path.replace(/(.)\/$/, "$1") || "/";
}

function canSlide() {
  return (
    typeof document.startViewTransition === "function" &&
    !window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

/**
 * Run a page change inside a view transition that slides the visible screen.
 * `swap` starts the navigation; the update ends when the new page commits.
 */
function slideTo(nextPathname: string, swap: () => void) {
  if (!canSlide()) {
    swap();
    return;
  }
  const html = document.documentElement;
  const direction = routePath(nextPathname) === "/" ? "back" : "forward";
  finishSwap?.();
  html.dataset.pageSlide = direction;

  const transition = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        // Next page still loading: unfreeze the screen and drop the slide
        // (it would only move the old page); the page swaps when it arrives.
        const timer = window.setTimeout(() => {
          transition.skipTransition();
          done();
        }, SWAP_TIMEOUT_MS);
        function done() {
          window.clearTimeout(timer);
          if (finishSwap === done) finishSwap = null;
          resolve();
        }
        finishSwap = done;
        swap();
      }),
  );
  transition.finished.finally(() => {
    if (html.dataset.pageSlide === direction) delete html.dataset.pageSlide;
  });
}

function entryKey() {
  return window.location.pathname + window.location.search + window.location.hash;
}

function scrollInstantly(top: number) {
  window.scrollTo({ top, left: 0, behavior: "instant" });
}

/** Saved position for the current entry, else its #hash target, else null. */
function targetForCurrentEntry(): number | null {
  const saved = positions[entryKey()];
  if (typeof saved === "number") return saved;
  return null;
}

function scrollToHashInstantly() {
  const id = decodeURIComponent(window.location.hash.slice(1));
  const el = id ? document.getElementById(id) : null;
  if (!el) return false;
  const html = document.documentElement;
  const previous = html.style.scrollBehavior;
  html.style.scrollBehavior = "auto";
  el.scrollIntoView();
  html.style.scrollBehavior = previous;
  return true;
}

function savePosition() {
  // While a popstate is swapping pages the URL already points at the next
  // entry but the old page is still on screen — don't record that.
  if (pendingRestore !== null) return;
  positions[entryKey()] = window.scrollY;
}

/**
 * Record the entry being left before a link (page or #hash) changes the URL,
 * and slide to another page when the link leads to one.
 */
function onLinkClick(event: MouseEvent) {
  const anchor = (event.target as Element | null)?.closest?.("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return;
  savePosition();

  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    (anchor.target && anchor.target !== "_self") ||
    anchor.hasAttribute("download") ||
    !router ||
    !canSlide()
  ) {
    return;
  }

  const url = new URL(anchor.href);
  if (url.origin !== window.location.origin) return;
  if (BASE_PATH && !url.pathname.startsWith(BASE_PATH)) return;
  // Same page (#hash jumps): handled by InPageLinks / the browser
  if (routePath(url.pathname) === routePath(window.location.pathname)) return;

  event.preventDefault();
  const href = url.pathname.slice(BASE_PATH.length) + url.search + url.hash;
  const nav = router;
  slideTo(url.pathname, () => nav.push(href));
}

function persistPositions() {
  try {
    sessionStorage.setItem(POSITIONS_KEY, JSON.stringify(positions));
  } catch {
    // Storage blocked — positions only survive within this page load.
  }
}

function onPopState(event: PopStateEvent) {
  if (replaying) return;

  const nextPath = window.location.pathname;
  const prevPath = currentPath;
  currentPath = nextPath;

  if (!prevPath || prevPath === nextPath) {
    // Same page (e.g. #hash entries on the landing): the DOM is already
    // there, so restore right away.
    const target = targetForCurrentEntry();
    if (target !== null) scrollInstantly(target);
    else if (!scrollToHashInstantly()) scrollInstantly(0);
    return;
  }

  // Another page: restore once React has rendered it (see the layout effect).
  pendingRestore = targetForCurrentEntry() ?? -1;

  if (!canSlide()) return;

  event.stopImmediatePropagation();
  const state = event.state;

  slideTo(window.location.pathname, () => {
    replaying = true;
    try {
      window.dispatchEvent(new PopStateEvent("popstate", { state }));
    } finally {
      replaying = false;
    }
  });
}

function trackPushes() {
  // Keep currentPath in sync for client-side (Link / router) navigations.
  for (const method of ["pushState", "replaceState"] as const) {
    const original = history[method];
    history[method] = function (this: History, ...args: Parameters<History["pushState"]>) {
      const result = original.apply(this, args);
      currentPath = window.location.pathname;
      return result;
    };
  }
}

if (typeof window !== "undefined") {
  currentPath = window.location.pathname;
  try {
    positions = JSON.parse(sessionStorage.getItem(POSITIONS_KEY) ?? "{}") ?? {};
  } catch {
    positions = {};
  }
  history.scrollRestoration = "manual";
  // Registered at module load, i.e. before Next's router attaches its listener.
  window.addEventListener("popstate", onPopState, { capture: true });
  window.addEventListener("scroll", savePosition, { passive: true });
  // window, capture: before React sees the click (Next's <Link> skips prevented ones)
  window.addEventListener("click", onLinkClick, true);
  window.addEventListener("pagehide", persistPositions);
  trackPushes();
}

export function HistorySlideTransition() {
  const pathname = usePathname();
  const nextRouter = useRouter();

  useLayoutEffect(() => {
    router = nextRouter;
  }, [nextRouter]);

  // Runs in the commit that swaps the page, before the view transition
  // captures the new page, so it slides in already at the right place.
  useLayoutEffect(() => {
    if (pendingRestore !== null) {
      const target = pendingRestore;
      pendingRestore = null;
      if (target >= 0) scrollInstantly(target);
      else if (!scrollToHashInstantly()) scrollInstantly(0);
    }
    finishSwap?.();
  }, [pathname]);

  // Reload / reopened tab: manual restoration means the browser won't put the
  // visitor back where they were, so do it from the saved positions.
  useLayoutEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (nav?.type !== "reload" && nav?.type !== "back_forward") return;
    const target = targetForCurrentEntry();
    if (target !== null) scrollInstantly(target);
  }, []);

  return null;
}
