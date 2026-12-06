"use client";

import React, { createContext, useContext, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { onSplashDone, isSplashPending } from "@/lib/splashSignal";

const LenisContext = createContext<Lenis | null>(null);

export function useLenis() {
  return useContext(LenisContext);
}

function findVisibleHashTarget(hash: string): HTMLElement | null {
  if (!hash || !hash.startsWith("#") || hash.length <= 1) return null;
  try {
    const matches = Array.from(document.querySelectorAll<HTMLElement>(hash));
    return (
      matches.find(
        (el) => el.getBoundingClientRect().height > 0 || el.offsetParent !== null
      ) || null
    );
  } catch {
    return null;
  }
}

function scrollToHashTarget(
  lenis: Lenis | null,
  hash: string,
  smooth = true
): boolean {
  const targetEl = findVisibleHashTarget(hash);
  if (!targetEl) return false;

  if (lenis) {
    lenis.resize();
    lenis.scrollTo(targetEl, { offset: -20, immediate: !smooth });
  } else {
    const top = targetEl.getBoundingClientRect().top + window.scrollY - 20;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: smooth ? "smooth" : "auto",
    });
  }
  return true;
}

export default function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  // Reset scroll or jump/smooth-scroll to active URL hash on route transition
  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash : "";

    if (hash && hash.length > 1) {
      let rafId = 0;
      let settleTimer: number | undefined;

      const triggerHashScroll = (smooth: boolean) => {
        if (scrollToHashTarget(lenisRef.current, hash, smooth)) {
          settleTimer = window.setTimeout(() => {
            scrollToHashTarget(lenisRef.current, hash, true);
          }, 350);
          return true;
        }
        return false;
      };

      rafId = requestAnimationFrame(() => {
        if (!triggerHashScroll(true)) {
          settleTimer = window.setTimeout(() => {
            triggerHashScroll(true);
          }, 150);
        }
      });

      return () => {
        cancelAnimationFrame(rafId);
        if (settleTimer !== undefined) {
          window.clearTimeout(settleTimer);
        }
      };
    }

    window.scrollTo(0, 0);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
      lenisRef.current.resize();
    }
  }, [pathname]);

  // Global [data-reveal] scroll observer across all routes
  useEffect(() => {
    if (typeof window === "undefined") return;
    const elements = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (elements.length === 0) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      elements.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: "40px 0px -20px 0px" }
    );

    const vh = window.innerHeight || 844;
    elements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.95 && rect.bottom > 0) {
        el.classList.add("is-revealed");
      } else {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    // 1. Do not enable smooth scroll if user prefers reduced motion
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    // 2. Single site-wide Lenis instance
    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      syncTouch: false, // Touch devices keep 100% native smooth momentum scrolling
    });

    lenisRef.current = lenis;
    (window as any).__lenis = lenis;

    // Pause scroll while splash screen is active
    if (isSplashPending()) {
      lenis.stop();
      onSplashDone().then(() => {
        lenis.start();
        lenis.resize();
        if (window.location.hash && window.location.hash.length > 1) {
          requestAnimationFrame(() => {
            scrollToHashTarget(lenis, window.location.hash, true);
          });
        }
      });
    }

    // 3. Single rAF loop
    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      delete (window as any).__lenis;
      lenisRef.current = null;
    };
  }, []);

  // 4. Global smooth scroll for hash anchor links (#work, /#contact, etc.)
  // Intercepts whenever the hash target visibly exists on the current page
  // (e.g. #contact on Home as well as on Case Study pages).
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href) return;

      let hash = "";
      if (href.startsWith("#") && href.length > 1) {
        hash = href;
      } else if (href.startsWith("/#") && href.length > 2) {
        hash = href.slice(1);
      }

      if (hash && findVisibleHashTarget(hash)) {
        e.preventDefault();
        scrollToHashTarget(lenisRef.current, hash, true);
      }
    };

    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash && hash.length > 1) {
        requestAnimationFrame(() => {
          scrollToHashTarget(lenisRef.current, hash, true);
        });
      }
    };

    document.addEventListener("click", handleClick);
    window.addEventListener("hashchange", handleHashChange);

    return () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  return (
    <LenisContext.Provider value={lenisRef.current}>
      {children}
    </LenisContext.Provider>
  );
}
