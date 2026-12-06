"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { onSplashDone, markHeroBuildDone, resetHeroBuildSignal } from "@/lib/splashSignal";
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

// Typing calculator (~30 chars/second)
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

interface CursorTrailDot {
  dx: number;
  dy: number;
  opacity: number;
  scale: number;
  rotation: number;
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
  trail?: CursorTrailDot[];
}

export default function HeroBuildIntro() {
  const [active, setActive] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const [viewportWidth, setViewportWidth] = useState(1440);
  const [elapsed, setElapsed] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const isFinishedRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  // Audio synthesizer reference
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

    // Stop synthesized sounds with a clean quick fade
    audioRef.current?.stop();

    if (typeof document !== "undefined") {
      document.documentElement.removeAttribute("data-hero-building");
      document.documentElement.classList.remove("hero-building");
      document.documentElement.classList.add("hero-build-done");
    }

    markHeroBuildDone();
    setActive(false);
  }, []);

  // Speaker toggle handler
  const handleToggleMute = useCallback(() => {
    if (audioRef.current) {
      const newMuted = audioRef.current.toggleMute();
      setIsMuted(newMuted);
    } else {
      setIsMuted((prev) => !prev);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const pathname = window.location.pathname;
    if (pathname !== "/" && pathname !== "") {
      finish();
      return;
    }

    // Skip fullscreen build intro when deep-linking to a section (e.g. /#contact)
    if (window.location.hash && window.location.hash.length > 1) {
      finish();
      return;
    }

    // Reset signal so hero intro plays on every refresh / home navigation
    resetHeroBuildSignal();

    const prefersReducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      finish();
      return;
    }

    const checkViewport = () => {
      setIsDesktop(window.innerWidth >= 1280);
      setViewportWidth(window.innerWidth);
    };
    checkViewport();
    window.addEventListener("resize", checkViewport, { passive: true });

    let isCancelled = false;

    async function startIntroSequence() {
      // If splash screen is not shown (session already visited), onSplashDone resolves immediately!
      await onSplashDone();
      if (isCancelled || isFinishedRef.current) return;

      // Create Web Audio synthesizer at start of intro and attempt immediate resume
      const synth = new HeroAudioSynthesizer();
      synth.init();
      audioRef.current = synth;
      setIsMuted(synth.getIsMuted());

      document.documentElement.setAttribute("data-hero-building", "true");
      document.documentElement.classList.add("hero-building");
      setActive(true);

      const handleSkip = (e: Event) => {
        const target = e.target as HTMLElement | null;
        if (target && target.closest("#hero-speaker-btn")) {
          return;
        }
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

const HERO_INTRO_SPEED = 1.8;

      const safetyTimer = setTimeout(() => {
        finish();
      }, 9000);

      startTimeRef.current = performance.now();

      const liveIndiaTime = getIndiaTime();
      const taglineFull =
        "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
      const bioFullText =
        "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";

      const loop = (now: number) => {
        if (isFinishedRef.current) return;
        const currentSec = ((now - (startTimeRef.current || now)) / 1000) * HERO_INTRO_SPEED;
        setElapsed(currentSec);

        if (typeof window !== "undefined") {
          (window as unknown as { __heroElapsed?: number }).__heroElapsed = currentSec;
        }

        const currentIsDesktop = window.innerWidth >= 1280;

        // 1. Character typing sound synchronization (~30 chars/second)
        const typingFields = currentIsDesktop
          ? [
              { key: "nav1", text: "Work", tStart: 1.0, tDur: 0.15 },
              { key: "nav2", text: "Resume", tStart: 1.2, tDur: 0.2 },
              { key: "nav3", text: "About", tStart: 1.42, tDur: 0.17 },
              { key: "nav4", text: "Contact", tStart: 1.62, tDur: 0.22 },
              { key: "head1", text: "Hey,", tStart: 1.0, tDur: 0.18 },
              { key: "head2", text: "I'm Kanak!", tStart: 1.3, tDur: 0.35 },
              { key: "stamp1", text: "India", tStart: 1.2, tDur: 0.18 },
              { key: "stampTime", text: liveIndiaTime, tStart: 1.4, tDur: 0.25 },
              { key: "prod", text: "Product Designer", tStart: 1.4, tDur: 0.55 },
              { key: "stampCity", text: "Jaipur, Rajasthan", tStart: 2.1, tDur: 0.55 },
              { key: "uiux", text: "UI/UX Designer", tStart: 2.7, tDur: 0.5 },
              { key: "tagline", text: taglineFull, tStart: 3.1, tDur: 2.5 },
            ]
          : [
              { key: "mHead1", text: "Hey,", tStart: 1.0, tDur: 0.2 },
              { key: "mHead2", text: "I'm Kanak!", tStart: 1.3, tDur: 0.35 },
              { key: "mProd", text: "Product Designer", tStart: 2.1, tDur: 0.55 },
              { key: "mUiux", text: "UI/UX Designer", tStart: 2.7, tDur: 0.5 },
              { key: "mBio", text: bioFullText, tStart: 3.2, tDur: 2.2 },
            ];

        typingFields.forEach(({ key, text, tStart, tDur }) => {
          if (currentSec >= tStart && currentSec <= tStart + tDur + 0.1) {
            const rawP = Math.min(1, Math.max(0, (currentSec - tStart) / tDur));
            const currentCount = Math.floor(rawP * text.length);
            const prevCount = prevCharCountsRef.current[key] || 0;
            if (currentCount > prevCount) {
              const char = text[currentCount - 1];
              audioRef.current?.playTypingTick(char === " ");
              prevCharCountsRef.current[key] = currentCount;
            }
          }
        });

        // 2. Discrete animation audio milestones
        const timelineAudioEvents: { id: string; time: number; fn: () => void }[] = currentIsDesktop
          ? [
              { id: "arrive", time: 0.05, fn: () => audioRef.current?.playCursorsArriving() },
              { id: "nav_down", time: 0.25, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "portrait_down", time: 0.3, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "stamp_down", time: 0.4, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "rail_down", time: 0.5, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "product_down", time: 0.6, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "nav_up", time: 1.0, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playClack(); } },
              { id: "stamp_up", time: 1.1, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "rail_up", time: 1.1, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playClack(); } },
              { id: "linkedin_drop", time: 1.3, fn: () => audioRef.current?.playClack() },
              { id: "portrait_up", time: 1.3, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "product_up", time: 1.3, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "dup_swish", time: 1.5, fn: () => { audioRef.current?.playDuplicateSwish(); audioRef.current?.playBoxMouseDown(); } },
              { id: "hawamahal_drop", time: 1.9, fn: () => audioRef.current?.playClack() },
              { id: "uiux_down", time: 2.0, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "dup_up", time: 2.1, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "behance_drop", time: 2.3, fn: () => audioRef.current?.playClack() },
              { id: "tagline_down", time: 2.5, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "uiux_up", time: 2.6, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "tagline_up", time: 3.1, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "portrait_img_drop", time: 3.5, fn: () => audioRef.current?.playImageDrop() },
              { id: "pen_drop", time: 3.5, fn: () => audioRef.current?.playClack() },
              { id: "outlines_fade", time: 7.0, fn: () => audioRef.current?.playAirySwoosh() },
              { id: "flock_swell", time: 7.6, fn: () => { audioRef.current?.playFlockSwell(); audioRef.current?.startFlockShimmer(); } },
              { id: "flock_exit_pop", time: 10.1, fn: () => audioRef.current?.playExitPop() },
            ]
          : [
              { id: "m_arrive", time: 0.05, fn: () => audioRef.current?.playCursorsArriving() },
              { id: "m_nav_down", time: 0.25, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_portrait_down", time: 0.3, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_nav_up", time: 1.0, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playClack(); } },
              { id: "m_portrait_up", time: 1.3, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "m_prod_down", time: 1.4, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_prod_up", time: 2.0, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "m_uiux_down", time: 2.0, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_uiux_up", time: 2.6, fn: () => { audioRef.current?.playBoxMouseUp(); audioRef.current?.playColorPop(); } },
              { id: "m_bio_down", time: 2.5, fn: () => audioRef.current?.playBoxMouseDown() },
              { id: "m_bio_up", time: 3.1, fn: () => audioRef.current?.playBoxMouseUp() },
              { id: "m_portrait_drop", time: 3.5, fn: () => audioRef.current?.playImageDrop() },
              { id: "m_outlines_fade", time: 7.0, fn: () => audioRef.current?.playAirySwoosh() },
              { id: "m_flock_swell", time: 7.6, fn: () => { audioRef.current?.playFlockSwell(); audioRef.current?.startFlockShimmer(); } },
              { id: "m_flock_exit_pop", time: 10.1, fn: () => audioRef.current?.playExitPop() },
            ];

        timelineAudioEvents.forEach(({ id, time, fn }) => {
          if (currentSec >= time && !firedEventsRef.current.has(id)) {
            firedEventsRef.current.add(id);
            fn();
          }
        });

        // At 7.6s: all elements complete & outlines faded -> activate real DOM hero
        if (
          currentSec >= 7.6 &&
          !document.documentElement.classList.contains("hero-build-done")
        ) {
          document.documentElement.removeAttribute("data-hero-building");
          document.documentElement.classList.remove("hero-building");
          document.documentElement.classList.add("hero-build-done");
          markHeroBuildDone();
        }

        // At 10.5s: entire flock has smoothly exited past top-left viewport edge -> complete unmount
        if (currentSec >= 10.5) {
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
    <>
      <div
        id="hero-build-overlay"
        className="fixed inset-0 pointer-events-none z-[70] overflow-hidden select-none"
        aria-hidden="true"
      >
        {isDesktop ? (
          <DesktopBuildScene elapsed={elapsed} viewportWidth={viewportWidth} />
        ) : (
          <MobileBuildScene elapsed={elapsed} viewportWidth={viewportWidth} />
        )}
      </div>

      {/* Unobtrusive Speaker Toggle Button (Bottom-Left Corner) */}
      <button
        id="hero-speaker-btn"
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleToggleMute();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        aria-label={isMuted ? "Unmute Intro Sound" : "Mute Intro Sound"}
        title={isMuted ? "Unmute Sound" : "Mute Sound"}
        className="fixed bottom-5 left-5 z-50 pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/80 hover:bg-white backdrop-blur-md border border-[#8364fc]/30 hover:border-[#8364fc] shadow-sm text-[11px] font-sans text-neutral-700 transition-all select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#8364fc]/40"
      >
        {isMuted ? (
          <svg className="w-3.5 h-3.5 text-neutral-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <line x1="23" y1="9" x2="17" y2="15" />
            <line x1="17" y1="9" x2="23" y2="15" />
          </svg>
        ) : (
          <svg className="w-3.5 h-3.5 text-[#8364fc]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
          </svg>
        )}
        <span className="font-medium tracking-tight text-[11px]">
          {isMuted ? "Sound Off" : "Sound On"}
        </span>
      </button>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DESKTOP BUILD SCENE (Exact 1440px Canvas Coordinates)
// ─────────────────────────────────────────────────────────────────────────────

function DesktopBuildScene({
  elapsed,
  viewportWidth,
}: {
  elapsed: number;
  viewportWidth: number;
}) {
  // Outlines fade out cleanly between 7.0s and 7.6s
  const outlineOpacity =
    elapsed >= 7.0 ? Math.max(0, 1 - (elapsed - 7.0) / 0.6) : 1;

  // 1. NAV BAR DRAG (Kanak: 0.25s -> 1.0s)
  const navDrag = getDragState(elapsed, 0.25, 0.75, 176, 31, 1264, 89);
  const showLogo = elapsed >= 1.0;

  // Nav links typing (~30 chars/s, 1.0s -> 1.85s)
  const navLink1 = getTypingProgress(elapsed, 1.0, 0.15, "Work");
  const navLink2 = getTypingProgress(elapsed, 1.2, 0.2, "Resume");
  const navLink3 = getTypingProgress(elapsed, 1.42, 0.17, "About");
  const navLink4 = getTypingProgress(elapsed, 1.62, 0.22, "Contact");

  // 2. PORTRAIT CAPSULE DRAG (Robin: 0.3s -> 1.3s)
  const portraitDrag = getDragState(elapsed, 0.3, 1.0, 496.26, 153.0, 906.26, 733.0);
  const showPortraitPlaceholderIcon = elapsed >= 1.3 && elapsed < 3.5;
  const isPortraitImageDropped = elapsed >= 3.5;

  // 3. GOLD RAIL & HOOKS (Kai: 0.5s -> 1.1s)
  const railDrag = getDragState(elapsed, 0.5, 0.6, 1115, 50, 1244, 70);
  const showHooks = elapsed >= 1.1;
  const showLinkedIn = elapsed >= 1.3;

  // LinkedIn Duplication to Behance (Kai Alt-drag: 1.5s -> 2.1s)
  const isDuplicating = elapsed >= 1.5 && elapsed < 2.1;
  const dupProgress = isDuplicating
    ? easeOutCubic((elapsed - 1.5) / 0.6)
    : elapsed >= 2.1
    ? 1
    : 0;
  const dupX = lerp(1129.5, 1189.5, dupProgress);
  const isSwappingBehance = elapsed >= 2.1 && elapsed < 2.3;
  const showBehance = elapsed >= 2.3;

  // 4. INDIA TIME CARD DRAG (Sam: 0.4s -> 1.1s)
  const stampDrag = getDragState(elapsed, 0.4, 0.7, 262.26, 215.0, 434.26, 395.0);
  const isStampGreen = elapsed >= 1.1;
  const liveIndiaTime = getIndiaTime();
  const stampText1 = getTypingProgress(elapsed, 1.2, 0.18, "India");
  const stampTextTime = getTypingProgress(elapsed, 1.4, 0.25, liveIndiaTime);
  const showHawaMahal = elapsed >= 1.9;
  const stampTextCity = getTypingProgress(elapsed, 2.1, 0.55, "Jaipur, Rajasthan");

  // 5. PRODUCT DESIGNER PILL DRAG (Alex: 0.6s -> 1.3s)
  const productDrag = getDragState(elapsed, 0.6, 0.7, 949.97, 380.0, 1142.26, 443.38);
  const isProductColor = elapsed >= 1.3;
  const productText = getTypingProgress(elapsed, 1.4, 0.55, "Product Designer");

  // 6. HEADING TYPING (Dev: 1.0s -> 1.7s)
  const isHeadingActive = elapsed >= 1.0;
  const headingL1 = getTypingProgress(elapsed, 1.0, 0.18, "Hey,");
  const headingL2 = getTypingProgress(elapsed, 1.3, 0.35, "I'm Kanak!");

  // 7. UI/UX DESIGNER PILL DRAG (Kanak: 2.0s -> 2.6s)
  const uiuxDrag = getDragState(elapsed, 2.0, 0.6, 262.26, 554.87, 444.73, 613.88);
  const isUiuxColor = elapsed >= 2.6;
  const uiuxText = getTypingProgress(elapsed, 2.7, 0.5, "UI/UX Designer");

  // 8. TAGLINE BOX DRAG & TYPING (Dev: starts by 2.5s, types 3.1s -> 5.6s)
  const taglineDrag = getDragState(elapsed, 2.5, 0.6, 933.26, 521.0, 1213.74, 643.38);
  const taglineFull =
    "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
  const taglineText = getTypingProgress(elapsed, 3.1, 2.5, taglineFull);

  // 9. PEN TOOL (Sam: drops by 3.5s)
  const showPenTool = elapsed >= 3.5;

  // 10. CURSORS CHOREOGRAPHY (Dense Build -> Smooth Gather, Hover Swirl, Curved Top-Left Exit)
  const cursors = getDesktopCollaboratorCursors(elapsed, viewportWidth, {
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
                  elapsed >= 1.0
                    ? "rgba(255, 255, 255, 0.95)"
                    : "rgba(236, 232, 250, 0.25)",
                boxShadow:
                  elapsed >= 1.0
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
              {elapsed >= 1.0 && (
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

          {/* Hook 1: String 1 & LinkedIn */}
          {showLinkedIn && (
            <div
              className="absolute left-[1149px] top-[63px] w-px h-[34px] bg-[#3d2b0e] rounded-[20px]"
            />
          )}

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

          {/* Duplication Distance Guide */}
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

          {/* Hook 2: String 2 & Behance */}
          {(isSwappingBehance || showBehance) && (
            <div
              className="absolute left-[1209px] top-[65px] w-px h-[32px] bg-[#3d2b0e] rounded-[20px]"
            />
          )}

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

              {isStampGreen && (
                <img
                  src="/assets/union.svg"
                  alt="Stamp frame"
                  className="absolute inset-0 w-full h-full block animate-drop-bounce"
                />
              )}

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

              {showHawaMahal && (
                <div className="absolute left-[35.5px] top-[39px] w-[101px] h-[101px]">
                  <img
                    src="/assets/hawa-mahal.png"
                    alt="Hawa Mahal"
                    className="w-full h-full object-contain animate-drop-bounce"
                  />
                </div>
              )}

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

        {/* ─── 10. COLLABORATOR CURSORS & TUMBLING FLOCK ─── */}
        {cursors.map((c) => (
          <CollaboratorCursorView key={c.id} {...c} />
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DESKTOP CURSOR POSITION & FLOCK HOPPING LOGIC
// ─────────────────────────────────────────────────────────────────────────────

// Palette for 18 arrows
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
  GREEN,
  GOLD,
  PURPLE,
  ACCENT_VIOLET,
];

// Tumbling spin velocities (deg/sec, alternating directions)
const TUMBLE_SPEEDS = [
  320, -280, 410, -350, 260, -420,
  380, -310, 440, -270, 360, -390,
  290, -450, 340, -320, 400, -370,
];

const BASE_ANGLES = [
  45, 120, 210, 315, 80, 160,
  240, 30, 190, 280, 110, 230,
  15, 145, 265, 330, 95, 175,
];

interface FlockConfig {
  idPrefix: string;
  count: number;
  anchors: Array<{ x: number; y: number }>;
  gatherCenter: { x: number; y: number };
  hoverMid: { x: number; y: number };
  hoverEnd: { x: number; y: number };
  exitControl: { x: number; y: number };
  exitTarget: { x: number; y: number };
  orbitBaseRx: number;
  orbitBaseRy: number;
  bloomRadius: number;
  toScreen: (x: number, y: number) => { sx: number; sy: number };
}

function sampleFlockPoint(
  i: number,
  t: number,
  elapsedAtStart: number,
  cfg: FlockConfig
): { x: number; y: number; rot: number; activeTrail: boolean } {
  const {
    count,
    anchors,
    gatherCenter,
    hoverMid,
    hoverEnd,
    exitControl,
    exitTarget,
    orbitBaseRx,
    orbitBaseRy,
    bloomRadius,
  } = cfg;

  const anchor = anchors[i % anchors.length];
  const isCompanion = i >= anchors.length;
  const phase = (i / count) * Math.PI * 2;
  const orbitDir = i % 2 === 0 ? 1 : -1;
  const orbitSpeed = 4.6 + (i % 4) * 0.65;
  const angle = phase + t * orbitSpeed * orbitDir;

  // Breathing elliptical orbit inside the swirling cluster
  const rx = orbitBaseRx + Math.sin(t * 4.1 + i * 1.7) * (orbitBaseRx * 0.42);
  const ry = orbitBaseRy + Math.cos(t * 3.5 + i * 1.3) * (orbitBaseRy * 0.42);
  const swirlDx = Math.cos(angle) * rx;
  const swirlDy = Math.sin(angle) * ry;

  let cx = gatherCenter.x;
  let cy = gatherCenter.y;
  let swirlWeight = 1.0;

  if (t < 0.78) {
    // Phase 1: Gather inward smoothly from actual resting positions along gentle curves
    const p = Math.max(0, t) / 0.78;
    const easeP = easeInOut(p);
    const companionBloom = isCompanion ? Math.sin(Math.min(1, p * 1.4) * Math.PI) * bloomRadius : 0;
    const bloomAngle = phase * 1.3 + i;
    const startX = anchor.x + Math.cos(bloomAngle) * companionBloom;
    const startY = anchor.y + Math.sin(bloomAngle) * companionBloom;

    const midCtrl = {
      x: lerp(startX, gatherCenter.x, 0.45) + (i % 2 === 0 ? -28 : 28),
      y: lerp(startY, gatherCenter.y, 0.45) - 24,
    };
    const pathPt = quadraticBezier(
      { x: startX, y: startY },
      midCtrl,
      gatherCenter,
      easeP
    );
    cx = pathPt.x;
    cy = pathPt.y;
    swirlWeight = easeOutCubic(p);
  } else if (t < 1.58) {
    // Phase 2 (~0.8s): Hover & swirl smoothly passing near portrait and heading
    const hp = easeInOut((t - 0.78) / 0.8);
    const drift = quadraticBezier(gatherCenter, hoverMid, hoverEnd, hp);
    cx = drift.x;
    cy = drift.y;
    swirlWeight = 1.0;
  } else {
    // Phase 3 (~1.32s): Move together along ONE smooth accelerating curve toward top-left
    const stagger = i * 0.014; // Tight cohesive comet stream
    const exitTime = Math.max(0, t - 1.58 - stagger);
    const u = Math.min(1.05, exitTime / 1.02);
    const accel = Math.pow(u, 2.15); // Steady smooth acceleration off-screen
    const curvePt = quadraticBezier(hoverEnd, exitControl, exitTarget, Math.min(1.25, accel));
    cx = curvePt.x;
    cy = curvePt.y;
    // Narrow into a tight fluttering ribbon as it speeds up
    swirlWeight = 1 - easeInOut(Math.min(1, u * 1.25)) * 0.72;
  }

  const x = cx + swirlDx * swirlWeight;
  const y = cy + swirlDy * swirlWeight;
  const rot = (BASE_ANGLES[i % BASE_ANGLES.length] + (elapsedAtStart + t) * TUMBLE_SPEEDS[i % TUMBLE_SPEEDS.length]) % 360;
  return { x, y, rot, activeTrail: t > 0.75 };
}

function buildFlockArrows(
  elapsed: number,
  cfg: FlockConfig
): CursorViewProps[] {
  const flockElapsed = Math.max(0, elapsed - 7.6);
  const arrows: CursorViewProps[] = [];
  const trailOffsets = [0.032, 0.064, 0.098];
  const trailAlphas = [0.36, 0.2, 0.09];
  const trailScales = [0.76, 0.6, 0.44];

  for (let i = 0; i < cfg.count; i++) {
    const cur = sampleFlockPoint(i, flockElapsed, 7.6, cfg);
    const { sx, sy } = cfg.toScreen(cur.x, cur.y);

    // Stay 100% opaque while inside the visible viewport; fade ONLY after crossing viewport edge
    let opacity = 1.0;
    if (sx < -20 || sy < -20) {
      const distPastEdge = Math.max(0, -20 - Math.min(sx, sy));
      opacity = Math.max(0, 1 - distPastEdge / 26);
    }
    if (opacity <= 0.01) continue;

    let trail: CursorTrailDot[] | undefined;
    if (cur.activeTrail) {
      trail = trailOffsets.map((dt, idx) => {
        const past = sampleFlockPoint(i, Math.max(0, flockElapsed - dt), 7.6, cfg);
        return {
          dx: past.x - cur.x,
          dy: past.y - cur.y,
          opacity: trailAlphas[idx],
          scale: trailScales[idx],
          rotation: past.rot,
        };
      });
    }

    arrows.push({
      id: `${cfg.idPrefix}-${i}`,
      name: "",
      color: DESKTOP_FLOCK_COLORS[i % DESKTOP_FLOCK_COLORS.length],
      x: cur.x,
      y: cur.y,
      isIBeam: false,
      actionText: "",
      opacity,
      tagScale: 0,
      rotation: cur.rot,
      trail,
    });
  }

  return arrows;
}

function getDesktopCollaboratorCursors(
  elapsed: number,
  viewportWidth: number,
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
  // Name tags shrink smoothly away between 7.0s and 7.45s
  const tagScale = elapsed < 7.0 ? 1 : Math.max(0, 1 - (elapsed - 7.0) / 0.45);
  const isPostBuild = elapsed >= 7.5;

  // 1. KANAK (Purple #8364fc)
  let kanak = { x: -60, y: 70, isIBeam: false, actionText: "" };
  if (elapsed < 0.25) {
    kanak = {
      ...quadraticBezier({ x: -60, y: 70 }, { x: 80, y: 30 }, { x: 176, y: 31 }, elapsed / 0.25),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 1.0 && state.navDrag) {
    kanak = { x: state.navDrag.currentX, y: state.navDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 1.85) {
    const p = (elapsed - 1.0) / 0.85;
    kanak = { x: 394.5 + p * 235, y: 40, isIBeam: !isPostBuild, actionText: "Type" };
  } else if (elapsed < 2.0) {
    const p = (elapsed - 1.85) / 0.15;
    kanak = {
      ...quadraticBezier({ x: 629.5, y: 40 }, { x: 450, y: 300 }, { x: 262.26, y: 554.87 }, p),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 2.6 && state.uiuxDrag) {
    kanak = { x: state.uiuxDrag.currentX, y: state.uiuxDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.2) {
    kanak = { x: 353, y: 584, isIBeam: !isPostBuild, actionText: "Type" };
  } else {
    const p = Math.min(1, (elapsed - 3.2) / 3.8);
    kanak = { x: 353 + Math.sin(p * 5) * 15, y: 584 + Math.cos(p * 4) * 12, isIBeam: false, actionText: "" };
  }

  // 2. ROBIN (Dark Purple #4a3f7a)
  let robin = { x: 1500, y: 620, isIBeam: false, actionText: "" };
  if (elapsed < 0.3) {
    robin = {
      ...quadraticBezier({ x: 1500, y: 620 }, { x: 800, y: 300 }, { x: 496.26, y: 153.0 }, elapsed / 0.3),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 1.3 && state.portraitDrag) {
    robin = { x: state.portraitDrag.currentX, y: state.portraitDrag.currentY, isIBeam: false, actionText: "Drag" };
  } else if (elapsed < 3.3) {
    const p = (elapsed - 1.3) / 2.0;
    robin = { x: 906 + Math.cos(p * 4) * 20, y: 733 - p * 60, isIBeam: false, actionText: "" };
  } else if (elapsed < 3.7) {
    const p = (elapsed - 3.3) / 0.4;
    robin = {
      ...quadraticBezier({ x: 920, y: 673 }, { x: 820, y: 520 }, { x: 701, y: 443 }, p),
      isIBeam: false,
      actionText: "Drop image",
    };
  } else {
    const p = Math.min(1, (elapsed - 3.7) / 3.3);
    robin = { x: 701 + Math.sin(p * 3) * 15, y: 443 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // 3. ALEX (Pink #ee3f64)
  let alex = { x: 1500, y: 50, isIBeam: false, actionText: "" };
  if (elapsed < 0.6) {
    alex = {
      ...quadraticBezier({ x: 1500, y: 50 }, { x: 1200, y: 200 }, { x: 949.97, y: 380.0 }, elapsed / 0.6),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 1.3 && state.productDrag) {
    alex = { x: state.productDrag.currentX, y: state.productDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 2.1) {
    alex = { x: 1046, y: 411, isIBeam: !isPostBuild, actionText: "Type" };
  } else {
    const p = Math.min(1, (elapsed - 2.1) / 4.9);
    alex = { x: 1046 + Math.cos(p * 4) * 15, y: 411 - p * 20, isIBeam: false, actionText: "" };
  }

  // 4. SAM (Green #1fad4e)
  let sam = { x: -60, y: 480, isIBeam: false, actionText: "" };
  if (elapsed < 0.4) {
    sam = {
      ...quadraticBezier({ x: -60, y: 480 }, { x: 100, y: 300 }, { x: 262.26, y: 215.0 }, elapsed / 0.4),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 1.1 && state.stampDrag) {
    sam = { x: state.stampDrag.currentX, y: state.stampDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 1.7) {
    sam = { x: 348, y: 233, isIBeam: !isPostBuild, actionText: "Type" };
  } else if (elapsed < 2.1) {
    sam = { x: 348, y: 280, isIBeam: false, actionText: "Place" };
  } else if (elapsed < 2.8) {
    sam = { x: 348, y: 380, isIBeam: !isPostBuild, actionText: "Type" };
  } else if (elapsed < 3.6) {
    const p = (elapsed - 2.8) / 0.8;
    sam = {
      ...quadraticBezier({ x: 348, y: 380 }, { x: 370, y: 370 }, { x: 444, y: 402 }, p),
      isIBeam: false,
      actionText: "Drop pen",
    };
  } else {
    const p = Math.min(1, (elapsed - 3.6) / 3.4);
    sam = { x: 444 + Math.sin(p * 4) * 12, y: 402 + Math.cos(p * 4) * 12, isIBeam: false, actionText: "" };
  }

  // 5. KAI (Gold #e3bf65)
  let kai = { x: 720, y: -60, isIBeam: false, actionText: "" };
  if (elapsed < 0.5) {
    kai = {
      ...quadraticBezier({ x: 720, y: -60 }, { x: 900, y: 0 }, { x: 1115, y: 50 }, elapsed / 0.5),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 1.1 && state.railDrag) {
    kai = { x: state.railDrag.currentX, y: state.railDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 1.5) {
    kai = { x: 1149.5, y: 117, isIBeam: false, actionText: "Place" };
  } else if (elapsed < 2.1) {
    kai = { x: state.dupX + 20, y: 117, isIBeam: false, actionText: "Alt+Drag" };
  } else if (elapsed < 2.4) {
    kai = { x: 1209.5, y: 117, isIBeam: false, actionText: "Swap" };
  } else {
    const p = Math.min(1, (elapsed - 2.4) / 4.6);
    kai = { x: 1220 + Math.cos(p * 3) * 12, y: 117 + Math.sin(p * 3) * 10, isIBeam: false, actionText: "" };
  }

  // 6. DEV (Accent Violet #9d80fe)
  let dev = { x: 550, y: 920, isIBeam: false, actionText: "" };
  if (elapsed < 0.5) {
    dev = {
      ...quadraticBezier({ x: 550, y: 920 }, { x: 700, y: 400 }, { x: 853.26, y: 235 }, elapsed / 0.5),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 1.8) {
    const p = (elapsed - 0.5) / 1.3;
    dev = {
      x: p < 0.4 ? 853.26 + p * 130 : 853.26 + (p - 0.4) * 200,
      y: p < 0.4 ? 235 : 295,
      isIBeam: !isPostBuild,
      actionText: "Type",
    };
  } else if (elapsed < 2.5) {
    const p = (elapsed - 1.8) / 0.7;
    dev = {
      ...quadraticBezier({ x: 950, y: 295 }, { x: 940, y: 400 }, { x: 933.26, y: 521 }, p),
      isIBeam: false,
      actionText: "",
    };
  } else if (elapsed < 3.1 && state.taglineDrag) {
    dev = { x: state.taglineDrag.currentX, y: state.taglineDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 5.6) {
    const p = (elapsed - 3.1) / 2.5;
    dev = {
      x: 961 + (p * 220) % 220,
      y: 546 + Math.floor(p * 4) * 20,
      isIBeam: !isPostBuild,
      actionText: "Type",
    };
  } else {
    const p = Math.min(1, (elapsed - 5.6) / 1.4);
    dev = { x: 1100 + Math.sin(p * 3) * 15, y: 560 + Math.cos(p * 3) * 15, isIBeam: false, actionText: "" };
  }

  // Pre-flock phase (before 7.6s): Render the 6 collaborator cursors
  if (elapsed < 7.6) {
    return [
      { id: "kanak", name: "Kanak", color: PURPLE, ...kanak, tagScale },
      { id: "robin", name: "Robin", color: DARK_PURPLE, ...robin, tagScale },
      { id: "alex", name: "Alex", color: PINK, ...alex, tagScale },
      { id: "sam", name: "Sam", color: GREEN, ...sam, tagScale },
      { id: "kai", name: "Kai", color: GOLD, ...kai, tagScale },
      { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...dev, tagScale },
    ];
  }

  // FLOCK ENDING (7.6s -> 10.5s): Gather -> Hover & Swirl -> Accelerating Curved Exit
  const canvasLeft = (viewportWidth - 1440) / 2;
  const extraLeft = Math.max(0, canvasLeft);

  return buildFlockArrows(elapsed, {
    idPrefix: "desk-arrow",
    count: 16,
    anchors: [
      { x: 353 + Math.sin(5) * 15, y: 584 + Math.cos(4) * 12 },   // 0: Kanak (UI/UX pill)
      { x: 701 + Math.sin(3) * 15, y: 443 + Math.cos(3) * 15 },   // 1: Robin (Portrait)
      { x: 1046 + Math.cos(4) * 15, y: 391 },                     // 2: Alex (Product pill)
      { x: 444 + Math.sin(4) * 12, y: 402 + Math.cos(4) * 12 },   // 3: Sam (India/Pen)
      { x: 1220 + Math.cos(3) * 12, y: 117 + Math.sin(3) * 10 },  // 4: Kai (Rail/Icons)
      { x: 1100 + Math.sin(3) * 15, y: 560 + Math.cos(3) * 15 },  // 5: Dev (Tagline)
    ],
    gatherCenter: { x: 745, y: 355 },
    hoverMid: { x: 845, y: 245 },
    hoverEnd: { x: 720, y: 255 },
    exitControl: { x: 280, y: 110 },
    exitTarget: { x: -(extraLeft + 220), y: -110 },
    orbitBaseRx: 28,
    orbitBaseRy: 22,
    bloomRadius: 34,
    toScreen: (x, y) => ({ sx: canvasLeft + x, sy: y }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// MOBILE BUILD SCENE (Responsive Fluid Layout < 1280px)
// ─────────────────────────────────────────────────────────────────────────────

function MobileBuildScene({
  elapsed,
  viewportWidth,
}: {
  elapsed: number;
  viewportWidth: number;
}) {
  const outlineOpacity =
    elapsed >= 7.0 ? Math.max(0, 1 - (elapsed - 7.0) / 0.6) : 1;

  // Mobile Element Timers aligned 1:1 with MobileHeader + updated MobileHero (390px frame)
  const mobileNavDrag = getDragState(elapsed, 0.25, 0.75, 12, 10, 378, 62);
  const showMobileNav = elapsed >= 1.0;
  const showMobileSocialRail = elapsed >= 1.15;

  const mobileHeadingL1 = getTypingProgress(elapsed, 1.0, 0.2, "Hey,");
  const mobileHeadingL2 = getTypingProgress(elapsed, 1.25, 0.35, "I’m Kanak!");

  const mobileLavenderDrag = getDragState(elapsed, 0.9, 0.6, 134, 216, 373, 457);
  const isLavenderFilled = elapsed >= 1.5;

  const mobileCreamDrag = getDragState(elapsed, 1.1, 0.6, 16, 422, 253, 593);
  const isCreamFilled = elapsed >= 1.7;

  const mobilePortraitDrag = getDragState(elapsed, 0.3, 1.0, 81, 216, 327, 564);
  const isMobileImageDropped = elapsed >= 3.5;

  const mobileUiuxDrag = getDragState(elapsed, 2.0, 0.6, 28, 436, 194, 482);
  const isMobileUiuxColor = elapsed >= 2.6;
  const mobileUiuxText = getTypingProgress(elapsed, 2.7, 0.6, "UI/UX Designer");

  const mobileProductDrag = getDragState(elapsed, 1.4, 0.6, 198, 531, 364, 577);
  const isMobileProductColor = elapsed >= 2.0;
  const mobileProductText = getTypingProgress(elapsed, 2.1, 0.6, "Product Designer");

  const mobileBioDrag = getDragState(elapsed, 2.5, 0.6, 13, 593, 377, 741);
  const isBioFramed = elapsed >= 3.1;
  const bioFullText =
    "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
  const mobileBioText = getTypingProgress(elapsed, 3.2, 2.2, bioFullText);

  const mobileCtaDrag = getDragState(elapsed, 4.8, 0.6, 95, 753, 295, 805);
  const isCtaFilled = elapsed >= 5.4;
  const mobileCtaText = getTypingProgress(elapsed, 5.5, 0.65, "Let’s talk design");

  // 4 Mobile Cursors -> Smooth Gather, Hover Swirl, Curved Top-Left Exit
  const cursors = getMobileCollaboratorCursors(elapsed, viewportWidth, {
    navDrag: mobileNavDrag,
    lavenderDrag: mobileLavenderDrag,
    creamDrag: mobileCreamDrag,
    productDrag: mobileProductDrag,
    uiuxDrag: mobileUiuxDrag,
    portraitDrag: mobilePortraitDrag,
    bioDrag: mobileBioDrag,
    ctaDrag: mobileCtaDrag,
  });

  return (
    <div className="relative w-full h-full flex justify-center overflow-hidden">
      <div
        className="relative w-[390px] h-[844px] shrink-0 origin-top"
        style={{ transform: "scale(min(1, calc(100vw / 390)))" }}
      >
        <div
          className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
          style={{ opacity: outlineOpacity }}
        >
          {/* Mobile Header Bar with Hanging Gold Rail & Hamburger */}
          {mobileNavDrag && (
            <div
              className="absolute border-[1.5px] border-[#8364fc] transition-all flex items-center px-3.5 justify-between overflow-visible"
              style={{
                left: mobileNavDrag.x,
                top: mobileNavDrag.y,
                width: mobileNavDrag.w,
                height: mobileNavDrag.h,
                borderRadius: "18px",
                backgroundColor: showMobileNav
                  ? "rgba(255, 255, 255, 0.95)"
                  : "rgba(236, 232, 250, 0.25)",
                borderColor: showMobileNav ? "rgba(0,0,0,0.08)" : PURPLE,
              }}
            >
              {mobileNavDrag.showBadge && (
                <SizeBadge
                  text={`${Math.round(mobileNavDrag.w)} × ${Math.round(mobileNavDrag.h)}`}
                  x={mobileNavDrag.w / 2}
                  y={mobileNavDrag.h + 4}
                />
              )}
              {!showMobileNav && <CornerHandles />}
              {showMobileNav && (
                <>
                  <img src="/assets/logo-nav-vectorized.svg" alt="" className="w-[58px] h-[29px] object-contain" />
                  {/* Hanging Social Rail in center */}
                  {showMobileSocialRail && (
                    <div className="absolute left-1/2 -translate-x-1/2 top-[13px] flex flex-col items-center pointer-events-none">
                      <div className="w-[94px] h-[9px] rounded-full bg-[#ecd080] border border-black/20 flex items-center justify-around px-3">
                        <span className="w-[5px] h-[5px] rounded-full bg-[#fef0b6] border border-black/30" />
                        <span className="w-[5px] h-[5px] rounded-full bg-[#fef0b6] border border-black/30" />
                      </div>
                      <div className="flex items-start gap-2.5 -mt-[2px]">
                        <div className="flex flex-col items-center">
                          <div className="w-[1px] h-[15px] bg-black/55" />
                          <img src="/assets/nav-linkedin.png" alt="" className="w-[30px] h-[30px] rounded-[7px] shadow-sm" />
                        </div>
                        <div className="flex flex-col items-center">
                          <div className="w-[1px] h-[17px] bg-black/55" />
                          <img src="/assets/nav-behance.png" alt="" className="w-[30px] h-[30px] rounded-[7px] shadow-sm" />
                        </div>
                      </div>
                    </div>
                  )}
                  {/* Hamburger icon */}
                  <div className="flex flex-col gap-[4.5px] w-[20px]">
                    <span className="w-full h-[2px] bg-black rounded-full" />
                    <span className="w-full h-[2px] bg-black rounded-full" />
                    <span className="w-full h-[2px] bg-black rounded-full" />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Mobile Heading ("Hey, I'm Kanak!") */}
          {elapsed >= 1.0 && (
            <div className="absolute left-[24px] top-[108px] font-['Architects_Daughter'] text-[45px] leading-[1.16] tracking-[-0.01em] text-black">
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

          {/* Pastel Lavender Backing Card (Top-Right) */}
          {mobileLavenderDrag && (
            <div
              className="absolute transition-colors duration-200"
              style={{
                left: mobileLavenderDrag.x,
                top: mobileLavenderDrag.y,
                width: mobileLavenderDrag.w,
                height: mobileLavenderDrag.h,
                borderRadius: "24px",
                backgroundColor: isLavenderFilled ? "#dad1ff" : "rgba(218, 209, 255, 0.28)",
                border: isLavenderFilled ? "none" : `1.5px solid ${PURPLE}`,
              }}
            >
              {!isLavenderFilled && <CornerHandles />}
            </div>
          )}

          {/* Pastel Cream-Yellow Backing Card (Bottom-Left) */}
          {mobileCreamDrag && (
            <div
              className="absolute transition-colors duration-200"
              style={{
                left: mobileCreamDrag.x,
                top: mobileCreamDrag.y,
                width: mobileCreamDrag.w,
                height: mobileCreamDrag.h,
                borderRadius: "24px",
                backgroundColor: isCreamFilled ? "#fef0b6" : "rgba(254, 240, 182, 0.35)",
                border: isCreamFilled ? "none" : `1.5px solid ${GOLD}`,
              }}
            >
              {!isCreamFilled && <CornerHandles color={GOLD} />}
            </div>
          )}

          {/* Portrait Cutout Stage (x=81, y=216, w=246, h=348) */}
          {mobilePortraitDrag && (
            <div
              className="absolute overflow-hidden transition-all duration-300 z-10"
              style={{
                left: mobilePortraitDrag.x,
                top: mobilePortraitDrag.y,
                width: mobilePortraitDrag.w,
                height: mobilePortraitDrag.h,
                borderRadius: "140px",
                backgroundColor: isMobileImageDropped
                  ? "transparent"
                  : "rgba(236, 232, 250, 0.35)",
                border: isMobileImageDropped ? "none" : `1.5px solid ${PURPLE}`,
              }}
            >
              {!isMobileImageDropped && <CornerHandles />}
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
                  className="w-full h-full object-cover rounded-[140px] animate-drop-bounce"
                />
              )}
            </div>
          )}

          {/* Tilted UI/UX Designer Pill (Bottom-Left overlap, +7deg) */}
          {mobileUiuxDrag && (
            <div
              className="absolute z-20 flex items-center justify-center transition-colors"
              style={{
                left: mobileUiuxDrag.x,
                top: mobileUiuxDrag.y,
                width: mobileUiuxDrag.w,
                height: mobileUiuxDrag.h,
                borderRadius: "8px",
                transform: isMobileUiuxColor ? "rotate(7deg)" : "none",
                backgroundColor: isMobileUiuxColor
                  ? "#8364fc"
                  : "rgba(236, 232, 250, 0.45)",
                borderColor: isMobileUiuxColor ? "#ffffff" : PURPLE,
                borderStyle: "solid",
                borderWidth: isMobileUiuxColor ? "2.5px" : "1.5px",
                boxShadow: isMobileUiuxColor ? "0px 4px 10px rgba(0,0,0,0.22)" : "none",
              }}
            >
              {!isMobileUiuxColor && <CornerHandles color={PURPLE} />}
              {isMobileUiuxColor && (
                <span className="font-['Architects_Daughter'] text-[15.5px] leading-[1.2] text-white whitespace-nowrap">
                  {mobileUiuxText.text}
                </span>
              )}
            </div>
          )}

          {/* Tilted Product Designer Pill (Bottom-Right overlap, -10deg) */}
          {mobileProductDrag && (
            <div
              className="absolute z-20 flex items-center justify-center transition-colors"
              style={{
                left: mobileProductDrag.x,
                top: mobileProductDrag.y,
                width: mobileProductDrag.w,
                height: mobileProductDrag.h,
                borderRadius: "8px",
                transform: isMobileProductColor ? "rotate(-10deg)" : "none",
                backgroundColor: isMobileProductColor
                  ? "#ee3f64"
                  : "rgba(255, 228, 234, 0.45)",
                borderColor: isMobileProductColor ? "#ffffff" : PINK,
                borderStyle: "solid",
                borderWidth: isMobileProductColor ? "2.5px" : "1.5px",
                boxShadow: isMobileProductColor ? "0px 4px 10px rgba(0,0,0,0.22)" : "none",
              }}
            >
              {!isMobileProductColor && <CornerHandles color={PINK} />}
              {isMobileProductColor && (
                <span className="font-['Architects_Daughter'] text-[15.5px] leading-[1.2] text-white whitespace-nowrap">
                  {mobileProductText.text}
                </span>
              )}
            </div>
          )}

          {/* Framed Bio Selection Box with 4 Corner Drag Handles (x=13, y=593, w=364, h=148) */}
          {mobileBioDrag && (
            <div
              className="absolute px-7 py-6"
              style={{
                left: mobileBioDrag.x,
                top: mobileBioDrag.y,
                width: mobileBioDrag.w,
                height: mobileBioDrag.h,
                border: isBioFramed ? "none" : `1.5px solid ${PURPLE}`,
                backgroundColor: isBioFramed ? "transparent" : "rgba(255,255,255,0.45)",
              }}
            >
              {!isBioFramed ? (
                <CornerHandles />
              ) : (
                <>
                  <div className="absolute left-0 top-0 w-[20px] h-[20px] bg-[#d9d9d9] border-[2px] border-black" />
                  <div className="absolute right-0 top-0 w-[20px] h-[20px] bg-[#d9d9d9] border-[2px] border-black" />
                  <div className="absolute left-[20px] right-[20px] top-[9px] h-[2px] bg-black" />
                  <div className="absolute left-[9px] top-[20px] bottom-[20px] w-[2px] bg-black" />
                  <div className="absolute right-[9px] top-[20px] bottom-[20px] w-[2px] bg-black" />
                  <div className="absolute left-0 bottom-0 w-[20px] h-[20px] bg-[#d9d9d9] border-[2px] border-black" />
                  <div className="absolute right-0 bottom-0 w-[20px] h-[20px] bg-[#d9d9d9] border-[2px] border-black" />
                  <div className="absolute left-[20px] right-[20px] bottom-[9px] h-[2px] bg-black" />
                </>
              )}
              <p className="font-['Almarena_Neue',sans-serif] text-[15.5px] leading-[1.45] text-[#111111] text-left">
                {mobileBioText.text}
                {mobileBioText.isTyping && (
                  <span className="inline-block w-[1.5px] h-[14px] bg-black ml-0.5 animate-pulse" />
                )}
              </p>
            </div>
          )}

          {/* Black Pill CTA Button ("Let's talk design ↗") */}
          {mobileCtaDrag && (
            <div
              className="absolute flex items-center justify-center gap-3.5 transition-colors"
              style={{
                left: mobileCtaDrag.x,
                top: mobileCtaDrag.y,
                width: mobileCtaDrag.w,
                height: mobileCtaDrag.h,
                borderRadius: "9999px",
                backgroundColor: isCtaFilled ? "#171717" : "rgba(23, 23, 23, 0.12)",
                border: isCtaFilled ? "none" : `1.5px solid ${PINK}`,
                boxShadow: isCtaFilled ? "0 8px 20px rgba(0,0,0,0.18)" : "none",
              }}
            >
              {!isCtaFilled && <CornerHandles color={PINK} />}
              {isCtaFilled && (
                <>
                  <span className="font-['Architects_Daughter'] text-[16px] text-white leading-none whitespace-nowrap">
                    {mobileCtaText.text}
                  </span>
                  {mobileCtaText.isDone && (
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 18 18"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 13L13 5M13 5H6.5M13 5V11.5" />
                    </svg>
                  )}
                </>
              )}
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
  viewportWidth: number,
  state: {
    navDrag: DragBoxState | null;
    lavenderDrag: DragBoxState | null;
    creamDrag: DragBoxState | null;
    productDrag: DragBoxState | null;
    uiuxDrag: DragBoxState | null;
    portraitDrag: DragBoxState | null;
    bioDrag: DragBoxState | null;
    ctaDrag: DragBoxState | null;
  }
): CursorViewProps[] {
  const tagScale = elapsed < 7.0 ? 1 : Math.max(0, 1 - (elapsed - 7.0) / 0.45);
  const isPostBuild = elapsed >= 7.5;

  // Kanak (#8364fc): Nav -> Lavender backing card -> UI/UX Designer pill
  let kanak = { x: -40, y: 80, isIBeam: false, actionText: "" };
  if (elapsed < 0.25) {
    kanak = { x: -40, y: 80, isIBeam: false, actionText: "" };
  } else if (elapsed < 1.0 && state.navDrag) {
    kanak = { x: state.navDrag.currentX, y: state.navDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 1.5 && state.lavenderDrag) {
    kanak = { x: state.lavenderDrag.currentX, y: state.lavenderDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 2.0) {
    kanak = { x: 110, y: 440, isIBeam: false, actionText: "" };
  } else if (elapsed < 2.6 && state.uiuxDrag) {
    kanak = { x: state.uiuxDrag.currentX, y: state.uiuxDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.4) {
    kanak = { x: 145, y: 458, isIBeam: !isPostBuild, actionText: "Type" };
  } else {
    kanak = { x: 185, y: 452, isIBeam: false, actionText: "" };
  }

  // Alex (#ee3f64): Cream-yellow backing card -> Product Designer pill -> Let's talk design CTA
  let alex = { x: 420, y: 360, isIBeam: false, actionText: "" };
  if (elapsed < 1.1) {
    alex = { x: 420, y: 360, isIBeam: false, actionText: "" };
  } else if (elapsed < 1.4 && state.creamDrag) {
    alex = { x: state.creamDrag.currentX, y: state.creamDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 2.0 && state.productDrag) {
    alex = { x: state.productDrag.currentX, y: state.productDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 2.8) {
    alex = { x: 280, y: 554, isIBeam: !isPostBuild, actionText: "Type" };
  } else if (elapsed < 4.8) {
    alex = { x: 245, y: 585, isIBeam: false, actionText: "" };
  } else if (elapsed < 5.4 && state.ctaDrag) {
    alex = { x: state.ctaDrag.currentX, y: state.ctaDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 6.2) {
    alex = { x: 225, y: 778, isIBeam: !isPostBuild, actionText: "Type" };
  } else {
    alex = { x: 255, y: 775, isIBeam: false, actionText: "" };
  }

  // Kai (#e3bf65): Portrait Cutout Frame -> Drop Image
  let kai = { x: 200, y: -40, isIBeam: false, actionText: "" };
  if (elapsed < 0.3) {
    kai = { x: 200, y: -40, isIBeam: false, actionText: "" };
  } else if (elapsed < 1.3 && state.portraitDrag) {
    kai = { x: state.portraitDrag.currentX, y: state.portraitDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else if (elapsed < 3.5) {
    kai = { x: 204, y: 380, isIBeam: false, actionText: "Drop image" };
  } else {
    kai = { x: 240, y: 410, isIBeam: false, actionText: "" };
  }

  // Dev (#9d80fe): Heading Type -> Framed Bio Box -> Bio Text
  let dev = { x: -40, y: 200, isIBeam: false, actionText: "" };
  if (elapsed < 1.0) {
    dev = { x: -40, y: 200, isIBeam: false, actionText: "" };
  } else if (elapsed < 1.7) {
    dev = { x: 175, y: 155, isIBeam: !isPostBuild, actionText: "Type" };
  } else if (elapsed < 2.5) {
    dev = { x: 24, y: 595, isIBeam: false, actionText: "" };
  } else if (elapsed < 3.1 && state.bioDrag) {
    dev = { x: state.bioDrag.currentX, y: state.bioDrag.currentY, isIBeam: false, actionText: "Draw" };
  } else {
    dev = { x: 205, y: 668, isIBeam: !isPostBuild, actionText: "Type" };
  }

  if (elapsed < 7.6) {
    return [
      { id: "kanak", name: "Kanak", color: PURPLE, ...kanak, tagScale },
      { id: "alex", name: "Alex", color: PINK, ...alex, tagScale },
      { id: "kai", name: "Kai", color: GOLD, ...kai, tagScale },
      { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...dev, tagScale },
    ];
  }

  // Mobile Flock (7.6s -> 10.5s): Gather -> Hover Swirl -> Accelerating Curved Exit
  const mobileScale = Math.min(1, Math.max(0.5, viewportWidth / 390));
  const mobExitX = 195 - (viewportWidth / 2 + 160) / mobileScale;
  const mobExitY = -160 / mobileScale;

  return buildFlockArrows(elapsed, {
    idPrefix: "mob-arrow",
    count: 10,
    anchors: [
      { x: 185, y: 452 }, // 0: Kanak (UI/UX)
      { x: 255, y: 775 }, // 1: Alex (CTA / Product)
      { x: 240, y: 410 }, // 2: Kai (Portrait)
      { x: 205, y: 668 }, // 3: Dev (Framed Bio)
    ],
    gatherCenter: { x: 195, y: 310 },
    hoverMid: { x: 225, y: 215 },
    hoverEnd: { x: 165, y: 185 },
    exitControl: { x: 55, y: 45 },
    exitTarget: { x: mobExitX, y: mobExitY },
    orbitBaseRx: 18,
    orbitBaseRy: 14,
    bloomRadius: 20,
    toScreen: (x, y) => ({
      sx: viewportWidth / 2 + (x - 195) * mobileScale,
      sy: y * mobileScale,
    }),
  });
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
    <div
      className="absolute pointer-events-none z-50"
      style={{
        transform: `translate3d(${x}px, ${y}px, 0)`,
        willChange: "transform, opacity",
        opacity,
      }}
    >
      {/* Short fading trail during swirl & curved exit */}
      {trail?.map((t, idx) => (
        <div
          key={idx}
          className="absolute left-0 top-0 pointer-events-none"
          style={{
            transform: `translate3d(${t.dx}px, ${t.dy}px, 0) scale(${t.scale}) rotate(${t.rotation}deg)`,
            transformOrigin: "4px 4px",
            opacity: t.opacity,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="M0.5 0.5L6.5 15.5L9.2 9.2L15.5 6.5L0.5 0.5Z"
              fill={color}
            />
          </svg>
        </div>
      ))}
      {/* Pointer Graphic: Normal cursor size (16x16) with tumbling rotation */}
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
            transformOrigin: "4px 4px",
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

      {/* Collaborator Name Tag: shrinks away smoothly leaving only tumbling arrows */}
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
  );
}
