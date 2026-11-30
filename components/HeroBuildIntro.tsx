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

// Drag state calculator
interface DragBoxState {
  x: number;
  y: number;
  w: number;
  h: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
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
  return {
    x: x1,
    y: y1,
    w,
    h,
    currentX: x1 + w,
    currentY: y1 + h,
    isDragging: rawP < 1,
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
  badge?: string;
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

      await new Promise((r) => requestAnimationFrame(r));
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
      }, 16000);

      startTimeRef.current = performance.now();

      const loop = (now: number) => {
        if (isFinishedRef.current) return;
        const currentSec = (now - (startTimeRef.current || now)) / 1000;
        setElapsed(currentSec);

        // At 11.2s: hand off to active real DOM hero
        if (
          currentSec >= 11.2 &&
          !document.documentElement.classList.contains("hero-build-done")
        ) {
          document.documentElement.removeAttribute("data-hero-building");
          document.documentElement.classList.remove("hero-building");
          document.documentElement.classList.add("hero-build-done");
          markHeroBuildDone();
        }

        // At 15.0s: end overlay
        if (currentSec >= 15.0) {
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
// DESKTOP BUILD SCENE (Exact 1440px Centered Canvas)
// ─────────────────────────────────────────────────────────────────────────────

function DesktopBuildScene({ elapsed }: { elapsed: number }) {
  // Phase gates
  const isContentHandedOff = elapsed >= 11.2;
  const outlineOpacity =
    elapsed >= 10.0 ? Math.max(0, 1 - (elapsed - 10.0) / 1.2) : 1;

  // 1. NAV BAR DRAG (Kanak: 0.6s -> 1.7s)
  const navDrag = getDragState(elapsed, 0.6, 1.1, 176, 24, 1264, 82);
  const showNavPill = elapsed >= 1.7;
  const showLogo = elapsed >= 2.0;

  // Nav links typing (Dev: 1.8s -> 3.2s)
  const navLink1 = getTypingProgress(elapsed, 1.9, 0.3, "Work");
  const navLink2 = getTypingProgress(elapsed, 2.25, 0.3, "Resume");
  const navLink3 = getTypingProgress(elapsed, 2.6, 0.3, "About");
  const navLink4 = getTypingProgress(elapsed, 2.95, 0.3, "Contact");

  // 2. PORTRAIT CAPSULE DRAG (Robin: 0.8s -> 2.2s)
  // Left: 496, Top: 153, Width: 410, Height: 580
  const portraitDrag = getDragState(elapsed, 0.8, 1.4, 496, 153, 906, 733);
  const isPortraitRounded = elapsed >= 2.2;
  const showPortraitPlaceholderIcon = elapsed >= 2.2 && elapsed < 7.0;
  const isPortraitImageDropped = elapsed >= 7.0;

  // 3. GOLD RAIL DRAG (Kai: 2.2s -> 3.0s)
  // Left: 1096, Top: 36, Width: 70, Height: 14
  const railDrag = getDragState(elapsed, 2.2, 0.8, 1096, 36, 1166, 50);
  const showLinkedIn = elapsed >= 3.2;

  // LinkedIn Duplication to Behance (Kai Option-drag: 3.6s -> 4.5s)
  // Drags copy from x = 1104 to x = 1144 (distance = 12px gap)
  const isDuplicating = elapsed >= 3.6 && elapsed < 4.5;
  const dupProgress = isDuplicating ? easeOutCubic((elapsed - 3.6) / 0.9) : elapsed >= 4.5 ? 1 : 0;
  const dupX = lerp(1104, 1144, dupProgress);
  const showBehance = elapsed >= 4.5;

  // 4. INDIA TIME CARD DRAG (Sam: 1.5s -> 2.7s)
  // Left: 278, Top: 201, Width: 172.4, Height: 180
  const stampDrag = getDragState(elapsed, 1.5, 1.2, 278, 201, 450.4, 381);
  const isStampGreen = elapsed >= 2.7;
  const stampText1 = getTypingProgress(elapsed, 3.0, 0.5, "India");
  const stampTextTime = getTypingProgress(elapsed, 3.4, 0.5, "2:12 pm");
  const showHawaMahal = elapsed >= 4.4;
  const stampTextCity = getTypingProgress(elapsed, 4.8, 0.7, "Jaipur, Rajasthan");

  // 5. PRODUCT DESIGNER PILL DRAG (Alex: 2.4s -> 3.5s)
  // Left: 949.7, Top: 380, Width: 192.3, Height: 63.4
  const productDrag = getDragState(elapsed, 2.4, 1.1, 949.7, 380, 1142, 443.4);
  const isProductColor = elapsed >= 3.6;
  const productText = getTypingProgress(elapsed, 3.8, 1.2, "Product Designer");

  // 6. HEADING TYPING (Dev: 3.5s -> 5.8s)
  // Position: 853, 215.7
  const isHeadingActive = elapsed >= 3.5;
  const headingL1 = getTypingProgress(elapsed, 3.7, 0.7, "Hey,");
  const headingL2 = getTypingProgress(elapsed, 4.4, 1.2, "I'm Kanak !");

  // 7. UI/UX DESIGNER PILL DRAG (Kanak: 4.2s -> 5.2s)
  // Left: 280, Top: 521, Width: 182.2, Height: 59.4
  const uiuxDrag = getDragState(elapsed, 4.2, 1.0, 280, 521, 462.2, 580.4);
  const isUiuxColor = elapsed >= 5.3;
  const uiuxText = getTypingProgress(elapsed, 5.5, 1.2, "UI/UX Designer");

  // 8. TAGLINE BOX DRAG (Dev: 6.2s -> 7.2s)
  // Left: 934.5, Top: 487, Width: 280, Height: 122
  const taglineDrag = getDragState(elapsed, 6.2, 1.0, 934.5, 487, 1214.5, 609);
  const taglineFull =
    "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
  const taglineText = getTypingProgress(elapsed, 7.4, 2.2, taglineFull);

  // 9. PEN TOOL (Sam: 7.2s -> 7.7s)
  const showPenTool = elapsed >= 7.6;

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
      {/* 1440px Centered Canvas Container */}
      <div className="relative w-[1440px] h-[900px] shrink-0">
        {!isContentHandedOff && (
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
                  borderRadius: showNavPill ? "20px" : "4px",
                  backgroundColor: showNavPill
                    ? "rgba(255, 255, 255, 0.95)"
                    : "rgba(236, 232, 250, 0.25)",
                  boxShadow: showNavPill
                    ? "0px 4px 20px rgba(0, 0, 0, 0.08)"
                    : "none",
                }}
              >
                {navDrag.isDragging && (
                  <SizeBadge
                    text={`${Math.round(navDrag.w)} × ${Math.round(navDrag.h)}`}
                    x={navDrag.w}
                    y={navDrag.h + 8}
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
                {showNavPill && (
                  <div className="absolute left-[394.5px] top-[18px] flex items-center gap-[34px] font-['Architects_Daughter'] text-[15px] text-[#222]">
                    <span className="relative">
                      {navLink1.text}
                      {navLink1.isTyping && (
                        <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                      )}
                      {navLink1.text && !isContentHandedOff && (
                        <span className="absolute -inset-1 border border-[#8364fc]/40 rounded pointer-events-none" />
                      )}
                    </span>
                    <span className="relative">
                      {navLink2.text}
                      {navLink2.isTyping && (
                        <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                      )}
                      {navLink2.text && !isContentHandedOff && (
                        <span className="absolute -inset-1 border border-[#8364fc]/40 rounded pointer-events-none" />
                      )}
                    </span>
                    <span className="relative">
                      {navLink3.text}
                      {navLink3.isTyping && (
                        <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                      )}
                      {navLink3.text && !isContentHandedOff && (
                        <span className="absolute -inset-1 border border-[#8364fc]/40 rounded pointer-events-none" />
                      )}
                    </span>
                    <span className="relative">
                      {navLink4.text}
                      {navLink4.isTyping && (
                        <span className="inline-block w-[1.5px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                      )}
                      {navLink4.text && !isContentHandedOff && (
                        <span className="absolute -inset-1 border border-[#8364fc]/40 rounded pointer-events-none" />
                      )}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* ─── 2. PORTRAIT CAPSULE ─── */}
            {portraitDrag && (
              <div
                className="absolute border-[1.5px] border-[#8364fc] overflow-hidden transition-all duration-300"
                style={{
                  left: portraitDrag.x,
                  top: portraitDrag.y,
                  width: portraitDrag.w,
                  height: portraitDrag.h,
                  borderRadius: isPortraitRounded ? "229.67px" : "8px",
                  backgroundColor: "rgba(236, 232, 250, 0.4)",
                }}
              >
                {portraitDrag.isDragging && (
                  <SizeBadge
                    text={`${Math.round(portraitDrag.w)} × ${Math.round(portraitDrag.h)}`}
                    x={portraitDrag.w}
                    y={portraitDrag.h + 8}
                  />
                )}
                <CornerHandles />

                {/* Placeholder Image Icon & Label */}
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

            {/* ─── 3. GOLD RAIL & SOCIAL ICONS ─── */}
            {railDrag && (
              <div
                className="absolute border border-[#e3bf65] transition-all"
                style={{
                  left: railDrag.x,
                  top: railDrag.y,
                  width: railDrag.w,
                  height: railDrag.h,
                  borderRadius: "16px",
                  backgroundColor: "#e3bf65",
                  boxShadow: "0px 2px 8px rgba(0,0,0,0.12)",
                }}
              >
                {railDrag.isDragging && (
                  <SizeBadge
                    text={`${Math.round(railDrag.w)} × ${Math.round(railDrag.h)}`}
                    x={railDrag.w}
                    y={railDrag.h + 4}
                  />
                )}

                {/* Hanging cords */}
                <div className="absolute left-[16px] top-[14px] w-[1px] h-[16px] bg-[#222]" />
                <div className="absolute left-[56px] top-[14px] w-[1px] h-[16px] bg-[#222]" />
              </div>
            )}

            {/* LinkedIn Icon */}
            {showLinkedIn && (
              <div
                className="absolute left-[1104px] top-[60px] w-[36px] h-[36px] rounded-[10px] shadow-[0px_4px_8px_rgba(0,0,0,0.18)] overflow-hidden animate-drop-bounce"
              >
                <img
                  src="/assets/nav-linkedin.png"
                  alt="LinkedIn"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Duplication Guide Line (12px) */}
            {(isDuplicating || showBehance) && elapsed < 5.2 && (
              <div
                className="absolute left-[1132px] top-[74px] flex items-center pointer-events-none"
                style={{ width: "12px" }}
              >
                <div className="w-[1px] h-[8px] bg-[#ee3f64]" />
                <div className="flex-1 h-[1px] bg-[#ee3f64]" />
                <div className="w-[1px] h-[8px] bg-[#ee3f64]" />
                <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[9px] font-mono text-[#ee3f64] bg-white px-0.5 rounded border border-[#ee3f64]/40">
                  12px
                </span>
              </div>
            )}

            {/* Duplicated Behance Icon */}
            {isDuplicating && (
              <div
                className="absolute top-[60px] w-[36px] h-[36px] rounded-[10px] shadow-md border border-[#8364fc] overflow-hidden"
                style={{
                  left: dupX,
                }}
              >
                <img
                  src="/assets/nav-linkedin.png"
                  alt="LinkedIn copy"
                  className="w-full h-full object-cover opacity-80"
                />
              </div>
            )}
            {showBehance && (
              <div className="absolute left-[1144px] top-[60px] w-[36px] h-[36px] rounded-[10px] shadow-[0px_4px_8px_rgba(0,0,0,0.18)] overflow-hidden animate-drop-bounce">
                <img
                  src="/assets/nav-behance.png"
                  alt="Behance"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* ─── 4. INDIA TIME CARD ─── */}
            {stampDrag && (
              <div
                className="absolute border-[1.5px] border-[#8364fc] transition-all overflow-hidden"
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
                {stampDrag.isDragging && (
                  <SizeBadge
                    text={`${Math.round(stampDrag.w)} × ${Math.round(stampDrag.h)}`}
                    x={stampDrag.w}
                    y={stampDrag.h + 8}
                  />
                )}
                <CornerHandles />

                {/* Scalloped Stamp Background */}
                {isStampGreen && (
                  <img
                    src="/assets/union.svg"
                    alt=""
                    className="absolute inset-0 w-full h-full object-fill animate-drop-bounce"
                  />
                )}

                {/* Top Text: India / Time */}
                {isStampGreen && (
                  <div className="absolute top-[12px] left-[14px] right-[14px] flex justify-between font-['Architects_Daughter'] text-[13px] text-black">
                    <span>
                      {stampText1.text}
                      {stampText1.isTyping && (
                        <span className="inline-block w-[1px] h-[11px] bg-black ml-0.5 animate-pulse" />
                      )}
                    </span>
                    <span>
                      {stampTextTime.text}
                      {stampTextTime.isTyping && (
                        <span className="inline-block w-[1px] h-[11px] bg-black ml-0.5 animate-pulse" />
                      )}
                    </span>
                  </div>
                )}

                {/* Hawa Mahal Photo */}
                {showHawaMahal && (
                  <div className="absolute left-1/2 -translate-x-1/2 top-[32px] w-[100px] h-[95px] flex items-center justify-center">
                    <img
                      src="/assets/hawa-mahal.png"
                      alt=""
                      className="w-full h-full object-contain animate-drop-bounce"
                    />
                  </div>
                )}

                {/* Bottom Text: Jaipur, Rajasthan */}
                {isStampGreen && (
                  <div className="absolute bottom-[10px] left-0 right-0 text-center font-['Architects_Daughter'] text-[12px] text-black">
                    {stampTextCity.text}
                    {stampTextCity.isTyping && (
                      <span className="inline-block w-[1px] h-[11px] bg-black ml-0.5 animate-pulse" />
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Pen Tool Dropped */}
            {showPenTool && (
              <div className="absolute left-[433px] top-[368px] w-[75px] h-[75px] rotate-[-30deg] pointer-events-none animate-drop-bounce">
                <img
                  src="/assets/pen-tool.png"
                  alt=""
                  className="w-full h-full object-contain"
                />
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
                {productDrag.isDragging && (
                  <SizeBadge
                    text={`${Math.round(productDrag.w)} × ${Math.round(productDrag.h)}`}
                    x={productDrag.w}
                    y={productDrag.h + 8}
                    color={PINK}
                  />
                )}
                <CornerHandles color={PINK} />

                {isProductColor && (
                  <span className="font-['Architects_Daughter'] text-[18px] text-white capitalize select-none">
                    {productText.text}
                    {productText.isTyping && (
                      <span className="inline-block w-[2px] h-[16px] bg-white ml-0.5 animate-pulse" />
                    )}
                  </span>
                )}
              </div>
            )}

            {/* ─── 6. HEADING (HEY, I'M KANAK !) ─── */}
            {isHeadingActive && (
              <div
                className="absolute left-[853px] top-[215.7px] font-['Architects_Daughter'] text-[44.96px] leading-[59.53px] text-black capitalize select-none"
                style={{ width: "265.57px" }}
              >
                {/* Dynamic Selection outline around text */}
                {!isContentHandedOff && (
                  <div className="absolute -inset-2 border border-[#8364fc]/60 rounded pointer-events-none">
                    <CornerHandles />
                    <SizeBadge text="266 × 120" x={266} y={120 + 8} />
                  </div>
                )}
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
                  borderRadius: "7.2px",
                  backgroundColor: isUiuxColor
                    ? "#8364fc"
                    : "rgba(236, 232, 250, 0.4)",
                  borderColor: isUiuxColor ? "#ffffff" : "#8364fc",
                  borderWidth: isUiuxColor ? "3.6px" : "1.5px",
                  boxShadow: isUiuxColor
                    ? "0px 2.88px 7.2px rgba(0,0,0,0.25)"
                    : "none",
                }}
              >
                {uiuxDrag.isDragging && (
                  <SizeBadge
                    text={`${Math.round(uiuxDrag.w)} × ${Math.round(uiuxDrag.h)}`}
                    x={uiuxDrag.w}
                    y={uiuxDrag.h + 8}
                  />
                )}
                <CornerHandles />

                {isUiuxColor && (
                  <span className="font-['Architects_Daughter'] text-[18px] text-white capitalize select-none">
                    {uiuxText.text}
                    {uiuxText.isTyping && (
                      <span className="inline-block w-[2px] h-[16px] bg-white ml-0.5 animate-pulse" />
                    )}
                  </span>
                )}
              </div>
            )}

            {/* ─── 8. TAGLINE BOX ─── */}
            {taglineDrag && (
              <div
                className="absolute border-[1.5px] border-[#8364fc] transition-all p-4 bg-white/70"
                style={{
                  left: taglineDrag.x,
                  top: taglineDrag.y,
                  width: taglineDrag.w,
                  height: taglineDrag.h,
                  borderRadius: "8px",
                }}
              >
                {taglineDrag.isDragging && (
                  <SizeBadge
                    text={`${Math.round(taglineDrag.w)} × ${Math.round(taglineDrag.h)}`}
                    x={taglineDrag.w}
                    y={taglineDrag.h + 8}
                  />
                )}
                <CornerHandles />

                <p className="font-sans text-[15px] leading-[22px] text-neutral-700 select-none">
                  {taglineText.text}
                  {taglineText.isTyping && (
                    <span className="inline-block w-[2px] h-[14px] bg-[#8364fc] ml-0.5 animate-pulse" />
                  )}
                </p>
              </div>
            )}
          </div>
        )}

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
  const isSwarmPhase = elapsed >= 11.2;

  // 1. KANAK (Purple #8364fc)
  // 0.0 - 0.6: fly in to (176, 24)
  // 0.6 - 1.7: drag nav bar to (1264, 82)
  // 1.7 - 4.2: move to (280, 521)
  // 4.2 - 5.2: drag UI/UX pill to (462.2, 580.4)
  // 5.2 - 6.7: click & type inside pill
  // 6.7 - 11.2: inspect / drift
  let kanak = { x: -60, y: 70, isIBeam: false, actionText: "" };
  if (elapsed < 0.6) {
    kanak = { ...quadraticBezier({ x: -60, y: 70 }, { x: 80, y: 30 }, { x: 176, y: 24 }, elapsed / 0.6), isIBeam: false, actionText: "" };
  } else if (elapsed < 1.7 && state.navDrag) {
    kanak = { x: state.navDrag.currentX, y: state.navDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 4.2) {
    const p = (elapsed - 1.7) / (4.2 - 1.7);
    kanak = { ...quadraticBezier({ x: 1264, y: 82 }, { x: 600, y: 350 }, { x: 280, y: 521 }, p), isIBeam: false, actionText: "" };
  } else if (elapsed < 5.2 && state.uiuxDrag) {
    kanak = { x: state.uiuxDrag.currentX, y: state.uiuxDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 6.7) {
    kanak = { x: 371, y: 550, isIBeam: true, actionText: "Type" };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 6.7) / (11.2 - 6.7);
    kanak = { x: 371 + Math.sin(p * 4) * 20, y: 550 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // 2. ROBIN (Dark Purple #4a3f7a)
  // 0.0 - 0.8: fly in to (496, 153)
  // 0.8 - 2.2: drag portrait box to (906, 733)
  // 2.2 - 6.4: pause / drift near edge
  // 6.4 - 7.0: pick up image file and drop at (701, 443)
  // 7.0 - 11.2: drift
  let robin = { x: 1500, y: 620, isIBeam: false, actionText: "" };
  if (elapsed < 0.8) {
    robin = { ...quadraticBezier({ x: 1500, y: 620 }, { x: 800, y: 300 }, { x: 496, y: 153 }, elapsed / 0.8), isIBeam: false, actionText: "" };
  } else if (elapsed < 2.2 && state.portraitDrag) {
    robin = { x: state.portraitDrag.currentX, y: state.portraitDrag.currentY, isIBeam: false, actionText: "Drag" };
  } else if (elapsed < 6.4) {
    const p = (elapsed - 2.2) / (6.4 - 2.2);
    robin = { x: 906 + Math.cos(p * 4) * 30, y: 733 - p * 100, isIBeam: false, actionText: "" };
  } else if (elapsed < 7.2) {
    const p = (elapsed - 6.4) / (7.2 - 6.4);
    robin = { ...quadraticBezier({ x: 936, y: 633 }, { x: 820, y: 500 }, { x: 701, y: 443 }, p), isIBeam: false, actionText: "Drop image" };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 7.2) / (11.2 - 7.2);
    robin = { x: 701 + Math.sin(p * 3) * 25, y: 443 + Math.cos(p * 3) * 20, isIBeam: false, actionText: "" };
  }

  // 3. ALEX (Pink #ee3f64)
  // 0.0 - 2.4: fly in to (949.7, 380)
  // 2.4 - 3.5: drag Product Designer pill to (1142, 443.4)
  // 3.5 - 5.0: click & type inside pill
  // 5.0 - 11.2: drift near heading
  let alex = { x: 1500, y: 50, isIBeam: false, actionText: "" };
  if (elapsed < 2.4) {
    alex = { ...quadraticBezier({ x: 1500, y: 50 }, { x: 1200, y: 200 }, { x: 949.7, y: 380 }, elapsed / 2.4), isIBeam: false, actionText: "" };
  } else if (elapsed < 3.5 && state.productDrag) {
    alex = { x: state.productDrag.currentX, y: state.productDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 5.0) {
    alex = { x: 1045, y: 411, isIBeam: true, actionText: "Type" };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 5.0) / (11.2 - 5.0);
    alex = { x: 1045 + Math.cos(p * 4) * 25, y: 411 - p * 50, isIBeam: false, actionText: "" };
  }

  // 4. SAM (Green #1fad4e)
  // 0.0 - 1.5: fly in to (278, 201)
  // 1.5 - 2.7: drag India stamp to (450.4, 381)
  // 2.7 - 4.4: click & type "India" & "2:12 pm"
  // 4.4 - 5.2: drop Hawa Mahal photo
  // 5.2 - 6.2: type "Jaipur, Rajasthan"
  // 6.2 - 7.6: move to (433, 368) and drop Pen Tool
  let sam = { x: -60, y: 480, isIBeam: false, actionText: "" };
  if (elapsed < 1.5) {
    sam = { ...quadraticBezier({ x: -60, y: 480 }, { x: 100, y: 300 }, { x: 278, y: 201 }, elapsed / 1.5), isIBeam: false, actionText: "" };
  } else if (elapsed < 2.7 && state.stampDrag) {
    sam = { x: state.stampDrag.currentX, y: state.stampDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 4.4) {
    sam = { x: 364, y: 215, isIBeam: true, actionText: "Type" };
  } else if (elapsed < 5.2) {
    sam = { x: 364, y: 270, isIBeam: false, actionText: "Place" };
  } else if (elapsed < 6.2) {
    sam = { x: 364, y: 365, isIBeam: true, actionText: "Type" };
  } else if (elapsed < 7.6) {
    const p = (elapsed - 6.2) / (7.6 - 6.2);
    sam = { ...quadraticBezier({ x: 364, y: 365 }, { x: 400, y: 380 }, { x: 433, y: 368 }, p), isIBeam: false, actionText: "Drop pen" };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 7.6) / (11.2 - 7.6);
    sam = { x: 433 + Math.sin(p * 3) * 15, y: 368 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // 5. KAI (Gold #e3bf65)
  // 0.0 - 2.2: fly in to (1096, 36)
  // 2.2 - 3.0: drag gold rail to (1166, 50)
  // 3.0 - 3.6: drop LinkedIn icon at (1104, 62)
  // 3.6 - 4.5: Option-drag duplicate to (1144, 62)
  // 4.5 - 11.2: drift near rail
  let kai = { x: 720, y: -60, isIBeam: false, actionText: "" };
  if (elapsed < 2.2) {
    kai = { ...quadraticBezier({ x: 720, y: -60 }, { x: 900, y: 0 }, { x: 1096, y: 36 }, elapsed / 2.2), isIBeam: false, actionText: "" };
  } else if (elapsed < 3.0 && state.railDrag) {
    kai = { x: state.railDrag.currentX, y: state.railDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.6) {
    kai = { x: 1118, y: 76, isIBeam: false, actionText: "Place" };
  } else if (elapsed < 4.5) {
    kai = { x: state.dupX + 14, y: 76, isIBeam: false, actionText: "Alt+Drag" };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 4.5) / (11.2 - 4.5);
    kai = { x: 1158 + Math.cos(p * 3) * 20, y: 76 + Math.sin(p * 3) * 10, isIBeam: false, actionText: "" };
  }

  // 6. DEV (Accent Violet #9d80fe)
  // 0.0 - 1.8: fly in to Nav links (450, 42)
  // 1.8 - 3.2: click & type nav links
  // 3.2 - 3.6: move to Heading (853, 215.7)
  // 3.6 - 5.8: type Heading character-by-character
  // 5.8 - 6.2: move to Tagline (934.5, 487)
  // 6.2 - 7.2: drag Tagline box to (1214.5, 609)
  // 7.2 - 9.6: click & type Tagline character-by-character
  let dev = { x: 550, y: 920, isIBeam: false, actionText: "" };
  if (elapsed < 1.8) {
    dev = { ...quadraticBezier({ x: 550, y: 920 }, { x: 500, y: 300 }, { x: 450, y: 42 }, elapsed / 1.8), isIBeam: false, actionText: "" };
  } else if (elapsed < 3.2) {
    const p = (elapsed - 1.8) / (3.2 - 1.8);
    dev = { x: 450 + p * 200, y: 42, isIBeam: true, actionText: "Type" };
  } else if (elapsed < 3.6) {
    const p = (elapsed - 3.2) / (3.6 - 3.2);
    dev = { ...quadraticBezier({ x: 650, y: 42 }, { x: 750, y: 120 }, { x: 860, y: 235 }, p), isIBeam: false, actionText: "" };
  } else if (elapsed < 5.8) {
    // Follows the typed text cursor position
    const p = (elapsed - 3.6) / (5.8 - 3.6);
    dev = {
      x: p < 0.35 ? 853 + p * 150 : 853 + (p - 0.35) * 200,
      y: p < 0.35 ? 235 : 295,
      isIBeam: true,
      actionText: "Type",
    };
  } else if (elapsed < 6.2) {
    const p = (elapsed - 5.8) / (6.2 - 5.8);
    dev = { ...quadraticBezier({ x: 1050, y: 295 }, { x: 980, y: 400 }, { x: 934.5, y: 487 }, p), isIBeam: false, actionText: "" };
  } else if (elapsed < 7.2 && state.taglineDrag) {
    dev = { x: state.taglineDrag.currentX, y: state.taglineDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 9.6) {
    const p = (elapsed - 7.2) / (9.6 - 7.2);
    dev = {
      x: 950 + (p * 220) % 220,
      y: 510 + Math.floor(p * 4) * 22,
      isIBeam: true,
      actionText: "Type",
    };
  } else if (!isSwarmPhase) {
    const p = (elapsed - 9.6) / (11.2 - 9.6);
    dev = { x: 1100 + Math.sin(p * 3) * 15, y: 550 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // Swarm & Exit Phase (11.2s - 15.0s)
  if (isSwarmPhase) {
    const swarmP = (elapsed - 11.2) / 3.8;
    const easeSwarm = easeInOut(Math.min(1, swarmP));

    kanak = {
      x: lerp(kanak.x, -120, easeSwarm),
      y: lerp(kanak.y, 40, easeSwarm) + Math.sin(swarmP * 12) * 25,
      isIBeam: false,
      actionText: "",
    };
    robin = {
      x: lerp(robin.x, 1550, easeSwarm),
      y: lerp(robin.y, 750, easeSwarm) + Math.cos(swarmP * 10) * 30,
      isIBeam: false,
      actionText: "",
    };
    alex = {
      x: lerp(alex.x, 1550, easeSwarm),
      y: lerp(alex.y, -60, easeSwarm) + Math.sin(swarmP * 14) * 20,
      isIBeam: false,
      actionText: "",
    };
    sam = {
      x: lerp(sam.x, -120, easeSwarm),
      y: lerp(sam.y, 650, easeSwarm) + Math.cos(swarmP * 12) * 25,
      isIBeam: false,
      actionText: "",
    };
    kai = {
      x: lerp(kai.x, 800, easeSwarm),
      y: lerp(kai.y, -100, easeSwarm) + Math.sin(swarmP * 8) * 20,
      isIBeam: false,
      actionText: "",
    };
    dev = {
      x: lerp(dev.x, 700, easeSwarm),
      y: lerp(dev.y, 1000, easeSwarm) + Math.cos(swarmP * 10) * 25,
      isIBeam: false,
      actionText: "",
    };
  }

  return [
    { id: "kanak", name: "Kanak", color: PURPLE, ...kanak },
    { id: "robin", name: "Robin", color: DARK_PURPLE, ...robin },
    { id: "alex", name: "Alex", color: PINK, ...alex },
    { id: "sam", name: "Sam", color: GREEN, ...sam },
    { id: "kai", name: "Kai", color: GOLD, ...kai },
    { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...dev },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// MOBILE BUILD SCENE (Responsive Fluid Layout < 1280px)
// ─────────────────────────────────────────────────────────────────────────────

function MobileBuildScene({ elapsed }: { elapsed: number }) {
  const isContentHandedOff = elapsed >= 11.2;
  const outlineOpacity =
    elapsed >= 10.0 ? Math.max(0, 1 - (elapsed - 10.0) / 1.2) : 1;

  // Mobile Element Timers
  // 1. Mobile Header (Kanak: 0.6s -> 1.6s)
  const mobileNavDrag = getDragState(elapsed, 0.6, 1.0, 16, 16, 358, 68);
  const showMobileNav = elapsed >= 1.6;

  // 2. Heading (Dev: 1.6s -> 3.4s)
  const mobileHeadingL1 = getTypingProgress(elapsed, 1.8, 0.6, "Hey,");
  const mobileHeadingL2 = getTypingProgress(elapsed, 2.4, 0.9, "I'm Kanak !");

  // 3. Product Designer pill (Alex: 3.2s -> 4.2s)
  const mobileProductDrag = getDragState(elapsed, 3.2, 1.0, 16, 140, 166, 180);
  const isMobileProductColor = elapsed >= 4.2;
  const mobileProductText = getTypingProgress(elapsed, 4.3, 0.9, "Product Designer");

  // 4. UI/UX Designer pill (Kanak: 4.0s -> 5.0s)
  const mobileUiuxDrag = getDragState(elapsed, 4.0, 1.0, 180, 140, 320, 180);
  const isMobileUiuxColor = elapsed >= 5.0;
  const mobileUiuxText = getTypingProgress(elapsed, 5.1, 0.9, "UI/UX Designer");

  // 5. Mobile Portrait Capsule (Kai: 4.8s -> 6.2s)
  const mobilePortraitDrag = getDragState(elapsed, 4.8, 1.4, 35, 200, 355, 620);
  const isMobilePortraitRounded = elapsed >= 6.2;
  const isMobileImageDropped = elapsed >= 6.8;

  // 6. Mobile Bio Card (Dev: 7.2s -> 8.2s)
  const mobileBioDrag = getDragState(elapsed, 7.2, 1.0, 16, 640, 366, 735);
  const bioFullText =
    "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
  const mobileBioText = getTypingProgress(elapsed, 8.2, 1.6, bioFullText);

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
        {!isContentHandedOff && (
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
                  borderRadius: showMobileNav ? "16px" : "4px",
                  backgroundColor: showMobileNav
                    ? "rgba(255, 255, 255, 0.95)"
                    : "rgba(236, 232, 250, 0.25)",
                }}
              >
                {mobileNavDrag.isDragging && (
                  <SizeBadge
                    text={`${Math.round(mobileNavDrag.w)} × ${Math.round(mobileNavDrag.h)}`}
                    x={mobileNavDrag.w}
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
            {elapsed >= 1.6 && (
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
                  borderRadius: isMobilePortraitRounded ? "160px" : "8px",
                  backgroundColor: "rgba(236, 232, 250, 0.4)",
                }}
              >
                <CornerHandles />
                {!isMobileImageDropped && isMobilePortraitRounded && (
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
        )}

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
  const isSwarmPhase = elapsed >= 11.2;

  let kanak = { x: -40, y: 80, isIBeam: false, actionText: "" };
  if (elapsed < 0.6) {
    kanak = { x: -40, y: 80, isIBeam: false, actionText: "" };
  } else if (elapsed < 1.6 && state.navDrag) {
    kanak = { x: state.navDrag.currentX, y: state.navDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 4.0) {
    kanak = { x: 180, y: 140, isIBeam: false, actionText: "" };
  } else if (elapsed < 5.0 && state.uiuxDrag) {
    kanak = { x: state.uiuxDrag.currentX, y: state.uiuxDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (!isSwarmPhase) {
    kanak = { x: 250, y: 160, isIBeam: true, actionText: "Type" };
  }

  let alex = { x: 420, y: 60, isIBeam: false, actionText: "" };
  if (elapsed < 3.2) {
    alex = { x: 420, y: 60, isIBeam: false, actionText: "" };
  } else if (elapsed < 4.2 && state.productDrag) {
    alex = { x: state.productDrag.currentX, y: state.productDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (!isSwarmPhase) {
    alex = { x: 90, y: 160, isIBeam: true, actionText: "Type" };
  }

  let kai = { x: 200, y: -40, isIBeam: false, actionText: "" };
  if (elapsed < 4.8) {
    kai = { x: 200, y: -40, isIBeam: false, actionText: "" };
  } else if (elapsed < 6.2 && state.portraitDrag) {
    kai = { x: state.portraitDrag.currentX, y: state.portraitDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 7.0) {
    kai = { x: 195, y: 410, isIBeam: false, actionText: "Drop image" };
  } else if (!isSwarmPhase) {
    kai = { x: 240, y: 460, isIBeam: false, actionText: "" };
  }

  let dev = { x: -40, y: 500, isIBeam: false, actionText: "" };
  if (elapsed < 1.6) {
    dev = { x: -40, y: 500, isIBeam: false, actionText: "" };
  } else if (elapsed < 3.4) {
    dev = { x: 180, y: 100, isIBeam: true, actionText: "Type" };
  } else if (elapsed < 7.2) {
    dev = { x: 16, y: 640, isIBeam: false, actionText: "" };
  } else if (elapsed < 8.2 && state.bioDrag) {
    dev = { x: state.bioDrag.currentX, y: state.bioDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (!isSwarmPhase) {
    dev = { x: 200, y: 690, isIBeam: true, actionText: "Type" };
  }

  if (isSwarmPhase) {
    const p = (elapsed - 11.2) / 3.8;
    const ease = easeInOut(Math.min(1, p));
    kanak = { x: lerp(kanak.x, -80, ease), y: kanak.y, isIBeam: false, actionText: "" };
    alex = { x: lerp(alex.x, 480, ease), y: alex.y, isIBeam: false, actionText: "" };
    kai = { x: kai.x, y: lerp(kai.y, -80, ease), isIBeam: false, actionText: "" };
    dev = { x: lerp(dev.x, -80, ease), y: dev.y, isIBeam: false, actionText: "" };
  }

  return [
    { id: "kanak", name: "Kanak", color: PURPLE, ...kanak },
    { id: "alex", name: "Alex", color: PINK, ...alex },
    { id: "kai", name: "Kai", color: GOLD, ...kai },
    { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...dev },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// REUSABLE UI ELEMENTS: Selection Handles, Size Badges, Collaborator Cursors
// ─────────────────────────────────────────────────────────────────────────────

function CornerHandles({ color = PURPLE }: { color?: string }) {
  return (
    <>
      <div
        className="absolute -top-[3.5px] -left-[3.5px] w-[7px] h-[7px] bg-white border pointer-events-none"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -top-[3.5px] -right-[3.5px] w-[7px] h-[7px] bg-white border pointer-events-none"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -bottom-[3.5px] -left-[3.5px] w-[7px] h-[7px] bg-white border pointer-events-none"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -bottom-[3.5px] -right-[3.5px] w-[7px] h-[7px] bg-white border pointer-events-none"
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
      className="absolute pointer-events-none z-30 flex items-center px-1.5 py-0.5 rounded-[3px] text-white text-[9.5px] font-mono shadow-sm transition-all whitespace-nowrap"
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
}: CursorViewProps) {
  return (
    <div
      className="absolute pointer-events-none z-50 transition-transform duration-75 ease-out"
      style={{
        transform: `translate3d(${x}px, ${y}px, 0)`,
        willChange: "transform",
      }}
    >
      {/* Pointer Graphic */}
      {isIBeam ? (
        // Text I-Beam Cursor
        <div className="relative -top-2 -left-1 flex items-center">
          <div
            className="w-[3px] h-[18px] rounded-sm shadow-sm"
            style={{ backgroundColor: color }}
          />
        </div>
      ) : (
        // Standard Figma Collaborator Arrow Pointer
        <svg
          width="18"
          height="18"
          viewBox="0 0 16 16"
          fill="none"
          className="drop-shadow-md"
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

      {/* Collaborator Name Tag */}
      <div
        className="absolute left-3 top-3.5 flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] text-white text-[10.5px] font-medium tracking-tight shadow-md whitespace-nowrap"
        style={{ backgroundColor: color }}
      >
        <span>{name}</span>
        {actionText && (
          <span className="text-[8.5px] uppercase font-mono opacity-80 pl-0.5 border-l border-white/40">
            {actionText}
          </span>
        )}
      </div>
    </div>
  );
}
