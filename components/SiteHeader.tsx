"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import FillingLink from "./FillingLink";
import SocialLink from "./SocialLink";
import styles from "./SiteHeader.module.css";
import { NAV_ITEMS, SOCIAL_LINKS } from "@/data/navigation";

/*
 * The header is 13 grid lines tall (1-line top gutter + 12-line module row).
 * Once scrolled past the top of the page, only the bottom 3 lines (1 line
 * above, 1 line of content, 1 line below) return on scroll-up so the bar
 * never drops a 312px blank slab over half the screen.
 */
const HEADER_TOTAL_LINES = 13;
const COMPACT_VISIBLE_LINES = 3;
const CLOSE_DELAY_MS = 140;
const HOVER_CLICK_GUARD_MS = 350;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Drives the header's vertical offset directly on the DOM node so scroll
 * tracking runs 1:1 with the page at 60/120fps with zero React re-renders:
 *   - Leaving the top of the page, the header scrolls off naturally 1:1.
 *   - Scrolled down the page, scrolling up glides only the compact 3-line
 *     bar back in; scrolling back to y = 0 seamlessly expands to full height.
 *   - Opening the menu or tabbing into the header snaps the bar into view.
 */
function useScrollLinkedHeader(
  headerRef: React.RefObject<HTMLElement | null>,
  open: boolean,
) {
  const offsetRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const openRef = useRef(open);
  const snapTimerRef = useRef<number | null>(null);

  const getBounds = useCallback(() => {
    const headerHeight = headerRef.current?.offsetHeight ?? 0;
    const maxCompactOffset =
      headerHeight *
      ((HEADER_TOTAL_LINES - COMPACT_VISIBLE_LINES) / HEADER_TOTAL_LINES);
    return { headerHeight, maxCompactOffset };
  }, [headerRef]);

  const applyOffset = useCallback(
    (offset: number, animate = false) => {
      const header = headerRef.current;
      if (!header) {
        return;
      }

      if (snapTimerRef.current !== null) {
        window.clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }

      if (animate) {
        header.classList.add(styles.headerSnap);
        snapTimerRef.current = window.setTimeout(() => {
          header.classList.remove(styles.headerSnap);
          snapTimerRef.current = null;
        }, 260);
      } else {
        header.classList.remove(styles.headerSnap);
      }

      offsetRef.current = offset;
      header.style.transform = `translate3d(0, ${-offset}px, 0)`;
    },
    [headerRef],
  );

  useEffect(() => {
    openRef.current = open;
    if (!open) {
      return;
    }

    const { maxCompactOffset } = getBounds();
    const scrollY = Math.max(0, window.scrollY);
    const minOffset = Math.min(scrollY, maxCompactOffset);
    if (offsetRef.current > minOffset + 0.5) {
      applyOffset(minOffset, true);
    }
  }, [open, getBounds, applyOffset]);

  useEffect(() => {
    const { headerHeight } = getBounds();
    const initialY = Math.max(0, window.scrollY);
    lastScrollYRef.current = initialY;
    applyOffset(Math.min(initialY, headerHeight));

    const onScroll = () => {
      const { headerHeight: height, maxCompactOffset: compactOffset } =
        getBounds();
      if (height <= 0) {
        return;
      }

      const scrollY = Math.max(0, window.scrollY);
      const delta = scrollY - lastScrollYRef.current;
      lastScrollYRef.current = scrollY;

      const minOffset = Math.min(scrollY, compactOffset);
      if (openRef.current) {
        applyOffset(minOffset);
        return;
      }

      const nextOffset = clamp(offsetRef.current + delta, minOffset, height);
      applyOffset(nextOffset);
    };

    const onFocusIn = () => {
      const { maxCompactOffset: compactOffset } = getBounds();
      const scrollY = Math.max(0, window.scrollY);
      const minOffset = Math.min(scrollY, compactOffset);
      if (offsetRef.current > minOffset + 0.5) {
        applyOffset(minOffset, true);
      }
    };

    const header = headerRef.current;
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    header?.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      header?.removeEventListener("focusin", onFocusIn);
      if (snapTimerRef.current !== null) {
        window.clearTimeout(snapTimerRef.current);
      }
    };
  }, [headerRef, getBounds, applyOffset]);
}

/**
 * The site header: one module row tall, one gutter below the top of the screen,
 * with the name, the social links, and the menu toggle on the row's floor.
 * Scrolls 1:1 with the page at the top and glides back as a compact 3-line bar
 * on scroll-up. Hovering or clicking the menu icon unfolds two of its three
 * bars into the dropdown's left and bottom borders while the middle bar splits
 * into a close glyph.
 */
export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const dismissedByClickRef = useRef(false);
  const openedByHoverAtRef = useRef(0);

  useScrollLinkedHeader(headerRef, open);

  const cancelPendingClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    cancelPendingClose();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      closeTimerRef.current = null;
    }, CLOSE_DELAY_MS);
  }, [cancelPendingClose]);

  const handleTriggerPointerEnter = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType !== "mouse") {
        return;
      }
      cancelPendingClose();
      if (!dismissedByClickRef.current) {
        setOpen((prev) => {
          if (!prev) {
            openedByHoverAtRef.current = performance.now();
          }
          return true;
        });
      }
    },
    [cancelPendingClose],
  );

  const handleTriggerPointerLeave = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType !== "mouse") {
        return;
      }
      dismissedByClickRef.current = false;
      scheduleClose();
    },
    [scheduleClose],
  );

  const handleTriggerClick = useCallback(() => {
    cancelPendingClose();
    setOpen((prev) => {
      if (prev) {
        // Ignore a reflexive click immediately after hover opened the menu.
        if (performance.now() - openedByHoverAtRef.current < HOVER_CLICK_GUARD_MS) {
          return true;
        }
        dismissedByClickRef.current = true;
        return false;
      }
      dismissedByClickRef.current = false;
      return true;
    });
  }, [cancelPendingClose]);

  const handleMenuPointerEnter = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse") {
        cancelPendingClose();
      }
    },
    [cancelPendingClose],
  );

  const handleMenuPointerLeave = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse") {
        scheduleClose();
      }
    },
    [scheduleClose],
  );

  const closeImmediately = useCallback(() => {
    cancelPendingClose();
    setOpen(false);
  }, [cancelPendingClose]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const returnFocus = headerRef.current?.contains(
          document.activeElement,
        );
        closeImmediately();
        if (returnFocus) {
          triggerRef.current?.focus();
        }
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        closeImmediately();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, closeImmediately]);

  useEffect(() => () => cancelPendingClose(), [cancelPendingClose]);

  return (
    <header
      ref={headerRef}
      className={`fixed inset-x-0 top-0 z-50 bg-white pt-line text-blue ${styles.header}`}
    >
      <div className="page-grid">
        {/*
         * The rule runs out to the page's frame, which draws the sides. The
         * negative margin takes it out there and the padding brings the content
         * back to the columns, a line clear of the rule on both sides and below.
         */}
        <div className="col-wide -mx-line flex rows-1 items-end justify-between border-b-rule px-line pb-line">
          <Link
            href="/"
            className="font-header text-h3 font-semibold uppercase tracking-header no-underline"
          >
            Steven Winnick
          </Link>

          <div className="flex items-center gap-half-line">
            {SOCIAL_LINKS.map((social) => (
              <SocialLink key={social.href} social={social} />
            ))}

            <button
              ref={triggerRef}
              type="button"
              aria-label={
                open ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={open}
              aria-controls="site-menu"
              onPointerEnter={handleTriggerPointerEnter}
              onPointerLeave={handleTriggerPointerLeave}
              onClick={handleTriggerClick}
              className={styles.menuButton}
            />
          </div>
        </div>
      </div>

      {/*
       * Out of flow, so opening the menu does not grow the header's white
       * background across the width of the screen.
       */}
      <div className="page-grid pointer-events-none absolute inset-x-0 top-full">
        <div
          id="site-menu"
          className={`col-wide -mr-line justify-self-end ${styles.menuStage}`}
          data-open={open}
          onPointerEnter={handleMenuPointerEnter}
          onPointerLeave={handleMenuPointerLeave}
        >
          <div className={styles.hoverBridge} aria-hidden="true" />

          <span className={styles.barTop} aria-hidden="true" />
          <span className={styles.barMidA} aria-hidden="true" />
          <span className={styles.barMidB} aria-hidden="true" />
          <span className={styles.barBottom} aria-hidden="true" />

          <nav
            aria-label="Primary"
            inert={!open}
            className={styles.menuPanel}
            onClick={closeImmediately}
          >
            {NAV_ITEMS.map((item, index) => (
              <div
                key={item.href}
                className={styles.menuItem}
                style={{ "--item-index": index } as React.CSSProperties}
              >
                <FillingLink
                  href={item.href}
                  external={item.external}
                  newTab={item.newTab}
                  className="text-sm"
                >
                  {item.label}
                </FillingLink>
              </div>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
