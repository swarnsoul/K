"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { onSplashDone, markHeroBuildDone } from "@/lib/splashSignal";
import { HeroAudioSynthesizer } from "@/lib/heroAudio";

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

// Catmull-Rom spline interpolation for smooth curved flight paths
function catmullRom(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number
) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function evalSpline(pts: { x: number; y: number }[], u: number) {
  const numSegments = pts.length - 3;
  const clampedU = Math.max(0, Math.min(0.9999, u));
  const scaled = clampedU * numSegments;
  const seg = Math.floor(scaled);
  const localT = scaled - seg;
  return catmullRom(pts[seg], pts[seg + 1], pts[seg + 2], pts[seg + 3], localT);
}

function getIndiaTime(): string {
  try {
    return new Date()
      .toLocaleTimeString("en-US", {
        timeZone: "Asia/Kolkata",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
      .toLowerCase();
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

interface CursorTrailPoint {
  x: number;
  y: number;
  opacity: number;
  size: number;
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
  tagScale?: number;
  rotation?: number;
  trail?: CursorTrailPoint[];
}

export default function HeroBuildIntro() {
  const [active, setActive] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const isFinishedRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  // Audio synthesizer
  const audioRef = useRef<HeroAudioSynthesizer | null>(null);
  const firedEventsRef = useRef<Set<string>>(new Set());
  const prevCharCountsRef = useRef<Record<string, number>>({});

  const finish = useCallback(() => {
    if (isFinishedRef.current) return;
    isFinishedRef.current = true;

    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    // Stop all synthesized sounds cleanly
    audioRef.current?.stop();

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

      // Initialize Web Audio API synthesizer only after splash is completed
      const synth = new HeroAudioSynthesizer();
      synth.init();
      audioRef.current = synth;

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
      }, 17000);

      startTimeRef.current = performance.now();

      const liveIndiaTime = getIndiaTime();
      const taglineFull =
        "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
      const bioFullText =
        "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";

      const loop = (now: number) => {
        if (isFinishedRef.current) return;
        const currentSec = (now - (startTimeRef.current || now)) / 1000;
        setElapsed(currentSec);
        if (typeof window !== "undefined") {
          (window as unknown as { __heroElapsed?: number }).__heroElapsed = currentSec;
        }

        // 1. Synchronize Web Audio Events (zero separate timers)
        const currentIsDesktop = window.innerWidth >= 1280;

        // Character typing tick sounds
        const typingFields = currentIsDesktop
          ? [
              { key: "nav1", text: "Work", tStart: 1.6, tDur: 0.25 },
              { key: "nav2", text: "Resume", tStart: 1.9, tDur: 0.25 },
              { key: "nav3", text: "About", tStart: 2.2, tDur: 0.25 },
              { key: "nav4", text: "Contact", tStart: 2.5, tDur: 0.25 },
              { key: "stamp1", text: "India", tStart: 3.0, tDur: 0.4 },
              { key: "stampTime", text: liveIndiaTime, tStart: 3.4, tDur: 0.4 },
              { key: "head1", text: "Hey,", tStart: 3.5, tDur: 0.6 },
              { key: "head2", text: "I'm Kanak!", tStart: 4.2, tDur: 0.9 },
              { key: "prod", text: "Product Designer", tStart: 3.6, tDur: 1.1 },
              { key: "stampCity", text: "Jaipur, Rajasthan", tStart: 4.8, tDur: 0.6 },
              { key: "uiux", text: "UI/UX Designer", tStart: 4.9, tDur: 1.0 },
              { key: "tagline", text: taglineFull, tStart: 6.2, tDur: 2.6 },
            ]
          : [
              { key: "mHead1", text: "Hey,", tStart: 1.6, tDur: 0.6 },
              { key: "mHead2", text: "I'm Kanak!", tStart: 2.3, tDur: 0.8 },
              { key: "mProd", text: "Product Designer", tStart: 4.1, tDur: 0.8 },
              { key: "mUiux", text: "UI/UX Designer", tStart: 4.9, tDur: 0.8 },
              { key: "mBio", text: bioFullText, tStart: 7.0, tDur: 1.6 },
            ];

        typingFields.forEach(({ key, text, tStart, tDur }) => {
          if (currentSec >= tStart && currentSec <= tStart + tDur + 0.15) {
            const rawP = Math.min(1, Math.max(0, (currentSec - tStart) / tDur));
            const currentCount = Math.floor(rawP * text.length);
            const prevCount = prevCharCountsRef.current[key] || 0;
            if (currentCount > prevCount) {
              for (let i = prevCount; i < currentCount; i++) {
                const char = text[i];
                audioRef.current?.playTypingTick(char === " ");
              }
              prevCharCountsRef.current[key] = currentCount;
            }
          }
        });

        // Discrete synthesized sound milestones
        const timelineAudioEvents: { id: string; time: number; fn: () => void }[] = currentIsDesktop
          ? [
              { id: "arrive", time: 0.1, fn: () => audioRef.current?.playCursorsArriving() },
              { id: "nav_down", time: 0.5, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "portrait_down", time: 0.7, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "nav_up", time: 1.5, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playClack(); } },
              { id: "stamp_down", time: 1.8, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "portrait_up", time: 2.0, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "rail_down", time: 2.0, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "product_down", time: 2.4, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "stamp_up", time: 2.8, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "rail_up", time: 2.8, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playClack(); } },
              { id: "linkedin_drop", time: 3.0, fn: () => audioRef.current?.playClack() },
              { id: "product_up", time: 3.4, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "dup_swish", time: 3.8, fn: () => { audioRef.current?.playDuplicateSwish(); audioRef.current?.playBoxMouseDown(); } },
              { id: "hawamahal_drop", time: 4.4, fn: () => audioRef.current?.playClack() },
              { id: "dup_up", time: 4.6, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "uiux_pop", time: 4.7, fn: () => audioRef.current?.playColorPop() },
              { id: "behance_drop", time: 4.9, fn: () => audioRef.current?.playClack() },
              { id: "tagline_down", time: 5.3, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "tagline_up", time: 6.1, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "portrait_img_drop", time: 6.6, fn: () => audioRef.current?.playImageDrop() },
              { id: "pen_drop", time: 7.0, fn: () => audioRef.current?.playClack() },
              { id: "outlines_fade", time: 8.8, fn: () => audioRef.current?.playAirySwoosh() },
              { id: "flock_swell", time: 9.6, fn: () => { audioRef.current?.playFlockSwell(); audioRef.current?.startFlockShimmer(); } },
              { id: "flock_stop_shimmer", time: 12.2, fn: () => audioRef.current?.stopFlockShimmer() },
              { id: "flock_exit_pop", time: 12.6, fn: () => audioRef.current?.playExitPop() },
            ]
          : [
              { id: "m_arrive", time: 0.1, fn: () => audioRef.current?.playCursorsArriving() },
              { id: "m_nav_down", time: 0.5, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_nav_up", time: 1.5, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playClack(); } },
              { id: "m_prod_down", time: 3.0, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_prod_up", time: 4.0, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "m_uiux_down", time: 3.8, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_uiux_up", time: 4.8, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "m_portrait_down", time: 4.6, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_portrait_up", time: 5.8, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "m_portrait_drop", time: 6.4, fn: () => audioRef.current?.playImageDrop() },
              { id: "m_bio_down", time: 6.2, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_bio_up", time: 7.0, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "m_outlines_fade", time: 8.8, fn: () => audioRef.current?.playAirySwoosh() },
              { id: "m_flock_swell", time: 9.6, fn: () => { audioRef.current?.playFlockSwell(); audioRef.current?.startFlockShimmer(); } },
              { id: "m_flock_stop_shimmer", time: 12.2, fn: () => audioRef.current?.stopFlockShimmer() },
              { id: "m_flock_exit_pop", time: 12.6, fn: () => audioRef.current?.playExitPop() },
            ];

        timelineAudioEvents.forEach(({ id, time, fn }) => {
          if (currentSec >= time && !firedEventsRef.current.has(id)) {
            firedEventsRef.current.add(id);
            fn();
          }
        });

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

        // At 13.1s: entire flock has smoothly exited the viewport top-left -> complete unmount
        if (currentSec >= 13.1) {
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
      audioRef.current?.stop();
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

  // 10. CURSORS CHOREOGRAPHY (Build -> Name Chip Shrink -> Flock Trajectory -> Top-Left Exit)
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
                borderRadius: "20px",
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
                borderRadius: "229.67px",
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

          {/* Hook 1: LinkedIn Icon */}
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

          {/* Distance Indicator (20px gap) */}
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

          {/* Hook 2: Swap Step to Behance */}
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

          {/* Floating Pen Tool Sticker */}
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

          {/* ─── 8. TAGLINE / BIO CARD ─── */}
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

              {/* Exact framing handles & lines */}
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

        {/* ─── 10. COLLABORATOR CURSORS & FLOCK ─── */}
        {cursors.map((c) => (
          <CollaboratorCursorView key={c.id} {...c} />
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DESKTOP CURSOR POSITION & FLOCK CHOREOGRAPHY
// ─────────────────────────────────────────────────────────────────────────────

// Desktop flock spline waypoints: right area -> over portrait -> across heading & pills -> top-left exit
const DESKTOP_FLOCK_WAYPOINTS = [
  { x: 1240, y: 640 }, // virtual before
  { x: 1080, y: 540 }, // W0: Gather over right area
  { x: 940, y: 410 },  // W1: Swoop up-left over right area
  { x: 680, y: 320 },  // W2: Swoop across the portrait
  { x: 380, y: 220 },  // W3: Swoop across heading and pills
  { x: 120, y: 80 },   // W4: Streaming towards top-left
  { x: -220, y: -180 },// W5: Exiting past viewport top-left
  { x: -380, y: -300 },// virtual after
];

// Aerodynamic school-of-fish wedge / flock offsets for 14 cursors
const DESKTOP_FLOCK_OFFSETS = [
  { x: 0, y: 0 },       // 0: Kanak (Leader)
  { x: -24, y: -16 },   // 1: Robin
  { x: -22, y: 20 },    // 2: Alex
  { x: -44, y: -10 },   // 3: Sam
  { x: -42, y: 24 },    // 4: Kai
  { x: -62, y: -4 },    // 5: Dev
  { x: -68, y: -26 },   // 6: Member 7
  { x: -66, y: 30 },    // 7: Member 8
  { x: -86, y: -14 },   // 8: Member 9
  { x: -84, y: 16 },    // 9: Member 10
  { x: -104, y: -28 },  // 10: Member 11
  { x: -102, y: 26 },   // 11: Member 12
  { x: -124, y: -8 },   // 12: Member 13
  { x: -138, y: 10 },   // 13: Member 14
];

const DESKTOP_FLOCK_COLORS = [
  PURPLE,
  DARK_PURPLE,
  PINK,
  GREEN,
  GOLD,
  ACCENT_VIOLET,
  PURPLE,
  PINK,
  GREEN,
  GOLD,
  DARK_PURPLE,
  ACCENT_VIOLET,
  PURPLE,
  PINK,
];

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
  // Name tags shrink away smoothly from 8.8s to 9.4s
  const tagScale = elapsed < 8.8 ? 1 : Math.max(0, 1 - (elapsed - 8.8) / 0.6);
  const isPostBuild = elapsed >= 9.4;

  // 1. KANAK (Purple #8364fc)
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
    kanak = { x: 353, y: 584, isIBeam: !isPostBuild, actionText: "Type" };
  } else {
    const p = Math.min(1, (elapsed - 5.8) / (9.4 - 5.8));
    kanak = { x: 353 + Math.sin(p * 4) * 20, y: 584 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // 2. ROBIN (Dark Purple #4a3f7a)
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
  } else {
    const p = Math.min(1, (elapsed - 6.8) / (9.4 - 6.8));
    robin = { x: 701 + Math.sin(p * 3) * 20, y: 443 + Math.cos(p * 3) * 20, isIBeam: false, actionText: "" };
  }

  // 3. ALEX (Pink #ee3f64)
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
    alex = { x: 1046, y: 411, isIBeam: !isPostBuild, actionText: "Type" };
  } else {
    const p = Math.min(1, (elapsed - 4.8) / (9.4 - 4.8));
    alex = { x: 1046 + Math.cos(p * 4) * 20, y: 411 - p * 35, isIBeam: false, actionText: "" };
  }

  // 4. SAM (Green #1fad4e)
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
    sam = { x: 348, y: 233, isIBeam: !isPostBuild, actionText: "Type" };
  } else if (elapsed < 4.6) {
    sam = { x: 348, y: 280, isIBeam: false, actionText: "Place" };
  } else if (elapsed < 5.8) {
    sam = { x: 348, y: 380, isIBeam: !isPostBuild, actionText: "Type" };
  } else if (elapsed < 7.2) {
    const p = (elapsed - 5.8) / (7.2 - 5.8);
    sam = {
      ...quadraticBezier({ x: 348, y: 380 }, { x: 360, y: 370 }, { x: 444, y: 402 }, p),
      isIBeam: false,
      actionText: "Drop pen",
    };
  } else {
    const p = Math.min(1, (elapsed - 7.2) / (9.4 - 7.2));
    sam = { x: 444 + Math.sin(p * 3) * 15, y: 402 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // 5. KAI (Gold #e3bf65)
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
  } else {
    const p = Math.min(1, (elapsed - 5.0) / (9.4 - 5.0));
    kai = { x: 1220 + Math.cos(p * 3) * 15, y: 117 + Math.sin(p * 3) * 10, isIBeam: false, actionText: "" };
  }

  // 6. DEV (Accent Violet #9d80fe)
  let dev = { x: 550, y: 920, isIBeam: false, actionText: "" };
  if (elapsed < 1.6) {
    dev = {
      ...quadraticBezier({ x: 550, y: 920 }, { x: 520, y: 300 }, { x: 570.5, y: 50 }, elapsed / 1.6),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 2.8) {
    const p = (elapsed - 1.6) / (2.8 - 1.6);
    dev = { x: 570.5 + p * 200, y: 50, isIBeam: !isPostBuild, actionText: "Type" };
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
      isIBeam: !isPostBuild,
      actionText: "Type",
    };
  } else if (elapsed < 6.0 && state.taglineDrag) {
    dev = { x: state.taglineDrag.currentX, y: state.taglineDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 8.8) {
    const p = (elapsed - 6.0) / (8.8 - 6.0);
    dev = {
      x: 961 + (p * 220) % 220,
      y: 546 + Math.floor(p * 4) * 20,
      isIBeam: !isPostBuild,
      actionText: "Type",
    };
  } else {
    const p = Math.min(1, (elapsed - 8.8) / (9.4 - 8.8));
    dev = { x: 1100 + Math.sin(p * 3) * 15, y: 560 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // Pre-flock: Return 6 collaborator cursors
  if (elapsed < 9.4) {
    return [
      { id: "kanak", name: "Kanak", color: PURPLE, ...kanak, tagScale },
      { id: "robin", name: "Robin", color: DARK_PURPLE, ...robin, tagScale },
      { id: "alex", name: "Alex", color: PINK, ...alex, tagScale },
      { id: "sam", name: "Sam", color: GREEN, ...sam, tagScale },
      { id: "kai", name: "Kai", color: GOLD, ...kai, tagScale },
      { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...dev, tagScale },
    ];
  }

  // ───────────────────────────────────────────────────────────────────────────
  // FLOCK PHASE (9.4s -> 13.1s): 14 cursors fly together as a school of fish
  // ───────────────────────────────────────────────────────────────────────────
  const initialPositions = [kanak, robin, alex, sam, kai, dev];
  const flockDuration = 3.3; // 3.3 seconds flight
  const gatherBlend = easeInOut(Math.min(1, Math.max(0, (elapsed - 9.4) / 0.4)));

  const flockCursors: CursorViewProps[] = [];

  for (let i = 0; i < 14; i++) {
    const lag = i * 0.024; // slight offset / lag like a school of fish
    const effTime = Math.max(0, elapsed - 9.5 - lag);
    const u = Math.min(1.05, effTime / flockDuration);

    const pos = evalSpline(DESKTOP_FLOCK_WAYPOINTS, u);
    const offset = DESKTOP_FLOCK_OFFSETS[i] || { x: 0, y: 0 };

    // Fish / murmuration harmonic wobble
    const wobbleX = Math.sin(elapsed * 7.5 + i * 1.15) * 6.5;
    const wobbleY = Math.cos(elapsed * 6.5 + i * 1.35) * 5.5;

    const targetX = pos.x + offset.x + wobbleX;
    const targetY = pos.y + offset.y + wobbleY;

    // Smooth gather from previous endpoint for the 6 original cursors
    let curX = targetX;
    let curY = targetY;
    if (i < 6) {
      curX = lerp(initialPositions[i].x, targetX, gatherBlend);
      curY = lerp(initialPositions[i].y, targetY, gatherBlend);
    }

    // Direction angle for dynamic banking / rotation along the flight path
    const nextPos = evalSpline(DESKTOP_FLOCK_WAYPOINTS, Math.min(1.05, u + 0.02));
    const dx = nextPos.x - pos.x;
    const dy = nextPos.y - pos.y;
    const motionAngle = Math.atan2(dy, dx) * (180 / Math.PI);
    // Standard arrow points toward top-left (-135deg)
    const tilt = Math.max(-25, Math.min(25, (motionAngle - -135) * 0.45));

    // Trailing soft trail points behind the arrow
    const trail: CursorTrailPoint[] = [];
    if (u > 0.04) {
      const trail1 = evalSpline(DESKTOP_FLOCK_WAYPOINTS, Math.max(0, u - 0.035));
      trail.push({
        x: trail1.x + offset.x + wobbleX * 0.7,
        y: trail1.y + offset.y + wobbleY * 0.7,
        opacity: 0.35,
        size: 4,
      });
      const trail2 = evalSpline(DESKTOP_FLOCK_WAYPOINTS, Math.max(0, u - 0.07));
      trail.push({
        x: trail2.x + offset.x + wobbleX * 0.4,
        y: trail2.y + offset.y + wobbleY * 0.4,
        opacity: 0.18,
        size: 2.5,
      });
    }

    // Fade only in the last moment AFTER leaving the viewport (-40 boundary)
    let opacity = 1.0;
    if (i >= 6) {
      // Joining cursors fade in seamlessly between 9.5s and 9.8s
      opacity = easeOutCubic(Math.min(1, Math.max(0, (elapsed - 9.5) / 0.3)));
    }
    // If completely outside the viewport top-left, fade out only in the last moment
    if (curX < -40 || curY - 50 < -40) {
      const exitDist = Math.max(0, -40 - Math.min(curX, curY));
      opacity = Math.max(0, opacity * (1 - exitDist / 120));
    }

    flockCursors.push({
      id: `flock-${i}`,
      name: "",
      color: DESKTOP_FLOCK_COLORS[i],
      x: curX,
      y: curY,
      isIBeam: false,
      actionText: "",
      opacity,
      tagScale: 0,
      rotation: tilt,
      trail,
    });
  }

  return flockCursors;
}

// ─────────────────────────────────────────────────────────────────────────────
// MOBILE BUILD SCENE (Responsive Fluid Layout < 1280px)
// ─────────────────────────────────────────────────────────────────────────────

function MobileBuildScene({ elapsed }: { elapsed: number }) {
  const outlineOpacity =
    elapsed >= 8.8 ? Math.max(0, 1 - (elapsed - 8.8) / 0.8) : 1;

  // Mobile Element Timers
  const mobileNavDrag = getDragState(elapsed, 0.5, 1.0, 16, 16, 358, 68);
  const showMobileNav = elapsed >= 1.5;

  const mobileHeadingL1 = getTypingProgress(elapsed, 1.6, 0.6, "Hey,");
  const mobileHeadingL2 = getTypingProgress(elapsed, 2.3, 0.8, "I'm Kanak!");

  const mobileProductDrag = getDragState(elapsed, 3.0, 1.0, 16, 140, 166, 180);
  const isMobileProductColor = elapsed >= 4.0;
  const mobileProductText = getTypingProgress(elapsed, 4.1, 0.8, "Product Designer");

  const mobileUiuxDrag = getDragState(elapsed, 3.8, 1.0, 180, 140, 320, 180);
  const isMobileUiuxColor = elapsed >= 4.8;
  const mobileUiuxText = getTypingProgress(elapsed, 4.9, 0.8, "UI/UX Designer");

  const mobilePortraitDrag = getDragState(elapsed, 4.6, 1.2, 35, 200, 355, 620);
  const isMobileImageDropped = elapsed >= 6.4;

  const mobileBioDrag = getDragState(elapsed, 6.2, 0.8, 16, 640, 366, 735);
  const bioFullText =
    "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
  const mobileBioText = getTypingProgress(elapsed, 7.0, 1.6, bioFullText);

  // 4 Mobile Cursors + 5 Joining Cursors = 9 cursors flock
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

const MOBILE_FLOCK_WAYPOINTS = [
  { x: 380, y: 640 }, // before
  { x: 300, y: 540 }, // M0: Gather over bio area
  { x: 260, y: 420 }, // M1: Rising over right area
  { x: 195, y: 320 }, // M2: Swoop across the portrait
  { x: 120, y: 160 }, // M3: Across heading and pills
  { x: 40, y: 50 },   // M4: Streaming towards top-left
  { x: -140, y: -100 },// M5: Exiting viewport top-left
  { x: -240, y: -180 },// after
];

const MOBILE_FLOCK_OFFSETS = [
  { x: 0, y: 0 },
  { x: -16, y: -12 },
  { x: -14, y: 15 },
  { x: -30, y: -8 },
  { x: -28, y: 18 },
  { x: -44, y: -4 },
  { x: -48, y: -20 },
  { x: -46, y: 22 },
  { x: -62, y: -10 },
];

const MOBILE_FLOCK_COLORS = [
  PURPLE,
  PINK,
  GOLD,
  ACCENT_VIOLET,
  PURPLE,
  DARK_PURPLE,
  GREEN,
  PINK,
  GOLD,
];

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
  const tagScale = elapsed < 8.8 ? 1 : Math.max(0, 1 - (elapsed - 8.8) / 0.6);
  const isPostBuild = elapsed >= 9.4;

  let kanak = { x: -40, y: 80, isIBeam: false, actionText: "" };
  if (elapsed < 0.5) {
    kanak = { x: -40, y: 80, isIBeam: false, actionText: "" };
  } else if (elapsed < 1.5 && state.navDrag) {
    kanak = { x: state.navDrag.currentX, y: state.navDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.8) {
    kanak = { x: 180, y: 140, isIBeam: false, actionText: "" };
  } else if (elapsed < 4.8 && state.uiuxDrag) {
    kanak = { x: state.uiuxDrag.currentX, y: state.uiuxDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else {
    kanak = { x: 250, y: 160, isIBeam: !isPostBuild, actionText: "Type" };
  }

  let alex = { x: 420, y: 60, isIBeam: false, actionText: "" };
  if (elapsed < 3.0) {
    alex = { x: 420, y: 60, isIBeam: false, actionText: "" };
  } else if (elapsed < 4.0 && state.productDrag) {
    alex = { x: state.productDrag.currentX, y: state.productDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else {
    alex = { x: 90, y: 160, isIBeam: !isPostBuild, actionText: "Type" };
  }

  let kai = { x: 200, y: -40, isIBeam: false, actionText: "" };
  if (elapsed < 4.6) {
    kai = { x: 200, y: -40, isIBeam: false, actionText: "" };
  } else if (elapsed < 5.8 && state.portraitDrag) {
    kai = { x: state.portraitDrag.currentX, y: state.portraitDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 6.4) {
    kai = { x: 195, y: 410, isIBeam: false, actionText: "Drop image" };
  } else {
    kai = { x: 240, y: 460, isIBeam: false, actionText: "" };
  }

  let dev = { x: -40, y: 500, isIBeam: false, actionText: "" };
  if (elapsed < 1.5) {
    dev = { x: -40, y: 500, isIBeam: false, actionText: "" };
  } else if (elapsed < 3.2) {
    dev = { x: 180, y: 100, isIBeam: !isPostBuild, actionText: "Type" };
  } else if (elapsed < 6.2) {
    dev = { x: 16, y: 640, isIBeam: false, actionText: "" };
  } else if (elapsed < 7.0 && state.bioDrag) {
    dev = { x: state.bioDrag.currentX, y: state.bioDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else {
    dev = { x: 200, y: 690, isIBeam: !isPostBuild, actionText: "Type" };
  }

  if (elapsed < 9.4) {
    return [
      { id: "kanak", name: "Kanak", color: PURPLE, ...kanak, tagScale },
      { id: "alex", name: "Alex", color: PINK, ...alex, tagScale },
      { id: "kai", name: "Kai", color: GOLD, ...kai, tagScale },
      { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...dev, tagScale },
    ];
  }

  // Mobile Flock (4 original + 5 joining = 9 cursors)
  const initialPositions = [kanak, alex, kai, dev];
  const flockDuration = 3.3;
  const gatherBlend = easeInOut(Math.min(1, Math.max(0, (elapsed - 9.4) / 0.4)));

  const flockCursors: CursorViewProps[] = [];

  for (let i = 0; i < 9; i++) {
    const lag = i * 0.026;
    const effTime = Math.max(0, elapsed - 9.5 - lag);
    const u = Math.min(1.05, effTime / flockDuration);

    const pos = evalSpline(MOBILE_FLOCK_WAYPOINTS, u);
    const offset = MOBILE_FLOCK_OFFSETS[i] || { x: 0, y: 0 };

    const wobbleX = Math.sin(elapsed * 7.5 + i * 1.2) * 5;
    const wobbleY = Math.cos(elapsed * 6.5 + i * 1.4) * 4;

    const targetX = pos.x + offset.x + wobbleX;
    const targetY = pos.y + offset.y + wobbleY;

    let curX = targetX;
    let curY = targetY;
    if (i < 4) {
      curX = lerp(initialPositions[i].x, targetX, gatherBlend);
      curY = lerp(initialPositions[i].y, targetY, gatherBlend);
    }

    const nextPos = evalSpline(MOBILE_FLOCK_WAYPOINTS, Math.min(1.05, u + 0.02));
    const dx = nextPos.x - pos.x;
    const dy = nextPos.y - pos.y;
    const motionAngle = Math.atan2(dy, dx) * (180 / Math.PI);
    const tilt = Math.max(-25, Math.min(25, (motionAngle - -135) * 0.45));

    const trail: CursorTrailPoint[] = [];
    if (u > 0.04) {
      const trail1 = evalSpline(MOBILE_FLOCK_WAYPOINTS, Math.max(0, u - 0.035));
      trail.push({
        x: trail1.x + offset.x + wobbleX * 0.7,
        y: trail1.y + offset.y + wobbleY * 0.7,
        opacity: 0.35,
        size: 3.5,
      });
    }

    let opacity = 1.0;
    if (i >= 4) {
      opacity = easeOutCubic(Math.min(1, Math.max(0, (elapsed - 9.5) / 0.3)));
    }
    if (curX < -30 || curY < -30) {
      const exitDist = Math.max(0, -30 - Math.min(curX, curY));
      opacity = Math.max(0, opacity * (1 - exitDist / 90));
    }

    flockCursors.push({
      id: `m-flock-${i}`,
      name: "",
      color: MOBILE_FLOCK_COLORS[i],
      x: curX,
      y: curY,
      isIBeam: false,
      actionText: "",
      opacity,
      tagScale: 0,
      rotation: tilt,
      trail,
    });
  }

  return flockCursors;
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
  tagScale = 1,
  rotation = 0,
  trail,
}: CursorViewProps) {
  return (
    <>
      {/* Short soft trail points */}
      {trail &&
        trail.length > 0 &&
        trail.map((t, idx) => (
          <div
            key={idx}
            className="absolute pointer-events-none rounded-full"
            style={{
              left: t.x,
              top: t.y,
              width: t.size,
              height: t.size,
              transform: "translate(-50%, -50%)",
              backgroundColor: color,
              opacity: t.opacity * opacity,
              filter: "blur(0.5px)",
              willChange: "transform, opacity",
            }}
          />
        ))}

      {/* Main Cursor Element */}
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
          <div
            style={{
              transform: rotation ? `rotate(${rotation}deg)` : undefined,
              transformOrigin: "1px 1px",
              transition: "transform 0.08s ease-out",
            }}
          >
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
          </div>
        )}

        {/* Collaborator Name Tag: shrinks away smoothly leaving only plain arrow cursors */}
        {tagScale > 0.01 && (
          <div
            className="absolute left-3.5 top-3.5 flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] text-white text-[9.5px] font-medium tracking-tight shadow-sm whitespace-nowrap transition-transform duration-150 origin-top-left"
            style={{
              backgroundColor: color,
              transform: `scale(${tagScale})`,
              opacity: tagScale,
            }}
          >
            <span>{name}</span>
            {actionText && (
              <span className="text-[8px] uppercase font-mono opacity-85 pl-0.5 border-l border-white/40">
                {actionText}
              </span>
            )}
          </div>
        )}
      </div>
    </>
  );
}
