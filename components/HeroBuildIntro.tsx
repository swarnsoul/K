"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { onSplashDone, markHeroBuildDone } from "@/lib/splashSignal";

// Brand Palette
const PURPLE = "#8364fc";
const PINK = "#ee3f64";
const GREEN = "#1fad4e";
const GOLD = "#e3bf65";
const DARK_PURPLE = "#4a3f7a";
const ACCENT_VIOLET = "#9d80fe";

// Helper math functions
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

function easeInOut(t: number): number {
  const p = Math.min(1, Math.max(0, t));
  return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}

function quadraticBezier(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  t: number
) {
  const p = Math.min(1, Math.max(0, t));
  const oneMinusT = 1 - p;
  return {
    x: oneMinusT * oneMinusT * p0.x + 2 * oneMinusT * p * p1.x + p * p * p2.x,
    y: oneMinusT * oneMinusT * p0.y + 2 * oneMinusT * p * p1.y + p * p * p2.y,
  };
}

function getIndiaTime(): string {
  try {
    return new Date().toLocaleTimeString("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).toLowerCase();
  } catch {
    return "7:45 pm";
  }
}

// Drag state calculator
interface DragBoxState {
  x: number;
  y: number;
  w: number;
  h: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
  showBadge: boolean;
  progress: number;
}

function getDragState(
  t: number,
  tStart: number,
  tDuration: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): DragBoxState | null {
  if (t < tStart) return null;
  const rawP = Math.min(1, Math.max(0, (t - tStart) / tDuration));
  const easeP = easeOutCubic(rawP);
  const w = Math.max(2, (x2 - x1) * easeP);
  const h = Math.max(2, (y2 - y1) * easeP);
  const isDragging = rawP < 1;
  // Badge shows during drag and fades out 0.3s after drag ends
  const showBadge = t >= tStart && t < tStart + tDuration + 0.3;
  return {
    x: x1,
    y: y1,
    w,
    h,
    currentX: x1 + w,
    currentY: y1 + h,
    isDragging,
    showBadge,
    progress: rawP,
  };
}

// Typing calculator
function getTypingProgress(t: number, tStart: number, tDuration: number, fullText: string) {
  if (t < tStart) return { count: 0, text: "", isTyping: false, isDone: false };
  const rawP = Math.min(1, Math.max(0, (t - tStart) / tDuration));
  const count = Math.floor(rawP * fullText.length);
  return {
    count,
    text: fullText.slice(0, count),
    isTyping: rawP > 0 && rawP < 1,
    isDone: rawP >= 1,
  };
}

interface CursorViewProps {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  isIBeam?: boolean;
  actionText?: string;
  opacity?: number;
}

export default function HeroBuildIntro() {
  const [active, setActive] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const isFinishedRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  const finish = useCallback(() => {
    if (isFinishedRef.current) return;
    isFinishedRef.current = true;

    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    try {
      sessionStorage.setItem("hero_build_played", "true");
    } catch {
      // ignore
    }

    if (typeof document !== "undefined") {
      document.documentElement.removeAttribute("data-hero-building");
      document.documentElement.classList.remove("hero-building");
      document.documentElement.classList.add("hero-build-done");
    }

    markHeroBuildDone();
    setActive(false);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const pathname = window.location.pathname;
    if (pathname !== "/" && pathname !== "") {
      finish();
      return;
    }

    const search = window.location.search;
    const forceIntro = search.includes("intro=1");

    let hasPlayed = false;
    try {
      hasPlayed = !!sessionStorage.getItem("hero_build_played");
    } catch {
      // ignore
    }

    const prefersReducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if ((hasPlayed && !forceIntro) || prefersReducedMotion) {
      finish();
      return;
    }

    const checkViewport = () => {
      setIsDesktop(window.innerWidth >= 1280);
    };
    checkViewport();
    window.addEventListener("resize", checkViewport, { passive: true });

    let isCancelled = false;

    async function startIntroSequence() {
      await onSplashDone();
      if (isCancelled || isFinishedRef.current) return;

      document.documentElement.setAttribute("data-hero-building", "true");
      document.documentElement.classList.add("hero-building");
      setActive(true);

      const handleSkip = () => {
        finish();
      };

      const handleScroll = () => {
        if (window.scrollY > 30) {
          finish();
        }
      };

      window.addEventListener("click", handleSkip, { once: true });
      window.addEventListener("keydown", handleSkip, { once: true });
      window.addEventListener("wheel", handleScroll, { passive: true });
      window.addEventListener("touchmove", handleScroll, { passive: true });
      window.addEventListener("scroll", handleScroll, { passive: true });

      const safetyTimer = setTimeout(() => {
        finish();
      }, 15000);

      startTimeRef.current = performance.now();

      const loop = (now: number) => {
        if (isFinishedRef.current) return;
        const currentSec = (now - (startTimeRef.current || now)) / 1000;
        setElapsed(currentSec);

        // At 9.6s: all elements complete & outlines faded -> activate real DOM hero
        if (
          currentSec >= 9.6 &&
          !document.documentElement.classList.contains("hero-build-done")
        ) {
          document.documentElement.removeAttribute("data-hero-building");
          document.documentElement.classList.remove("hero-building");
          document.documentElement.classList.add("hero-build-done");
          markHeroBuildDone();
        }

        // At 11.6s: unmount overlay completely
        if (currentSec >= 11.6) {
          finish();
          return;
        }

        rafIdRef.current = requestAnimationFrame(loop);
      };

      rafIdRef.current = requestAnimationFrame(loop);

      return () => {
        clearTimeout(safetyTimer);
        window.removeEventListener("click", handleSkip);
        window.removeEventListener("keydown", handleSkip);
        window.removeEventListener("wheel", handleScroll);
        window.removeEventListener("touchmove", handleScroll);
        window.removeEventListener("scroll", handleScroll);
      };
    }

    let cleanupListeners: (() => void) | undefined;
    startIntroSequence().then((cleanup) => {
      cleanupListeners = cleanup;
    });

    return () => {
      isCancelled = true;
      if (cleanupListeners) cleanupListeners();
      window.removeEventListener("resize", checkViewport);
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [finish]);

  if (!active) return null;

  return (
    <div
      id="hero-build-overlay"
      className="fixed inset-0 pointer-events-none z-40 overflow-hidden select-none"
      aria-hidden="true"
    >
      {isDesktop ? (
        <DesktopBuildScene elapsed={elapsed} />
      ) : (
        <MobileBuildScene elapsed={elapsed} />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DESKTOP BUILD SCENE (Exact 1440px Canvas Coordinates)
// ─────────────────────────────────────────────────────────────────────────────

function DesktopBuildScene({ elapsed }: { elapsed: number }) {
  // Outlines fade out cleanly between 8.8s and 9.6s
  const outlineOpacity =
    elapsed >= 8.8 ? Math.max(0, 1 - (elapsed - 8.8) / 0.8) : 1;

  // 1. NAV BAR DRAG (Kanak: 0.5s -> 1.5s)
  // Exact layout: x: 176, y: 31, w: 1088, h: 58, rounded-[20px] directly from start
  const navDrag = getDragState(elapsed, 0.5, 1.0, 176, 31, 1264, 89);
  const showLogo = elapsed >= 1.6;

  // Nav links typing (Dev: 1.6s -> 2.8s)
  // Work (570.5), Resume (624.64), About (693.38), Contact (748.13)
  const navLink1 = getTypingProgress(elapsed, 1.6, 0.25, "Work");
  const navLink2 = getTypingProgress(elapsed, 1.9, 0.25, "Resume");
  const navLink3 = getTypingProgress(elapsed, 2.2, 0.25, "About");
  const navLink4 = getTypingProgress(elapsed, 2.5, 0.25, "Contact");

  // 2. PORTRAIT CAPSULE DRAG (Robin: 0.7s -> 2.0s)
  // Exact layout: x: 496.26, y: 153.00, w: 410, h: 580, rounded-[229.67px] directly from start
  const portraitDrag = getDragState(elapsed, 0.7, 1.3, 496.26, 153.0, 906.26, 733.0);
  const showPortraitPlaceholderIcon = elapsed >= 2.0 && elapsed < 6.6;
  const isPortraitImageDropped = elapsed >= 6.6;

  // 3. GOLD RAIL & HOOKS (Kai: 2.0s -> 2.8s)
  // Exact layout: x: 1115, y: 50, w: 129, h: 20, rounded-[20px] directly from start
  const railDrag = getDragState(elapsed, 2.0, 0.8, 1115, 50, 1244, 70);
  const showHooks = elapsed >= 2.8;
  const showLinkedIn = elapsed >= 3.0;

  // LinkedIn Duplication to Behance (Kai Alt-drag: 3.8s -> 4.6s)
  // Pulls copy from Hook 1 (x = 1129.5) to Hook 2 (x = 1189.5), distance gap = 20px
  const isDuplicating = elapsed >= 3.8 && elapsed < 4.6;
  const dupProgress = isDuplicating
    ? easeOutCubic((elapsed - 3.8) / 0.8)
    : elapsed >= 4.6
    ? 1
    : 0;
  const dupX = lerp(1129.5, 1189.5, dupProgress);
  const isSwappingBehance = elapsed >= 4.6 && elapsed < 4.9;
  const showBehance = elapsed >= 4.9;

  // 4. INDIA TIME CARD DRAG (Sam: 1.8s -> 2.8s)
  // Exact layout: x: 262.26, y: 215.00, w: 172, h: 180, rounded-[8px]
  const stampDrag = getDragState(elapsed, 1.8, 1.0, 262.26, 215.0, 434.26, 395.0);
  const isStampGreen = elapsed >= 2.8;
  const liveIndiaTime = getIndiaTime();
  const stampText1 = getTypingProgress(elapsed, 3.0, 0.4, "India");
  const stampTextTime = getTypingProgress(elapsed, 3.4, 0.4, liveIndiaTime);
  const showHawaMahal = elapsed >= 4.4;
  const stampTextCity = getTypingProgress(elapsed, 4.8, 0.6, "Jaipur, Rajasthan");

  // 5. PRODUCT DESIGNER PILL DRAG (Alex: 2.4s -> 3.4s)
  // Exact layout: x: 949.97, y: 380.00, w: 192.29, h: 63.38, rounded-[7.2px]
  const productDrag = getDragState(elapsed, 2.4, 1.0, 949.97, 380.0, 1142.26, 443.38);
  const isProductColor = elapsed >= 3.4;
  const productText = getTypingProgress(elapsed, 3.6, 1.1, "Product Designer");

  // 6. HEADING TYPING (Dev: 3.4s -> 5.2s)
  // Exact layout: x: 853.26, y: 215.69, w: 265.57
  const isHeadingActive = elapsed >= 3.4;
  const headingL1 = getTypingProgress(elapsed, 3.5, 0.6, "Hey,");
  const headingL2 = getTypingProgress(elapsed, 4.2, 0.9, "I'm Kanak!");

  // 7. UI/UX DESIGNER PILL DRAG (Kanak: 3.8s -> 4.6s)
  // Exact layout: x: 262.26, y: 554.87, w: 182.47, h: 59.01, rounded-[9.08px]
  const uiuxDrag = getDragState(elapsed, 3.8, 0.8, 262.26, 554.87, 444.73, 613.88);
  const isUiuxColor = elapsed >= 4.7;
  const uiuxText = getTypingProgress(elapsed, 4.9, 1.0, "UI/UX Designer");

  // 8. TAGLINE BOX DRAG & TYPING (Dev: 5.3s -> 8.8s)
  // Exact layout: x: 933.26, y: 521.00, w: 280.48, h: 122.38, rounded-[8px]
  const taglineDrag = getDragState(elapsed, 5.3, 0.8, 933.26, 521.0, 1213.74, 643.38);
  const taglineFull =
    "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
  const taglineText = getTypingProgress(elapsed, 6.2, 2.6, taglineFull);

  // 9. PEN TOOL (Sam: 7.0s)
  // Exact layout: x: 392.26, y: 350.00, w: 104.09, h: 104.09, rotate-[-32.09deg]
  const showPenTool = elapsed >= 7.0;

  // 10. CURSORS CHOREOGRAPHY
  const cursors = getDesktopCollaboratorCursors(elapsed, {
    navDrag,
    portraitDrag,
    railDrag,
    stampDrag,
    productDrag,
    uiuxDrag,
    taglineDrag,
    dupX,
    isDuplicating,
  });

  return (
    <div className="relative w-full h-full flex justify-center">
      {/* 1440px Canvas Container */}
      <div className="relative w-[1440px] h-[900px] shrink-0">
        <div
          className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
          style={{ opacity: outlineOpacity }}
        >
          {/* ─── 1. NAV BAR ─── */}
          {navDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] transition-all"
              style={{
                left: navDrag.x,
                top: navDrag.y,
                width: navDrag.w,
                height: navDrag.h,
                borderRadius: "20px", // Direct rounded pill from frame 0
                backgroundColor:
                  elapsed >= 1.5
                    ? "rgba(255, 255, 255, 0.95)"
                    : "rgba(236, 232, 250, 0.25)",
                boxShadow:
                  elapsed >= 1.5
                    ? "0px 4px 5px rgba(0, 0, 0, 0.25)"
                    : "none",
              }}
            >
              {navDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(navDrag.w)} × ${Math.round(navDrag.h)}`}
                  x={navDrag.w}
                  y={navDrag.h + 6}
                />
              )}
              <CornerHandles />

              {/* Logo */}
              {showLogo && (
                <div className="absolute left-[20px] top-[12.5px] w-[65px] h-[33px] flex items-center">
                  <img
                    src="/assets/logo-nav-vectorized.svg"
                    alt="Logo"
                    className="w-full h-full object-contain animate-drop-bounce"
                  />
                </div>
              )}

              {/* Nav Links */}
              {elapsed >= 1.5 && (
                <div className="absolute left-[394.5px] top-[19px] w-[235px] h-[20px] flex items-center justify-between font-['Almarena_Neue',sans-serif] text-[15px] leading-[20px] text-black">
                  <span className="relative">
                    {navLink1.text}
                    {navLink1.isTyping && (
                      <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                    )}
                  </span>
                  <span className="relative">
                    {navLink2.text}
                    {navLink2.isTyping && (
                      <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                    )}
                  </span>
                  <span className="relative">
                    {navLink3.text}
                    {navLink3.isTyping && (
                      <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                    )}
                  </span>
                  <span className="relative">
                    {navLink4.text}
                    {navLink4.isTyping && (
                      <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ─── 2. PORTRAIT CAPSULE ─── */}
          {portraitDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] overflow-hidden"
              style={{
                left: portraitDrag.x,
                top: portraitDrag.y,
                width: portraitDrag.w,
                height: portraitDrag.h,
                borderRadius: "229.67px", // Direct oval capsule from start
                backgroundColor: "rgba(236, 232, 250, 0.4)",
              }}
            >
              {portraitDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(portraitDrag.w)} × ${Math.round(portraitDrag.h)}`}
                  x={portraitDrag.w / 2}
                  y={portraitDrag.h + 8}
                />
              )}
              <CornerHandles />

              {/* Placeholder image icon */}
              {showPortraitPlaceholderIcon && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-[#8364fc]/70 gap-2">
                  <svg
                    className="w-16 h-16 opacity-60"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  <span className="text-[11px] font-mono tracking-wider opacity-70">
                    portrait.png
                  </span>
                </div>
              )}

              {/* Real Image Dropped In */}
              {isPortraitImageDropped && (
                <img
                  src="/assets/des-ida-gner2.png"
                  alt="Portrait"
                  className="w-full h-full object-cover rounded-[229.67px] animate-drop-bounce"
                />
              )}
            </div>
          )}

          {/* ─── 3. GOLD RAIL & HANGING HOOKS ─── */}
          {railDrag && (
            <div
              className="absolute border border-[#3d2b0e] border-solid"
              style={{
                left: railDrag.x,
                top: railDrag.y,
                width: railDrag.w,
                height: railDrag.h,
                borderRadius: "20px",
                backgroundColor: "#e3bf65",
              }}
            >
              {railDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(railDrag.w)} × ${Math.round(railDrag.h)}`}
                  x={railDrag.w / 2}
                  y={railDrag.h + 4}
                />
              )}

              {/* Both hooks (Polygon 1 & 2) */}
              {showHooks && (
                <div className="absolute left-[1.5px] top-[2px] w-[126px] h-[16px] pointer-events-none">
                  <img
                    src="/assets/nav-hooks.svg"
                    alt=""
                    className="block w-full h-full pointer-events-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* Hook 1: String 1 */}
          {showLinkedIn && (
            <div
              className="absolute left-[1149px] top-[63px] w-px h-[34px] bg-[#3d2b0e] rounded-[20px]"
            />
          )}

          {/* Hook 1: LinkedIn Icon (40x40 at x: 1129.5, y: 97) */}
          {showLinkedIn && (
            <div
              className="absolute left-[1129.5px] top-[97px] w-[40px] h-[40px] rounded-[10px] shadow-[0px_4px_8px_rgba(0,0,0,0.18)] overflow-hidden animate-drop-bounce"
            >
              <img
                src="/assets/nav-linkedin.png"
                alt="LinkedIn"
                className="w-full h-full object-cover block"
              />
            </div>
          )}

          {/* Distance Indicator (20px gap) - positioned cleanly above icons */}
          {isDuplicating && (
            <div
              className="absolute left-[1169.5px] top-[80px] w-[20px] flex items-center pointer-events-none z-30"
            >
              <div className="w-[1px] h-[6px] bg-[#ee3f64]" />
              <div className="flex-1 h-[1px] bg-[#ee3f64]" />
              <div className="w-[1px] h-[6px] bg-[#ee3f64]" />
              <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[9px] font-mono text-[#ee3f64] bg-white px-0.5 rounded shadow-sm border border-[#ee3f64]/40">
                20px
              </span>
            </div>
          )}

          {/* Duplicating copy moving toward Hook 2 */}
          {isDuplicating && (
            <div
              className="absolute top-[97px] w-[40px] h-[40px] rounded-[10px] shadow-md border border-[#8364fc] overflow-hidden z-20"
              style={{ left: dupX }}
            >
              <img
                src="/assets/nav-linkedin.png"
                alt="Copy"
                className="w-full h-full object-cover opacity-80"
              />
            </div>
          )}

          {/* Hook 2: String 2 */}
          {(isSwappingBehance || showBehance) && (
            <div
              className="absolute left-[1209px] top-[65px] w-px h-[32px] bg-[#3d2b0e] rounded-[20px]"
            />
          )}

          {/* Hook 2: Swap Step to Behance (40x40 at x: 1189.5, y: 97) */}
          {isSwappingBehance && (
            <div
              className="absolute left-[1189.5px] top-[97px] w-[40px] h-[40px] rounded-[10px] shadow-md overflow-hidden animate-pulse"
            >
              <img
                src="/assets/nav-behance.png"
                alt="Behance"
                className="w-full h-full object-cover block scale-95"
              />
            </div>
          )}

          {/* Hook 2: Final Behance Icon */}
          {showBehance && (
            <div
              className="absolute left-[1189.5px] top-[97px] w-[40px] h-[40px] rounded-[10px] shadow-[0px_4px_8px_rgba(0,0,0,0.18)] overflow-hidden animate-drop-bounce"
            >
              <img
                src="/assets/nav-behance.png"
                alt="Behance"
                className="w-full h-full object-cover block"
              />
            </div>
          )}

          {/* ─── 4. INDIA TIME CARD ─── */}
          {stampDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] overflow-hidden"
              style={{
                left: stampDrag.x,
                top: stampDrag.y,
                width: stampDrag.w,
                height: stampDrag.h,
                borderRadius: "8px",
                backgroundColor: isStampGreen
                  ? "transparent"
                  : "rgba(236, 232, 250, 0.35)",
              }}
            >
              {stampDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(stampDrag.w)} × ${Math.round(stampDrag.h)}`}
                  x={stampDrag.w / 2}
                  y={stampDrag.h + 6}
                />
              )}
              <CornerHandles />

              {/* Scalloped Union Background */}
              {isStampGreen && (
                <img
                  src="/assets/union.svg"
                  alt="Stamp frame"
                  className="absolute inset-0 w-full h-full block animate-drop-bounce"
                />
              )}

              {/* Top text: India / Live India Time */}
              {isStampGreen && (
                <div className="absolute top-[18px] left-[18px] right-[18px] flex justify-between font-['Architects_Daughter'] text-[15px] leading-[18.16px] text-black">
                  <span>
                    {stampText1.text}
                    {stampText1.isTyping && (
                      <span className="inline-block w-[1px] h-[12px] bg-black ml-0.5 animate-pulse" />
                    )}
                  </span>
                  <span>
                    {stampTextTime.text}
                    {stampTextTime.isTyping && (
                      <span className="inline-block w-[1px] h-[12px] bg-black ml-0.5 animate-pulse" />
                    )}
                  </span>
                </div>
              )}

              {/* Hawa Mahal Illustration */}
              {showHawaMahal && (
                <div className="absolute left-[35.5px] top-[39px] w-[101px] h-[101px]">
                  <img
                    src="/assets/hawa-mahal.png"
                    alt="Hawa Mahal"
                    className="w-full h-full object-contain animate-drop-bounce"
                  />
                </div>
              )}

              {/* Bottom text: Jaipur, Rajasthan */}
              {isStampGreen && (
                <div className="absolute bottom-[15px] left-0 right-0 text-center font-['Architects_Daughter'] text-[15px] leading-[18.16px] text-black">
                  {stampTextCity.text}
                  {stampTextCity.isTyping && (
                    <span className="inline-block w-[1px] h-[12px] bg-black ml-0.5 animate-pulse" />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Floating Pen Tool Sticker (x: 392.26, y: 350.00) */}
          {showPenTool && (
            <div
              className="absolute left-[392.26px] top-[350px] w-[104.09px] h-[104.09px] flex items-center justify-center animate-drop-bounce"
            >
              <div className="rotate-[-32.09deg] w-[75.51px] h-[75.51px]">
                <img
                  src="/assets/pen-tool.png"
                  alt="Pen tool"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          )}

          {/* ─── 5. PRODUCT DESIGNER PILL ─── */}
          {productDrag && (
            <div
              className="absolute border-[1.5px] border-[#ee3f64] transition-all flex items-center justify-center"
              style={{
                left: productDrag.x,
                top: productDrag.y,
                width: productDrag.w,
                height: productDrag.h,
                borderRadius: "7.2px",
                backgroundColor: isProductColor
                  ? "#ee3f64"
                  : "rgba(236, 232, 250, 0.4)",
                borderColor: isProductColor ? "#ffffff" : "#ee3f64",
                borderWidth: isProductColor ? "3.6px" : "1.5px",
                boxShadow: isProductColor
                  ? "0px 2.88px 7.2px rgba(0,0,0,0.25)"
                  : "none",
              }}
            >
              {productDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(productDrag.w)} × ${Math.round(productDrag.h)}`}
                  x={productDrag.w / 2}
                  y={productDrag.h + 6}
                  color={PINK}
                />
              )}
              <CornerHandles color={PINK} />

              {isProductColor && (
                <span className="font-['Architects_Daughter'] text-[18px] leading-[16.75px] text-white text-center select-none">
                  {productText.text}
                  {productText.isTyping && (
                    <span className="inline-block w-[2px] h-[16px] bg-white ml-0.5 animate-pulse" />
                  )}
                </span>
              )}
            </div>
          )}

          {/* ─── 6. HEADING (HEY, I'M KANAK!) ─── */}
          {isHeadingActive && (
            <div
              className="absolute font-['Architects_Daughter'] text-[44.96px] leading-[59.53px] text-black capitalize select-none"
              style={{
                left: "853.26px",
                top: "215.69px",
                width: "265.57px",
              }}
            >
              <p className="mb-0 inline-block">
                {headingL1.text}
                {headingL1.isTyping && (
                  <span className="inline-block w-[2px] h-[0.9em] bg-[#8364fc] ml-1 animate-pulse" />
                )}
              </p>
              <br />
              <p className="inline-block">
                {headingL2.text}
                {headingL2.isTyping && (
                  <span className="inline-block w-[2px] h-[0.9em] bg-[#8364fc] ml-1 animate-pulse" />
                )}
              </p>
            </div>
          )}

          {/* ─── 7. UI/UX DESIGNER PILL ─── */}
          {uiuxDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] transition-all flex items-center justify-center"
              style={{
                left: uiuxDrag.x,
                top: uiuxDrag.y,
                width: uiuxDrag.w,
                height: uiuxDrag.h,
                borderRadius: "9.08px",
                backgroundColor: isUiuxColor
                  ? "#8364fc"
                  : "rgba(236, 232, 250, 0.4)",
                borderColor: isUiuxColor ? "#ffffff" : "#8364fc",
                borderWidth: isUiuxColor ? "4.54px" : "1.5px",
                boxShadow: isUiuxColor
                  ? "0px 3.63px 9.08px rgba(0,0,0,0.25)"
                  : "none",
              }}
            >
              {uiuxDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(uiuxDrag.w)} × ${Math.round(uiuxDrag.h)}`}
                  x={uiuxDrag.w / 2}
                  y={uiuxDrag.h + 6}
                />
              )}
              <CornerHandles />

              {isUiuxColor && (
                <span className="font-['Architects_Daughter'] text-[18.16px] leading-[25.11px] text-white text-center select-none">
                  {uiuxText.text}
                  {uiuxText.isTyping && (
                    <span className="inline-block w-[2px] h-[16px] bg-white ml-0.5 animate-pulse" />
                  )}
                </span>
              )}
            </div>
          )}

          {/* ─── 8. TAGLINE / BIO CARD (Framed with handles & lines) ─── */}
          {taglineDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] transition-all"
              style={{
                left: taglineDrag.x,
                top: taglineDrag.y,
                width: taglineDrag.w,
                height: taglineDrag.h,
                borderRadius: "8px",
                backgroundColor: "rgba(255, 255, 255, 0.9)",
              }}
            >
              {taglineDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(taglineDrag.w)} × ${Math.round(taglineDrag.h)}`}
                  x={taglineDrag.w / 2}
                  y={taglineDrag.h + 6}
                />
              )}

              {/* Exact framing handles & lines as in final hero */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                <div className="flex items-center justify-between w-full h-[17.69px]">
                  <div className="w-[17.69px] h-[17.69px] bg-[#d9d9d9] border-[1.82px] border-black shrink-0" />
                  <img src="/assets/line-4.svg" alt="" className="w-[246.37px]" />
                  <div className="w-[17.69px] h-[17.69px] bg-[#d9d9d9] border-[1.82px] border-black shrink-0" />
                </div>
                <div className="flex items-center justify-between w-full h-[17.69px]">
                  <div className="w-[17.69px] h-[17.69px] bg-[#d9d9d9] border-[1.82px] border-black shrink-0" />
                  <img src="/assets/line-4.svg" alt="" className="w-[246.37px]" />
                  <div className="w-[17.69px] h-[17.69px] bg-[#d9d9d9] border-[1.82px] border-black shrink-0" />
                </div>
              </div>
              <div className="absolute left-[9px] top-[16px] w-[264px] h-[91px] pointer-events-none">
                <img src="/assets/frame-37.svg" alt="" className="w-full h-full block" />
              </div>

              {/* Tagline Text */}
              <div className="absolute left-[28px] top-[25px] w-[226.4px] font-['Almarena_Neue',sans-serif] font-normal text-[14px] leading-[20px] text-black">
                {taglineText.text}
                {taglineText.isTyping && (
                  <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                )}
              </div>
            </div>
          )}
        </div>

        {/* ─── 10. COLLABORATOR CURSORS ─── */}
        {cursors.map((c) => (
          <CollaboratorCursorView key={c.id} {...c} />
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DESKTOP CURSOR POSITION & ACTION LOGIC
// ─────────────────────────────────────────────────────────────────────────────

function getDesktopCollaboratorCursors(
  elapsed: number,
  state: {
    navDrag: DragBoxState | null;
    portraitDrag: DragBoxState | null;
    railDrag: DragBoxState | null;
    stampDrag: DragBoxState | null;
    productDrag: DragBoxState | null;
    uiuxDrag: DragBoxState | null;
    taglineDrag: DragBoxState | null;
    dupX: number;
    isDuplicating: boolean;
  }
): CursorViewProps[] {
  const isSwarmPhase = elapsed >= 9.6;
  const cursorOpacity =
    elapsed >= 10.8 ? Math.max(0, 1 - (elapsed - 10.8) / 0.8) : 1;

  // 1. KANAK (Purple #8364fc)
  // 0.0 - 0.5: fly in to (176, 31)
  // 0.5 - 1.5: drag nav bar to (1264, 89)
  // 1.5 - 3.8: move to UI/UX pill at (262.26, 554.87)
  // 3.8 - 4.6: drag UI/UX pill to (444.73, 613.88)
  // 4.6 - 5.8: click & type inside pill
  // 5.8 - 9.6: drift / inspect
  let kanak = { x: -60, y: 70, isIBeam: false, actionText: "" };
  if (elapsed < 0.5) {
    kanak = {
      ...quadraticBezier({ x: -60, y: 70 }, { x: 80, y: 30 }, { x: 176, y: 31 }, elapsed / 0.5),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 1.5 && state.navDrag) {
    kanak = { x: state.navDrag.currentX, y: state.navDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.8) {
    const p = (elapsed - 1.5) / (3.8 - 1.5);
    kanak = {
      ...quadraticBezier({ x: 1264, y: 89 }, { x: 600, y: 350 }, { x: 262.26, y: 554.87 }, p),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 4.6 && state.uiuxDrag) {
    kanak = { x: state.uiuxDrag.currentX, y: state.uiuxDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 5.8) {
    kanak = { x: 353, y: 584, isIBeam: true, actionText: "Type" };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 5.8) / (9.6 - 5.8);
    kanak = { x: 353 + Math.sin(p * 4) * 20, y: 584 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // 2. ROBIN (Dark Purple #4a3f7a)
  // 0.0 - 0.7: fly in to (496.26, 153.0)
  // 0.7 - 2.0: drag portrait oval to (906.26, 733.0)
  // 2.0 - 6.2: drift near edge
  // 6.2 - 6.6: drop real portrait image at (701, 443)
  // 6.6 - 9.6: drift
  let robin = { x: 1500, y: 620, isIBeam: false, actionText: "" };
  if (elapsed < 0.7) {
    robin = {
      ...quadraticBezier({ x: 1500, y: 620 }, { x: 800, y: 300 }, { x: 496.26, y: 153.0 }, elapsed / 0.7),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 2.0 && state.portraitDrag) {
    robin = { x: state.portraitDrag.currentX, y: state.portraitDrag.currentY, isIBeam: false, actionText: "Drag" };
  } else if (elapsed < 6.2) {
    const p = (elapsed - 2.0) / (6.2 - 2.0);
    robin = { x: 906 + Math.cos(p * 4) * 25, y: 733 - p * 80, isIBeam: false, actionText: "" };
  } else if (elapsed < 6.8) {
    const p = (elapsed - 6.2) / (6.8 - 6.2);
    robin = {
      ...quadraticBezier({ x: 920, y: 650 }, { x: 820, y: 500 }, { x: 701, y: 443 }, p),
      isIBeam: false,
      actionText: "Drop image",
    };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 6.8) / (9.6 - 6.8);
    robin = { x: 701 + Math.sin(p * 3) * 20, y: 443 + Math.cos(p * 3) * 20, isIBeam: false, actionText: "" };
  }

  // 3. ALEX (Pink #ee3f64)
  // 0.0 - 2.4: fly in to (949.97, 380.0)
  // 2.4 - 3.4: drag Product Designer pill to (1142.26, 443.38)
  // 3.4 - 4.8: click & type inside pill
  // 4.8 - 9.6: drift
  let alex = { x: 1500, y: 50, isIBeam: false, actionText: "" };
  if (elapsed < 2.4) {
    alex = {
      ...quadraticBezier({ x: 1500, y: 50 }, { x: 1200, y: 200 }, { x: 949.97, y: 380.0 }, elapsed / 2.4),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 3.4 && state.productDrag) {
    alex = { x: state.productDrag.currentX, y: state.productDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 4.8) {
    alex = { x: 1046, y: 411, isIBeam: true, actionText: "Type" };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 4.8) / (9.6 - 4.8);
    alex = { x: 1046 + Math.cos(p * 4) * 20, y: 411 - p * 35, isIBeam: false, actionText: "" };
  }

  // 4. SAM (Green #1fad4e)
  // 0.0 - 1.8: fly in to (262.26, 215.0)
  // 1.8 - 2.8: drag India stamp to (434.26, 395.0)
  // 2.8 - 3.8: type "India" & live India time
  // 3.8 - 4.6: drop Hawa Mahal photo at (348, 265)
  // 4.6 - 5.8: type "Jaipur, Rajasthan"
  // 5.8 - 7.2: move to (392.26, 350) and drop Pen Tool
  let sam = { x: -60, y: 480, isIBeam: false, actionText: "" };
  if (elapsed < 1.8) {
    sam = {
      ...quadraticBezier({ x: -60, y: 480 }, { x: 100, y: 300 }, { x: 262.26, y: 215.0 }, elapsed / 1.8),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 2.8 && state.stampDrag) {
    sam = { x: state.stampDrag.currentX, y: state.stampDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.8) {
    sam = { x: 348, y: 233, isIBeam: true, actionText: "Type" };
  } else if (elapsed < 4.6) {
    sam = { x: 348, y: 280, isIBeam: false, actionText: "Place" };
  } else if (elapsed < 5.8) {
    sam = { x: 348, y: 380, isIBeam: true, actionText: "Type" };
  } else if (elapsed < 7.2) {
    const p = (elapsed - 5.8) / (7.2 - 5.8);
    sam = {
      ...quadraticBezier({ x: 348, y: 380 }, { x: 360, y: 370 }, { x: 444, y: 402 }, p),
      isIBeam: false,
      actionText: "Drop pen",
    };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 7.2) / (9.6 - 7.2);
    sam = { x: 444 + Math.sin(p * 3) * 15, y: 402 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // 5. KAI (Gold #e3bf65)
  // 0.0 - 2.0: fly in to (1115, 50)
  // 2.0 - 2.8: drag gold rail to (1244, 70)
  // 2.8 - 3.4: drop LinkedIn icon at (1129.5, 97)
  // 3.4 - 4.6: Option-drag duplicate to Hook 2 (1189.5, 97)
  // 4.6 - 5.0: swap to Behance icon
  let kai = { x: 720, y: -60, isIBeam: false, actionText: "" };
  if (elapsed < 2.0) {
    kai = {
      ...quadraticBezier({ x: 720, y: -60 }, { x: 900, y: 0 }, { x: 1115, y: 50 }, elapsed / 2.0),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 2.8 && state.railDrag) {
    kai = { x: state.railDrag.currentX, y: state.railDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.4) {
    kai = { x: 1149.5, y: 117, isIBeam: false, actionText: "Place" };
  } else if (elapsed < 4.6) {
    kai = { x: state.dupX + 20, y: 117, isIBeam: false, actionText: "Alt+Drag" };
  } else if (elapsed < 5.0) {
    kai = { x: 1209.5, y: 117, isIBeam: false, actionText: "Swap" };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 5.0) / (9.6 - 5.0);
    kai = { x: 1220 + Math.cos(p * 3) * 15, y: 117 + Math.sin(p * 3) * 10, isIBeam: false, actionText: "" };
  }

  // 6. DEV (Accent Violet #9d80fe)
  // 0.0 - 1.6: fly in to Nav links (570.5, 50)
  // 1.6 - 2.8: click & type nav links
  // 2.8 - 3.4: move to Heading (853.26, 215.69)
  // 3.4 - 5.2: type Heading ("Hey," and "I'm Kanak!")
  // 5.2 - 6.0: move to Tagline (933.26, 521.00) and drag box to (1213.74, 643.38)
  // 6.0 - 8.8: click & type Tagline character-by-character
  let dev = { x: 550, y: 920, isIBeam: false, actionText: "" };
  if (elapsed < 1.6) {
    dev = {
      ...quadraticBezier({ x: 550, y: 920 }, { x: 520, y: 300 }, { x: 570.5, y: 50 }, elapsed / 1.6),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 2.8) {
    const p = (elapsed - 1.6) / (2.8 - 1.6);
    dev = { x: 570.5 + p * 200, y: 50, isIBeam: true, actionText: "Type" };
  } else if (elapsed < 3.4) {
    const p = (elapsed - 2.8) / (3.4 - 2.8);
    dev = {
      ...quadraticBezier({ x: 770.5, y: 50 }, { x: 800, y: 130 }, { x: 853.26, y: 235 }, p),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 5.2) {
    const p = (elapsed - 3.4) / (5.2 - 3.4);
    dev = {
      x: p < 0.35 ? 853.26 + p * 130 : 853.26 + (p - 0.35) * 200,
      y: p < 0.35 ? 235 : 295,
      isIBeam: true,
      actionText: "Type",
    };
  } else if (elapsed < 6.0 && state.taglineDrag) {
    dev = { x: state.taglineDrag.currentX, y: state.taglineDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 8.8) {
    const p = (elapsed - 6.0) / (8.8 - 6.0);
    dev = {
      x: 961 + (p * 220) % 220,
      y: 546 + Math.floor(p * 4) * 20,
      isIBeam: true,
      actionText: "Type",
    };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 8.8) / (9.6 - 8.8);
    dev = { x: 1100 + Math.sin(p * 3) * 15, y: 560 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // Smooth Swarm & Complete Exit Phase (9.6s - 11.6s)
  // Cursors fly well past screen edges so no chips remain on screen!
  if (isSwarmPhase) {
    const swarmP = (elapsed - 9.6) / 2.0;
    const easeSwarm = easeInOut(Math.min(1, swarmP));

    kanak = {
      x: lerp(kanak.x, -250, easeSwarm),
      y: lerp(kanak.y, -80, easeSwarm),
      isIBeam: false,
      actionText: "",
    };
    robin = {
      x: lerp(robin.x, 1750, easeSwarm),
      y: lerp(robin.y, 800, easeSwarm),
      isIBeam: false,
      actionText: "",
    };
    alex = {
      x: lerp(alex.x, 1750, easeSwarm),
      y: lerp(alex.y, -120, easeSwarm),
      isIBeam: false,
      actionText: "",
    };
    sam = {
      x: lerp(sam.x, -250, easeSwarm),
      y: lerp(sam.y, 750, easeSwarm),
      isIBeam: false,
      actionText: "",
    };
    kai = {
      x: lerp(kai.x, 1250, easeSwarm),
      y: lerp(kai.y, -250, easeSwarm),
      isIBeam: false,
      actionText: "",
    };
    dev = {
      x: lerp(dev.x, 700, easeSwarm),
      y: lerp(dev.y, 1150, easeSwarm),
      isIBeam: false,
      actionText: "",
    };
  }

  return [
    { id: "kanak", name: "Kanak", color: PURPLE, ...kanak, opacity: cursorOpacity },
    { id: "robin", name: "Robin", color: DARK_PURPLE, ...robin, opacity: cursorOpacity },
    { id: "alex", name: "Alex", color: PINK, ...alex, opacity: cursorOpacity },
    { id: "sam", name: "Sam", color: GREEN, ...sam, opacity: cursorOpacity },
    { id: "kai", name: "Kai", color: GOLD, ...kai, opacity: cursorOpacity },
    { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...dev, opacity: cursorOpacity },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// MOBILE BUILD SCENE (Responsive Fluid Layout < 1280px)
// ─────────────────────────────────────────────────────────────────────────────

function MobileBuildScene({ elapsed }: { elapsed: number }) {
  const outlineOpacity =
    elapsed >= 8.8 ? Math.max(0, 1 - (elapsed - 8.8) / 0.8) : 1;

  // Mobile Element Timers
  // 1. Mobile Header (Kanak: 0.5s -> 1.5s)
  const mobileNavDrag = getDragState(elapsed, 0.5, 1.0, 16, 16, 358, 68);
  const showMobileNav = elapsed >= 1.5;

  // 2. Heading (Dev: 1.5s -> 3.2s)
  const mobileHeadingL1 = getTypingProgress(elapsed, 1.6, 0.6, "Hey,");
  const mobileHeadingL2 = getTypingProgress(elapsed, 2.3, 0.8, "I'm Kanak!");

  // 3. Product Designer pill (Alex: 3.0s -> 4.0s)
  const mobileProductDrag = getDragState(elapsed, 3.0, 1.0, 16, 140, 166, 180);
  const isMobileProductColor = elapsed >= 4.0;
  const mobileProductText = getTypingProgress(elapsed, 4.1, 0.8, "Product Designer");

  // 4. UI/UX Designer pill (Kanak: 3.8s -> 4.8s)
  const mobileUiuxDrag = getDragState(elapsed, 3.8, 1.0, 180, 140, 320, 180);
  const isMobileUiuxColor = elapsed >= 4.8;
  const mobileUiuxText = getTypingProgress(elapsed, 4.9, 0.8, "UI/UX Designer");

  // 5. Mobile Portrait Capsule (Kai: 4.6s -> 5.8s)
  const mobilePortraitDrag = getDragState(elapsed, 4.6, 1.2, 35, 200, 355, 620);
  const isMobileImageDropped = elapsed >= 6.4;

  // 6. Mobile Bio Card (Dev: 6.2s -> 8.4s)
  const mobileBioDrag = getDragState(elapsed, 6.2, 0.8, 16, 640, 366, 735);
  const bioFullText =
    "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
  const mobileBioText = getTypingProgress(elapsed, 7.0, 1.6, bioFullText);

  // 4 Mobile Cursors
  const cursors = getMobileCollaboratorCursors(elapsed, {
    navDrag: mobileNavDrag,
    productDrag: mobileProductDrag,
    uiuxDrag: mobileUiuxDrag,
    portraitDrag: mobilePortraitDrag,
    bioDrag: mobileBioDrag,
  });

  return (
    <div className="relative w-full h-full flex justify-center px-4 overflow-hidden">
      <div className="relative w-full max-w-[390px] h-[844px] shrink-0">
        <div
          className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
          style={{ opacity: outlineOpacity }}
        >
          {/* Mobile Header Bar */}
          {mobileNavDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] transition-all flex items-center px-4 justify-between"
              style={{
                left: mobileNavDrag.x,
                top: mobileNavDrag.y,
                width: mobileNavDrag.w,
                height: mobileNavDrag.h,
                borderRadius: "16px",
                backgroundColor: showMobileNav
                  ? "rgba(255, 255, 255, 0.95)"
                  : "rgba(236, 232, 250, 0.25)",
              }}
            >
              {mobileNavDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(mobileNavDrag.w)} × ${Math.round(mobileNavDrag.h)}`}
                  x={mobileNavDrag.w / 2}
                  y={mobileNavDrag.h + 4}
                />
              )}
              <CornerHandles />
              {showMobileNav && (
                <>
                  <img src="/assets/logo-nav-vectorized.svg" alt="" className="h-[22px]" />
                  <span className="font-['Architects_Daughter'] text-[13px] text-neutral-800">
                    Menu
                  </span>
                </>
              )}
            </div>
          )}

          {/* Mobile Heading */}
          {elapsed >= 1.5 && (
            <div className="absolute left-[16px] top-[76px] font-['Architects_Daughter'] text-[32px] leading-[40px] text-black capitalize">
              <p className="mb-0">
                {mobileHeadingL1.text}
                {mobileHeadingL1.isTyping && (
                  <span className="inline-block w-[2px] h-[0.9em] bg-[#8364fc] ml-1 animate-pulse" />
                )}
              </p>
              <p>
                {mobileHeadingL2.text}
                {mobileHeadingL2.isTyping && (
                  <span className="inline-block w-[2px] h-[0.9em] bg-[#8364fc] ml-1 animate-pulse" />
                )}
              </p>
            </div>
          )}

          {/* Mobile Product Designer Pill */}
          {mobileProductDrag && (
            <div
              className="absolute border-[1.5px] transition-all flex items-center justify-center"
              style={{
                left: mobileProductDrag.x,
                top: mobileProductDrag.y,
                width: mobileProductDrag.w,
                height: mobileProductDrag.h,
                borderRadius: "6px",
                backgroundColor: isMobileProductColor
                  ? "#ee3f64"
                  : "rgba(236, 232, 250, 0.4)",
                borderColor: isMobileProductColor ? "#ffffff" : "#ee3f64",
                borderWidth: isMobileProductColor ? "2.5px" : "1.5px",
              }}
            >
              <CornerHandles color={PINK} />
              {isMobileProductColor && (
                <span className="font-['Architects_Daughter'] text-[13px] text-white">
                  {mobileProductText.text}
                </span>
              )}
            </div>
          )}

          {/* Mobile UI/UX Designer Pill */}
          {mobileUiuxDrag && (
            <div
              className="absolute border-[1.5px] transition-all flex items-center justify-center"
              style={{
                left: mobileUiuxDrag.x,
                top: mobileUiuxDrag.y,
                width: mobileUiuxDrag.w,
                height: mobileUiuxDrag.h,
                borderRadius: "6px",
                backgroundColor: isMobileUiuxColor
                  ? "#8364fc"
                  : "rgba(236, 232, 250, 0.4)",
                borderColor: isMobileUiuxColor ? "#ffffff" : "#8364fc",
                borderWidth: isMobileUiuxColor ? "2.5px" : "1.5px",
              }}
            >
              <CornerHandles color={PURPLE} />
              {isMobileUiuxColor && (
                <span className="font-['Architects_Daughter'] text-[13px] text-white">
                  {mobileUiuxText.text}
                </span>
              )}
            </div>
          )}

          {/* Mobile Portrait Capsule */}
          {mobilePortraitDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] overflow-hidden transition-all duration-300"
              style={{
                left: mobilePortraitDrag.x,
                top: mobilePortraitDrag.y,
                width: mobilePortraitDrag.w,
                height: mobilePortraitDrag.h,
                borderRadius: "160px",
                backgroundColor: "rgba(236, 232, 250, 0.4)",
              }}
            >
              <CornerHandles />
              {!isMobileImageDropped && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-[#8364fc]/70">
                  <svg
                    className="w-12 h-12 opacity-60"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                </div>
              )}
              {isMobileImageDropped && (
                <img
                  src="/assets/des-ida-gner2.png"
                  alt=""
                  className="w-full h-full object-cover animate-drop-bounce"
                />
              )}
            </div>
          )}

          {/* Mobile Bio Card */}
          {mobileBioDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] p-3 bg-white/70"
              style={{
                left: mobileBioDrag.x,
                top: mobileBioDrag.y,
                width: mobileBioDrag.w,
                height: mobileBioDrag.h,
                borderRadius: "8px",
              }}
            >
              <CornerHandles />
              <p className="font-sans text-[13px] leading-[18px] text-neutral-700">
                {mobileBioText.text}
                {mobileBioText.isTyping && (
                  <span className="inline-block w-[1.5px] h-[12px] bg-[#8364fc] ml-0.5 animate-pulse" />
                )}
              </p>
            </div>
          )}
        </div>

        {/* Mobile Cursors */}
        {cursors.map((c) => (
          <CollaboratorCursorView key={c.id} {...c} />
        ))}
      </div>
    </div>
  );
}

function getMobileCollaboratorCursors(
  elapsed: number,
  state: {
    navDrag: DragBoxState | null;
    productDrag: DragBoxState | null;
    uiuxDrag: DragBoxState | null;
    portraitDrag: DragBoxState | null;
    bioDrag: DragBoxState | null;
  }
): CursorViewProps[] {
  const isSwarmPhase = elapsed >= 9.6;
  const cursorOpacity =
    elapsed >= 10.8 ? Math.max(0, 1 - (elapsed - 10.8) / 0.8) : 1;

  let kanak = { x: -40, y: 80, isIBeam: false, actionText: "" };
  if (elapsed < 0.5) {
    kanak = { x: -40, y: 80, isIBeam: false, actionText: "" };
  } else if (elapsed < 1.5 && state.navDrag) {
    kanak = { x: state.navDrag.currentX, y: state.navDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.8) {
    kanak = { x: 180, y: 140, isIBeam: false, actionText: "" };
  } else if (elapsed < 4.8 && state.uiuxDrag) {
    kanak = { x: state.uiuxDrag.currentX, y: state.uiuxDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (!isSwarmPhase) {
    kanak = { x: 250, y: 160, isIBeam: true, actionText: "Type" };
  }

  let alex = { x: 420, y: 60, isIBeam: false, actionText: "" };
  if (elapsed < 3.0) {
    alex = { x: 420, y: 60, isIBeam: false, actionText: "" };
  } else if (elapsed < 4.0 && state.productDrag) {
    alex = { x: state.productDrag.currentX, y: state.productDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (!isSwarmPhase) {
    alex = { x: 90, y: 160, isIBeam: true, actionText: "Type" };
  }

  let kai = { x: 200, y: -40, isIBeam: false, actionText: "" };
  if (elapsed < 4.6) {
    kai = { x: 200, y: -40, isIBeam: false, actionText: "" };
  } else if (elapsed < 5.8 && state.portraitDrag) {
    kai = { x: state.portraitDrag.currentX, y: state.portraitDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 6.4) {
    kai = { x: 195, y: 410, isIBeam: false, actionText: "Drop image" };
  } else if (!isSwarmPhase) {
    kai = { x: 240, y: 460, isIBeam: false, actionText: "" };
  }

  let dev = { x: -40, y: 500, isIBeam: false, actionText: "" };
  if (elapsed < 1.5) {
    dev = { x: -40, y: 500, isIBeam: false, actionText: "" };
  } else if (elapsed < 3.2) {
    dev = { x: 180, y: 100, isIBeam: true, actionText: "Type" };
  } else if (elapsed < 6.2) {
    dev = { x: 16, y: 640, isIBeam: false, actionText: "" };
  } else if (elapsed < 7.0 && state.bioDrag) {
    dev = { x: state.bioDrag.currentX, y: state.bioDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (!isSwarmPhase) {
    dev = { x: 200, y: 690, isIBeam: true, actionText: "Type" };
  }

  if (isSwarmPhase) {
    const p = (elapsed - 9.6) / 2.0;
    const ease = easeInOut(Math.min(1, p));
    kanak = { x: lerp(kanak.x, -100, ease), y: kanak.y, isIBeam: false, actionText: "" };
    alex = { x: lerp(alex.x, 500, ease), y: alex.y, isIBeam: false, actionText: "" };
    kai = { x: kai.x, y: lerp(kai.y, -100, ease), isIBeam: false, actionText: "" };
    dev = { x: lerp(dev.x, -100, ease), y: dev.y, isIBeam: false, actionText: "" };
  }

  return [
    { id: "kanak", name: "Kanak", color: PURPLE, ...kanak, opacity: cursorOpacity },
    { id: "alex", name: "Alex", color: PINK, ...alex, opacity: cursorOpacity },
    { id: "kai", name: "Kai", color: GOLD, ...kai, opacity: cursorOpacity },
    { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...dev, opacity: cursorOpacity },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// REUSABLE UI ELEMENTS: Corner Handles, Size Badges, Collaborator Cursors
// ─────────────────────────────────────────────────────────────────────────────

function CornerHandles({ color = PURPLE }: { color?: string }) {
  return (
    <>
      <div
        className="absolute -top-[3px] -left-[3px] w-[6px] h-[6px] bg-white border pointer-events-none"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -top-[3px] -right-[3px] w-[6px] h-[6px] bg-white border pointer-events-none"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -bottom-[3px] -left-[3px] w-[6px] h-[6px] bg-white border pointer-events-none"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -bottom-[3px] -right-[3px] w-[6px] h-[6px] bg-white border pointer-events-none"
        style={{ borderColor: color }}
      />
    </>
  );
}

function SizeBadge({
  text,
  x,
  y,
  color = PURPLE,
}: {
  text: string;
  x?: number;
  y?: number;
  color?: string;
}) {
  return (
    <div
      className="absolute pointer-events-none z-30 flex items-center px-1.5 py-0.5 rounded-[4px] text-white text-[10px] font-mono shadow-sm transition-opacity duration-200 whitespace-nowrap"
      style={{
        left: x !== undefined ? x : "50%",
        top: y !== undefined ? y : "100%",
        transform: x !== undefined ? "translate(-50%, 0)" : "translate(-50%, 4px)",
        backgroundColor: color,
      }}
    >
      {text}
    </div>
  );
}

function CollaboratorCursorView({
  name,
  color,
  x,
  y,
  isIBeam,
  actionText,
  opacity = 1,
}: CursorViewProps) {
  return (
    <div
      className="absolute pointer-events-none z-50 transition-opacity duration-200"
      style={{
        transform: `translate3d(${x}px, ${y}px, 0)`,
        willChange: "transform, opacity",
        opacity,
      }}
    >
      {/* Pointer Graphic */}
      {isIBeam ? (
        <div className="relative -top-2.5 -left-0.5 flex items-center">
          <div
            className="w-[2.5px] h-[18px] rounded-sm shadow-sm"
            style={{ backgroundColor: color }}
          />
        </div>
      ) : (
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          className="drop-shadow-sm"
        >
          <path
            d="M0.5 0.5L6.5 15.5L9.2 9.2L15.5 6.5L0.5 0.5Z"
            fill={color}
            stroke="#ffffff"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {/* Collaborator Name Tag: below and to the right, never covering text */}
      <div
        className="absolute left-3.5 top-3.5 flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] text-white text-[9.5px] font-medium tracking-tight shadow-sm whitespace-nowrap"
        style={{ backgroundColor: color }}
      >
        <span>{name}</span>
        {actionText && (
          <span className="text-[8px] uppercase font-mono opacity-85 pl-0.5 border-l border-white/40">
            {actionText}
          </span>
        )}
      </div>
    </div>
  );
}
