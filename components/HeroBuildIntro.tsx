"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { onSplashDone, markHeroBuildDone } from "@/lib/splashSignal";

// Palette specifications
const PURPLE = "#8364fc";
const PINK = "#ee3f64";
const GREEN = "#1fad4e";
const GOLD = "#e3bf65";
const DARK_PURPLE = "#4a3f7a";
const ACCENT_VIOLET = "#9d80fe";

interface CursorDef {
  id: string;
  name: string;
  color: string;
  start: { x: number; y: number };
}

const DESKTOP_CURSORS: CursorDef[] = [
  { id: "kanak", name: "Kanak", color: PURPLE, start: { x: -60, y: 70 } },
  { id: "alex", name: "Alex", color: PINK, start: { x: 1500, y: 50 } },
  { id: "sam", name: "Sam", color: GREEN, start: { x: -60, y: 480 } },
  { id: "kai", name: "Kai", color: GOLD, start: { x: 720, y: -60 } },
  { id: "robin", name: "Robin", color: DARK_PURPLE, start: { x: 1500, y: 620 } },
  { id: "dev", name: "Dev", color: ACCENT_VIOLET, start: { x: 550, y: 920 } },
];

const MOBILE_CURSORS: CursorDef[] = [
  { id: "kanak", name: "Kanak", color: PURPLE, start: { x: -40, y: 80 } },
  { id: "alex", name: "Alex", color: PINK, start: { x: 420, y: 60 } },
  { id: "kai", name: "Kai", color: GOLD, start: { x: 200, y: -40 } },
  { id: "sam", name: "Sam", color: GREEN, start: { x: -40, y: 500 } },
];

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function quadraticBezier(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  t: number
) {
  const oneMinusT = 1 - t;
  return {
    x: oneMinusT * oneMinusT * p0.x + 2 * oneMinusT * t * p1.x + t * t * p2.x,
    y: oneMinusT * oneMinusT * p0.y + 2 * oneMinusT * t * p1.y + t * t * p2.y,
  };
}

export default function HeroBuildIntro() {
  const [active, setActive] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);

  // Time in seconds from 0 to 15.0s
  const [elapsed, setElapsed] = useState(0);

  // Skip / completion ref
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

    // Clean up document attributes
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

    // Only on home page
    const pathname = window.location.pathname;
    if (pathname !== "/" && pathname !== "") {
      finish();
      return;
    }

    // Check force intro override (?intro=1)
    const search = window.location.search;
    const forceIntro = search.includes("intro=1");

    // Check if previously played in this session
    let hasPlayed = false;
    try {
      hasPlayed = !!sessionStorage.getItem("hero_build_played");
    } catch {
      // ignore
    }

    // Check prefers-reduced-motion
    const prefersReducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if ((hasPlayed && !forceIntro) || prefersReducedMotion) {
      finish();
      return;
    }

    // Check viewport size
    const checkViewport = () => {
      setIsDesktop(window.innerWidth >= 1280);
    };
    checkViewport();
    window.addEventListener("resize", checkViewport, { passive: true });

    // Arm the hero once client confirmed intro will run
    let isCancelled = false;

    async function startIntroSequence() {
      // Wait for splash screen to complete
      await onSplashDone();
      if (isCancelled || isFinishedRef.current) return;

      // Small tick to ensure splash elements are hidden
      await new Promise((r) => requestAnimationFrame(r));
      if (isCancelled || isFinishedRef.current) return;

      // Arm building mode
      document.documentElement.setAttribute("data-hero-building", "true");
      document.documentElement.classList.add("hero-building");
      setActive(true);

      // Skip event listeners (click, keydown, scroll, wheel, touchmove)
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

      // Safety timeout: force finish after 15.5s
      const safetyTimer = setTimeout(() => {
        finish();
      }, 15500);

      // Start animation loop
      startTimeRef.current = performance.now();

      const loop = (now: number) => {
        if (isFinishedRef.current) return;
        const currentSec = (now - (startTimeRef.current || now)) / 1000;
        setElapsed(currentSec);

        // At 11.2s: mark build done so underlying real hero becomes active
        if (currentSec >= 11.2 && !document.documentElement.classList.contains("hero-build-done")) {
          document.documentElement.removeAttribute("data-hero-building");
          document.documentElement.classList.remove("hero-building");
          document.documentElement.classList.add("hero-build-done");
          markHeroBuildDone();
        }

        // At 15.0s: end overlay completely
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
// DESKTOP BUILD SCENE (1440px Canvas)
// ─────────────────────────────────────────────────────────────────────────────

function DesktopBuildScene({ elapsed }: { elapsed: number }) {
  // Phase timers
  // 0.0s - 1.2s: Cursors fly in
  // 1.2s - 3.2s: Wireframe boxes & guide lines
  // 3.2s - 7.2s: Typing text & role badges
  // 7.2s - 10.0s: Portrait & stickers drop in
  // 10.0s - 12.0s: Wireframes & badges fade out
  // 12.0s - 15.0s: Playful swarm & exit

  const isWireframePhase = elapsed >= 1.2;
  const isTypingPhase = elapsed >= 3.2;
  const isAssetsPhase = elapsed >= 7.2;
  const isCleanPhase = elapsed >= 10.0;
  const isSwarmPhase = elapsed >= 12.0;
  const isContentHandedOff = elapsed >= 11.2;

  // Fade out of wireframe outlines/badges: 10.0s - 11.2s
  const outlineOpacity = isCleanPhase ? Math.max(0, 1 - (elapsed - 10.0) / 1.2) : 1;

  // Typing progress calculations
  // Heading: 4.0s - 5.6s (1.6s duration)
  const headingTime = Math.max(0, Math.min(1, (elapsed - 4.0) / 1.6));
  const fullHeadingL1 = "Hey,";
  const fullHeadingL2 = "I’m Kanak!";
  const headingL1Count = Math.floor(headingTime * 2 * fullHeadingL1.length);
  const headingL2Count =
    headingTime > 0.5 ? Math.floor((headingTime - 0.5) * 2 * fullHeadingL2.length) : 0;
  const headingTextL1 = fullHeadingL1.slice(0, Math.min(fullHeadingL1.length, headingL1Count));
  const headingTextL2 = fullHeadingL2.slice(0, Math.min(fullHeadingL2.length, headingL2Count));
  const isHeadingTyping = elapsed >= 4.0 && elapsed < 5.8;

  // Nav links: 3.2s - 4.2s
  const navLinksRevealed = [
    elapsed >= 3.4,
    elapsed >= 3.65,
    elapsed >= 3.9,
    elapsed >= 4.15,
  ];

  // Role badges appearance: pink at 5.2s, purple at 5.6s
  const showPinkBadge = elapsed >= 5.2;
  const showPurpleBadge = elapsed >= 5.6;

  // Bio card typing: 5.8s - 7.4s
  const bioFullText =
    "I design experiences that live at the edge of instinct and intention where every detail has a purpose.";
  const bioTime = Math.max(0, Math.min(1, (elapsed - 5.8) / 1.6));
  const bioCharCount = Math.floor(bioTime * bioFullText.length);
  const bioTypedText = bioFullText.slice(0, bioCharCount);
  const isBioTyping = elapsed >= 5.8 && elapsed < 7.5;

  // Portrait transition: 7.2s - 8.4s
  const portraitRealOpacity = isAssetsPhase ? Math.min(1, (elapsed - 7.2) / 1.2) : 0;

  // Stickers appearance
  const showStamp = elapsed >= 8.0;
  const showPen = elapsed >= 8.6;
  const showGoldRail = elapsed >= 9.0;

  // Wireframe boxes sequentially appearing between 1.2s and 3.0s
  const showNavWireframe = elapsed >= 1.2;
  const showPortraitWireframe = elapsed >= 1.6;
  const showHeadingWireframe = elapsed >= 1.9;
  const showRoleWireframes = elapsed >= 2.3;
  const showBioWireframe = elapsed >= 2.6;
  const showStampWireframe = elapsed >= 2.9;

  // Smart snap guides between 1.8s and 4.0s
  const showGuideH = elapsed >= 1.9 && elapsed < 4.2;
  const showGuideV = elapsed >= 2.6 && elapsed < 4.5;

  // Cursor positions calculation
  const cursors = getDesktopCursorPositions(elapsed, isSwarmPhase);

  return (
    <div className="relative w-full h-full flex justify-center">
      {/* 1440px Centered Canvas */}
      <div className="relative w-[1440px] h-[900px] shrink-0">
        {/* ===================================================================
            1. WIREFRAME OUTLINES, HANDLES & SIZE BADGES
            =================================================================== */}
        {isWireframePhase && (
          <div
            className="absolute inset-0 transition-opacity duration-300 pointer-events-none"
            style={{ opacity: outlineOpacity }}
          >
            {/* Nav Bar Wireframe */}
            {showNavWireframe && (
              <div
                className="absolute left-[176px] top-[31px] w-[1088px] h-[58px] border-[1.5px] border-[#8364fc] rounded-[20px]"
                style={{ backgroundColor: "rgba(236, 232, 250, 0.15)" }}
              >
                <CornerHandles />
                <SizeBadge text="1088 × 58" position="bottom" />

                {/* Logo Box */}
                <div className="absolute left-[20px] top-[12.5px] w-[65px] h-[33px] border border-[#8364fc] border-dashed rounded-[4px] bg-[#ece8fa]/40">
                  <span className="absolute -top-4 left-0 text-[9px] text-[#8364fc] font-mono">
                    65 × 33
                  </span>
                </div>

                {/* Nav Links Box */}
                <div className="absolute left-[394.5px] top-[19px] w-[235px] h-[20px] border border-[#8364fc] border-dashed rounded-[4px] bg-[#ece8fa]/30">
                  <span className="absolute -top-4 left-0 text-[9px] text-[#8364fc] font-mono">
                    235 × 20
                  </span>
                </div>

                {/* Hanging Unit Box */}
                <div className="absolute left-[939px] top-[19px] w-[129px] h-[87px] border border-[#8364fc] border-dashed rounded-[6px] bg-[#ece8fa]/30">
                  <span className="absolute -bottom-4 right-0 text-[9px] text-[#8364fc] font-mono">
                    129 × 87
                  </span>
                </div>
              </div>
            )}

            {/* Smart Snap Guides */}
            {showGuideH && (
              <div
                className="absolute left-[450px] top-[260px] w-[600px] h-[1px] border-t border-dashed border-[#8364fc]/80"
                style={{ animation: "pulse 1.5s infinite ease-in-out" }}
              >
                <span className="absolute -top-2.5 left-[200px] bg-[#8364fc] text-white text-[9px] font-mono px-1 rounded">
                  snap Y: 260
                </span>
              </div>
            )}
            {showGuideV && (
              <div
                className="absolute left-[933px] top-[180px] w-[1px] h-[450px] border-l border-dashed border-[#ee3f64]/80"
                style={{ animation: "pulse 1.5s infinite ease-in-out" }}
              >
                <span className="absolute top-[160px] left-1 bg-[#ee3f64] text-white text-[9px] font-mono px-1 rounded">
                  align X: 933
                </span>
              </div>
            )}

            {/* Frame 33 Hero Container Elements */}
            <div className="absolute left-[213px] top-[153px] w-[1013.48px] h-[657px]">
              {/* Portrait Placeholder Box */}
              {showPortraitWireframe && (
                <div
                  className="absolute left-[283px] top-0 w-[410px] h-[580px] rounded-[229.67px] border-[1.5px] border-[#8364fc] overflow-hidden"
                  style={{
                    backgroundColor: "#ece8fa",
                    transition: "background-color 0.4s ease-out",
                  }}
                >
                  <CornerHandles />
                  <SizeBadge text="410 × 580" position="bottom" />
                  {/* Subtle placeholder cross-grid */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-25">
                    <div className="w-[120px] h-[120px] border border-dashed border-[#8364fc] rounded-full" />
                  </div>
                </div>
              )}

              {/* Heading Area Box */}
              {showHeadingWireframe && (
                <div className="absolute left-[640px] top-[62.7px] w-[265.57px] h-[120px] border-[1.5px] border-[#8364fc] rounded-[6px] bg-[#ece8fa]/30">
                  <CornerHandles />
                  <SizeBadge text="266 × 120" position="top" />
                </div>
              )}

              {/* Pink Role Badge Box */}
              {showRoleWireframes && (
                <div className="absolute left-[736.7px] top-[227px] w-[192.3px] h-[63.4px] border-[1.5px] border-[#ee3f64] rounded-[8px] bg-[#ee3f64]/10">
                  <CornerHandles color="#ee3f64" />
                  <SizeBadge text="192 × 63" color="#ee3f64" position="bottom" />
                </div>
              )}

              {/* Purple Role Badge Box */}
              {showRoleWireframes && (
                <div className="absolute left-[49px] top-[401.9px] w-[182.5px] h-[59px] border-[1.5px] border-[#8364fc] rounded-[9px] bg-[#8364fc]/10">
                  <CornerHandles color="#8364fc" />
                  <SizeBadge text="182 × 59" color="#8364fc" position="bottom" />
                </div>
              )}

              {/* Tagline Bio Box */}
              {showBioWireframe && (
                <div className="absolute left-[720px] top-[368px] w-[280.5px] h-[122.4px] border-[1.5px] border-[#8364fc] rounded-[8px] bg-[#ece8fa]/40">
                  <CornerHandles />
                  <SizeBadge text="280 × 122" position="bottom" />
                </div>
              )}

              {/* Location Stamp Box */}
              {showStampWireframe && (
                <div className="absolute left-[49px] top-[62px] w-[172px] h-[180px] border-[1.5px] border-[#8364fc] border-dashed rounded-[10px] bg-[#ece8fa]/30">
                  <SizeBadge text="172 × 180" position="bottom" />
                </div>
              )}

              {/* Pen Tool Box */}
              {showStampWireframe && (
                <div className="absolute left-[179px] top-[197px] w-[75.5px] h-[75.5px] border-[1.5px] border-[#8364fc] border-dashed rounded-[8px] bg-[#ece8fa]/30">
                  <SizeBadge text="75 × 75" position="top" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            2. REAL CONTENT BEING TYPED & REVEALED
            (Handoff to real hero DOM at 11.2s when building is done)
            =================================================================== */}
        {!isContentHandedOff && (
          <>
            {/* Nav Container Content */}
            {showNavWireframe && (
              <div className="absolute left-[176px] top-[31px] w-[1088px] h-[58px] bg-white rounded-[20px] shadow-[0px_4px_5px_rgba(0,0,0,0.25)] flex items-center pointer-events-none">
                {/* Logo */}
                <div className="absolute left-[20px] top-[12.5px] w-[65px] h-[33px]">
                  <img
                    src="/assets/logo-nav-vectorized.svg"
                    alt="Kanak Logo"
                    className="w-full h-full object-contain block"
                  />
                </div>

                {/* Nav Links typing in */}
                <nav className="absolute left-[394.5px] top-[19px] w-[235px] h-[20px] flex items-center justify-between font-['Almarena_Neue',sans-serif] text-[15px] leading-[20px] text-black">
                  <span className={`transition-opacity duration-200 ${navLinksRevealed[0] ? "opacity-100" : "opacity-0"}`}>
                    Work
                  </span>
                  <span className={`transition-opacity duration-200 ${navLinksRevealed[1] ? "opacity-100" : "opacity-0"}`}>
                    Resume
                  </span>
                  <span className={`transition-opacity duration-200 ${navLinksRevealed[2] ? "opacity-100" : "opacity-0"}`}>
                    About
                  </span>
                  <span className={`transition-opacity duration-200 ${navLinksRevealed[3] ? "opacity-100" : "opacity-0"}`}>
                    Contact
                  </span>
                </nav>

                {/* Hanging Rail & Icons dropping in */}
                {showGoldRail && (
                  <div
                    className="absolute left-[939px] top-[19px] animate-drop-bounce"
                    style={{ transformOrigin: "top center" }}
                  >
                    <div className="relative w-[129px] h-[87px]">
                      <div className="absolute left-0 top-0 w-[129px] h-[20px] bg-[#e3bf65] border border-[#3d2b0e] rounded-[20px]" />
                      <img
                        src="/assets/nav-hooks.svg"
                        alt=""
                        className="absolute left-[1.5px] top-[2px] w-[126px] h-[16px]"
                      />
                      {/* LinkedIn */}
                      <div className="absolute left-[14.5px] top-[13px] w-[40px] h-[74px]">
                        <div className="absolute left-[19.5px] top-0 w-px h-[34px] bg-[#3d2b0e]" />
                        <img
                          src="/assets/nav-linkedin.png"
                          alt=""
                          className="absolute left-0 top-[34px] w-[40px] h-[40px] rounded-[10px] shadow"
                        />
                      </div>
                      {/* Behance */}
                      <div className="absolute left-[74.5px] top-[15px] w-[40px] h-[72px]">
                        <div className="absolute left-[19.5px] top-0 w-px h-[32px] bg-[#3d2b0e]" />
                        <img
                          src="/assets/nav-behance.png"
                          alt=""
                          className="absolute left-0 top-[32px] w-[40px] h-[40px] rounded-[10px] shadow"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Hero Section Content (Frame 33) */}
            <div className="absolute left-[213px] top-[153px] w-[1013.48px] h-[657px] pointer-events-none">
              {/* Portrait: Crossfades from placeholder to real illustration */}
              {showPortraitWireframe && (
                <div className="absolute left-[283px] top-0 w-[410px] h-[580px] rounded-[229.67px] overflow-hidden">
                  <img
                    src="/assets/des-ida-gner2.png"
                    alt="Portrait"
                    className="w-full h-full object-cover rounded-[229.67px] transition-opacity duration-700 ease-out"
                    style={{ opacity: portraitRealOpacity }}
                  />
                </div>
              )}

              {/* Heading Typed Text */}
              {isTypingPhase && (
                <div className="absolute left-[640px] top-[62.7px] w-[265.57px] font-['Architects_Daughter'] text-[44.96px] leading-[59.53px] text-black capitalize">
                  <p className="mb-0 inline-block">
                    {headingTextL1}
                    {isHeadingTyping && headingTime <= 0.5 && (
                      <span className="inline-block w-[2px] h-[0.9em] bg-[#8364fc] ml-1 animate-pulse" />
                    )}
                  </p>
                  <br />
                  <p className="inline-block">
                    {headingTextL2}
                    {isHeadingTyping && headingTime > 0.5 && (
                      <span className="inline-block w-[2px] h-[0.9em] bg-[#8364fc] ml-1 animate-pulse" />
                    )}
                  </p>
                </div>
              )}

              {/* Pink Role Badge: "Product Designer" */}
              {showPinkBadge && (
                <div
                  className="absolute left-[736.7px] top-[227px] w-[192.3px] h-[63.4px] bg-[#ee3f64] border-[3.6px] border-white rounded-[7.2px] shadow-[0px_2.88px_7.2px_rgba(0,0,0,0.25)] flex items-center justify-center animate-drop-bounce"
                  style={{ transformOrigin: "bottom left" }}
                >
                  <span className="font-['Architects_Daughter'] text-[18px] text-white">
                    Product Designer
                  </span>
                </div>
              )}

              {/* Purple Role Badge: "UI/UX Designer" */}
              {showPurpleBadge && (
                <div
                  className="absolute left-[49px] top-[401.9px] w-[182.5px] h-[59px] bg-[#8364fc] border-[4.54px] border-white rounded-[9.08px] shadow-[0px_3.63px_9.08px_rgba(0,0,0,0.25)] flex items-center justify-center animate-drop-bounce"
                  style={{ transformOrigin: "top right" }}
                >
                  <span className="font-['Architects_Daughter'] text-[18.16px] text-white">
                    UI/UX Designer
                  </span>
                </div>
              )}

              {/* Tagline Bio Box Typed Text */}
              {elapsed >= 5.8 && (
                <div className="absolute left-[720px] top-[368px] w-[280.5px] h-[122.4px]">
                  {/* Bio framing lines */}
                  <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                    <div className="flex items-center justify-between w-full h-[17.7px]">
                      <div className="w-[17.7px] h-[17.7px] bg-[#d9d9d9] border-[1.8px] border-black shrink-0" />
                      <img src="/assets/line-4.svg" alt="" className="w-[246px]" />
                      <div className="w-[17.7px] h-[17.7px] bg-[#d9d9d9] border-[1.8px] border-black shrink-0" />
                    </div>
                    <div className="flex items-center justify-between w-full h-[17.7px]">
                      <div className="w-[17.7px] h-[17.7px] bg-[#d9d9d9] border-[1.8px] border-black shrink-0" />
                      <img src="/assets/line-4.svg" alt="" className="w-[246px]" />
                      <div className="w-[17.7px] h-[17.7px] bg-[#d9d9d9] border-[1.8px] border-black shrink-0" />
                    </div>
                  </div>
                  <div className="absolute left-[9px] top-[16px] w-[264px] h-[91px] pointer-events-none">
                    <img src="/assets/frame-37.svg" alt="" className="w-full h-full block" />
                  </div>
                  <div className="absolute left-[28px] top-[25px] w-[226.4px] font-['Almarena_Neue',sans-serif] text-[14px] leading-[20px] text-black">
                    {bioTypedText}
                    {isBioTyping && (
                      <span className="inline-block w-[1.5px] h-[0.9em] bg-black ml-0.5 animate-pulse" />
                    )}
                  </div>
                </div>
              )}

              {/* Location Stamp Landing */}
              {showStamp && (
                <div
                  className="absolute left-[49px] top-[62px] w-[172px] h-[180px] animate-drop-bounce"
                  style={{ transformOrigin: "center center" }}
                >
                  <img
                    src="/assets/union.svg"
                    alt="Stamp frame"
                    className="absolute inset-0 w-full h-full block"
                  />
                  <div className="absolute top-[18px] left-[18px] right-[18px] flex justify-between font-['Architects_Daughter'] text-[15px] leading-[18.2px] text-black">
                    <span>India</span>
                    <span className="min-w-[55px] text-right">2:12 pm</span>
                  </div>
                  <div className="absolute left-[35.5px] top-[39px] w-[101px] h-[101px]">
                    <img
                      src="/assets/hawa-mahal.png"
                      alt="Hawa Mahal"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="absolute bottom-[15px] left-0 right-0 text-center font-['Architects_Daughter'] text-[15px] leading-[18.2px] text-black">
                    Jaipur, Rajasthan
                  </div>
                </div>
              )}

              {/* Pen Tool Landing */}
              {showPen && (
                <div
                  className="absolute left-[179px] top-[197px] w-[104px] h-[104px] flex items-center justify-center animate-drop-bounce"
                  style={{ transformOrigin: "center center" }}
                >
                  <div className="rotate-[-32.09deg] w-[75.5px] h-[75.5px]">
                    <img
                      src="/assets/pen-tool.png"
                      alt="Pen tool"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ===================================================================
            3. COLLABORATOR CURSORS WITH NATURAL FLIGHT & TYPING I-BEAMS
            =================================================================== */}
        {cursors.map((c) => (
          <CollaboratorCursorView key={c.id} cursor={c} />
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MOBILE BUILD SCENE (< 1280px Fluid Canvas)
// ─────────────────────────────────────────────────────────────────────────────

function MobileBuildScene({ elapsed }: { elapsed: number }) {
  const isWireframePhase = elapsed >= 1.2;
  const isTypingPhase = elapsed >= 3.2;
  const isAssetsPhase = elapsed >= 7.2;
  const isCleanPhase = elapsed >= 10.0;
  const isSwarmPhase = elapsed >= 12.0;
  const isContentHandedOff = elapsed >= 11.2;

  const outlineOpacity = isCleanPhase ? Math.max(0, 1 - (elapsed - 10.0) / 1.2) : 1;

  // Heading typing
  const headingTime = Math.max(0, Math.min(1, (elapsed - 4.0) / 1.6));
  const fullHeadingL1 = "Hey,";
  const fullHeadingL2 = "I’m Kanak!";
  const headingL1Count = Math.floor(headingTime * 2 * fullHeadingL1.length);
  const headingL2Count =
    headingTime > 0.5 ? Math.floor((headingTime - 0.5) * 2 * fullHeadingL2.length) : 0;
  const headingTextL1 = fullHeadingL1.slice(0, Math.min(fullHeadingL1.length, headingL1Count));
  const headingTextL2 = fullHeadingL2.slice(0, Math.min(fullHeadingL2.length, headingL2Count));
  const isHeadingTyping = elapsed >= 4.0 && elapsed < 5.8;

  // Role badges & bio
  const showPinkBadge = elapsed >= 5.2;
  const showPurpleBadge = elapsed >= 5.6;
  const portraitRealOpacity = isAssetsPhase ? Math.min(1, (elapsed - 7.2) / 1.2) : 0;
  const showStamp = elapsed >= 8.0;
  const showPen = elapsed >= 8.6;

  // Mobile cursors
  const cursors = getMobileCursorPositions(elapsed, isSwarmPhase);

  return (
    <div className="relative w-full h-full flex flex-col items-center pt-8 px-4 pointer-events-none">
      {!isContentHandedOff && (
        <div className="relative w-full max-w-[480px] flex flex-col items-center gap-6">
          {/* Wireframe Heading */}
          <div className="relative w-full min-h-[85px] text-center flex flex-col items-center justify-center">
            {isWireframePhase && (
              <div
                className="absolute inset-0 border-[1.5px] border-[#8364fc] rounded-[6px] pointer-events-none transition-opacity"
                style={{ opacity: outlineOpacity }}
              >
                <CornerHandles />
                <SizeBadge text="320 × 90" position="top" />
              </div>
            )}
            {isTypingPhase && (
              <div className="font-['Architects_Daughter'] text-[34px] leading-tight text-black capitalize">
                <p className="mb-0">
                  {headingTextL1}
                  {isHeadingTyping && headingTime <= 0.5 && (
                    <span className="inline-block w-[2px] h-[0.9em] bg-[#8364fc] ml-1 animate-pulse" />
                  )}
                </p>
                <p>
                  {headingTextL2}
                  {isHeadingTyping && headingTime > 0.5 && (
                    <span className="inline-block w-[2px] h-[0.9em] bg-[#8364fc] ml-1 animate-pulse" />
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Role Badges */}
          <div className="flex flex-wrap items-center justify-center gap-4 my-2">
            {isWireframePhase && !showPinkBadge && (
              <div
                className="w-[150px] h-[40px] border-[1.5px] border-[#ee3f64] rounded-[8px] bg-[#ee3f64]/10 relative transition-opacity"
                style={{ opacity: outlineOpacity }}
              >
                <CornerHandles color="#ee3f64" />
                <SizeBadge text="150 × 40" color="#ee3f64" position="bottom" />
              </div>
            )}
            {showPinkBadge && (
              <div className="bg-[#ee3f64] border-[3px] border-white rounded-[8px] shadow px-3.5 py-1.5 animate-drop-bounce">
                <span className="font-['Architects_Daughter'] text-[15px] text-white">
                  Product Designer
                </span>
              </div>
            )}

            {isWireframePhase && !showPurpleBadge && (
              <div
                className="w-[140px] h-[40px] border-[1.5px] border-[#8364fc] rounded-[8px] bg-[#8364fc]/10 relative transition-opacity"
                style={{ opacity: outlineOpacity }}
              >
                <CornerHandles color="#8364fc" />
                <SizeBadge text="140 × 40" color="#8364fc" position="bottom" />
              </div>
            )}
            {showPurpleBadge && (
              <div className="bg-[#8364fc] border-[3px] border-white rounded-[8px] shadow px-3.5 py-1.5 animate-drop-bounce">
                <span className="font-['Architects_Daughter'] text-[15px] text-white">
                  UI/UX Designer
                </span>
              </div>
            )}
          </div>

          {/* Mobile Portrait with Stamp & Pen */}
          <div className="relative my-2 flex items-center justify-center">
            {/* Portrait */}
            <div
              className="w-[260px] h-[340px] rounded-[180px] overflow-hidden relative border-[1.5px] border-[#8364fc]"
              style={{
                backgroundColor: "#ece8fa",
              }}
            >
              {isWireframePhase && (
                <div
                  className="absolute inset-0 pointer-events-none transition-opacity"
                  style={{ opacity: outlineOpacity }}
                >
                  <CornerHandles />
                  <SizeBadge text="260 × 340" position="bottom" />
                </div>
              )}
              <img
                src="/assets/des-ida-gner2.png"
                alt="Portrait"
                className="w-full h-full object-cover rounded-[180px] transition-opacity duration-700"
                style={{ opacity: portraitRealOpacity }}
              />
            </div>

            {/* Stamp */}
            {showStamp && (
              <div className="absolute -left-2 bottom-4 w-[125px] h-[132px] animate-drop-bounce">
                <img src="/assets/union.svg" alt="" className="absolute inset-0 w-full h-full" />
                <div className="absolute top-[12px] left-[12px] right-[12px] flex justify-between font-['Architects_Daughter'] text-[12px] text-black">
                  <span>India</span>
                  <span>2:12 pm</span>
                </div>
                <div className="absolute left-1/2 -translate-x-1/2 top-[30px] w-[65px] h-[65px]">
                  <img src="/assets/hawa-mahal.png" alt="" className="w-full h-full object-contain" />
                </div>
                <div className="absolute bottom-[8px] left-0 right-0 text-center font-['Architects_Daughter'] text-[11px] text-black">
                  Jaipur, Rajasthan
                </div>
              </div>
            )}

            {/* Pen Tool */}
            {showPen && (
              <div className="absolute -right-2 top-8 w-[65px] h-[65px] rotate-[-30deg] animate-drop-bounce">
                <img src="/assets/pen-tool.png" alt="" className="w-full h-full object-contain" />
              </div>
            )}
          </div>

          {/* Bio card wireframe */}
          {isWireframePhase && (
            <div
              className="w-full max-w-[380px] h-[95px] border-[1.5px] border-[#8364fc] rounded-[8px] bg-[#ece8fa]/30 relative transition-opacity"
              style={{ opacity: outlineOpacity }}
            >
              <CornerHandles />
              <SizeBadge text="380 × 95" position="bottom" />
            </div>
          )}
        </div>
      )}

      {/* Mobile Collaborator Cursors */}
      {cursors.map((c) => (
        <CollaboratorCursorView key={c.id} cursor={c} />
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// REUSABLE UI COMPONENTS (Handles, Badges, Cursors)
// ─────────────────────────────────────────────────────────────────────────────

function CornerHandles({ color = PURPLE }: { color?: string }) {
  return (
    <>
      <div
        className="absolute -top-[3px] -left-[3px] w-[6px] h-[6px] bg-white border"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -top-[3px] -right-[3px] w-[6px] h-[6px] bg-white border"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -bottom-[3px] -left-[3px] w-[6px] h-[6px] bg-white border"
        style={{ borderColor: color }}
      />
      <div
        className="absolute -bottom-[3px] -right-[3px] w-[6px] h-[6px] bg-white border"
        style={{ borderColor: color }}
      />
    </>
  );
}

function SizeBadge({
  text,
  color = PURPLE,
  position = "bottom",
}: {
  text: string;
  color?: string;
  position?: "top" | "bottom";
}) {
  const isTop = position === "top";
  return (
    <div
      className={`absolute left-1/2 -translate-x-1/2 ${
        isTop ? "-top-5" : "-bottom-5"
      } px-1.5 py-0.5 rounded-[3px] text-white text-[10px] font-mono whitespace-nowrap shadow-sm select-none z-10 pointer-events-none`}
      style={{ backgroundColor: color }}
    >
      {text}
    </div>
  );
}

interface RenderedCursor {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  angle: number;
  isTyping: boolean;
  opacity: number;
}

function CollaboratorCursorView({ cursor }: { cursor: RenderedCursor }) {
  return (
    <div
      className="absolute top-0 left-0 pointer-events-none z-50 will-change-transform"
      style={{
        transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
        opacity: cursor.opacity,
        transition: "opacity 0.2s ease-out",
      }}
    >
      <div className="relative">
        {/* Cursor SVG Arrow Pointer */}
        <div
          className="w-[22px] h-[22px] origin-top-left"
          style={{ transform: `rotate(${cursor.angle}deg)` }}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            style={{ filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.28))" }}
          >
            <path
              d="M5.65 12.37H5.46L5.32 12.5L0.5 16.88V1.2L11.78 12.37H5.65Z"
              fill={cursor.color}
              stroke="#ffffff"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Name pill next to cursor */}
        <div
          className="absolute left-[16px] top-[14px] px-1.5 py-0.5 rounded-[4px] text-[10px] font-medium text-white shadow-sm whitespace-nowrap"
          style={{ backgroundColor: cursor.color }}
        >
          {cursor.name}
        </div>

        {/* Blinking I-Beam icon when typing */}
        {cursor.isTyping && (
          <div className="absolute -top-1 -right-4 w-[12px] h-[16px] text-black">
            <svg width="12" height="16" viewBox="0 0 12 16" fill="none">
              <path
                d="M2 1H10M6 1V15M2 15H10"
                stroke={cursor.color}
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// NATURAL CURVED FLIGHT PATH ENGINE
// ─────────────────────────────────────────────────────────────────────────────

interface Waypoint {
  t: number;
  x: number;
  y: number;
  angle?: number;
  typing?: boolean;
}

function interpolatePath(
  waypoints: Waypoint[],
  t: number,
  curvatureSign = 1
): { x: number; y: number; angle: number; isTyping: boolean } {
  if (t <= waypoints[0].t) {
    const w = waypoints[0];
    return { x: w.x, y: w.y, angle: w.angle ?? 0, isTyping: !!w.typing };
  }
  const last = waypoints[waypoints.length - 1];
  if (t >= last.t) {
    return { x: last.x, y: last.y, angle: last.angle ?? 0, isTyping: !!last.typing };
  }

  // Find surrounding waypoints
  for (let i = 0; i < waypoints.length - 1; i++) {
    const w0 = waypoints[i];
    const w1 = waypoints[i + 1];
    if (t >= w0.t && t <= w1.t) {
      const u = (t - w0.t) / (w1.t - w0.t);
      const easeU = easeInOut(u);

      // Curved control point
      const midX = (w0.x + w1.x) / 2;
      const midY = (w0.y + w1.y) / 2;
      const dx = w1.x - w0.x;
      const dy = w1.y - w0.y;
      const dist = Math.hypot(dx, dy);

      let ctrl = { x: midX, y: midY };
      if (dist > 30) {
        const nx = -dy / dist;
        const ny = dx / dist;
        const curveOffset = Math.min(45, dist * 0.18) * curvatureSign;
        ctrl = { x: midX + nx * curveOffset, y: midY + ny * curveOffset };
      }

      const pt = quadraticBezier(w0, ctrl, w1, easeU);
      const angle0 = w0.angle ?? 0;
      const angle1 = w1.angle ?? 0;
      const angle = angle0 + (angle1 - angle0) * easeU;
      const isTyping = !!(w1.typing && u > 0.1);

      return { x: pt.x, y: pt.y, angle, isTyping };
    }
  }

  return { x: last.x, y: last.y, angle: last.angle ?? 0, isTyping: !!last.typing };
}

function getDesktopCursorPositions(t: number, isSwarm: boolean): RenderedCursor[] {
  // Global opacity during exit (13.8s - 14.9s)
  const exitOpacity = t >= 13.8 ? Math.max(0, 1 - (t - 13.8) / 1.0) : 1;

  // 1. Kanak (Purple #8364fc): Nav -> Heading (types) -> Purple badge -> Swarm
  const kanakWaypoints: Waypoint[] = [
    { t: 0.0, x: -60, y: 70, angle: -10 },
    { t: 1.1, x: 230, y: 50, angle: -5 },
    { t: 1.8, x: 420, y: 55, angle: 0 },
    { t: 2.2, x: 860, y: 210, angle: 10 },
    { t: 3.2, x: 855, y: 220, angle: 0 },
    // Types heading
    { t: 4.0, x: 855, y: 225, angle: 0, typing: true },
    { t: 4.8, x: 920, y: 225, angle: 0, typing: true },
    { t: 5.4, x: 1040, y: 275, angle: 0, typing: true },
    // Places purple badge
    { t: 5.7, x: 300, y: 560, angle: -15 },
    { t: 6.8, x: 320, y: 550, angle: 0 },
    // Observes
    { t: 8.5, x: 550, y: 450, angle: 5 },
    { t: 10.5, x: 620, y: 420, angle: 0 },
    // Swarm
    { t: 12.0, x: 680, y: 350, angle: 25 },
    { t: 12.8, x: 520, y: 580, angle: -30 },
    { t: 13.6, x: 350, y: 200, angle: -60 },
    // Exit
    { t: 14.8, x: -120, y: -50, angle: -45 },
  ];

  // 2. Alex (Pink #ee3f64): Nav links (types) -> Pink role badge -> Swarm
  const alexWaypoints: Waypoint[] = [
    { t: 0.0, x: 1500, y: 50, angle: -20 },
    { t: 1.2, x: 640, y: 50, angle: -10 },
    // Types nav links
    { t: 3.2, x: 580, y: 50, angle: 0, typing: true },
    { t: 3.6, x: 640, y: 50, angle: 0, typing: true },
    { t: 4.2, x: 780, y: 50, angle: 0, typing: true },
    // Places pink badge
    { t: 5.1, x: 960, y: 375, angle: 15 },
    { t: 6.2, x: 970, y: 385, angle: 0 },
    // Observes
    { t: 8.5, x: 1020, y: 440, angle: 0 },
    { t: 10.5, x: 980, y: 430, angle: -10 },
    // Swarm
    { t: 12.0, x: 900, y: 320, angle: -25 },
    { t: 12.8, x: 1050, y: 220, angle: 30 },
    { t: 13.6, x: 1220, y: 150, angle: 45 },
    // Exit
    { t: 14.8, x: 1580, y: -40, angle: 35 },
  ];

  // 3. Sam (Green #1fad4e): Portrait placeholder -> Pen tool -> Real portrait crossfade -> Swarm
  const samWaypoints: Waypoint[] = [
    { t: 0.0, x: -60, y: 480, angle: 25 },
    { t: 1.5, x: 500, y: 250, angle: 10 },
    { t: 2.5, x: 420, y: 370, angle: 0 },
    // Observes
    { t: 5.0, x: 440, y: 380, angle: -5 },
    // Clicks portrait to crossfade
    { t: 7.2, x: 580, y: 380, angle: -10 },
    // Drops pen
    { t: 8.5, x: 410, y: 360, angle: 20 },
    { t: 10.5, x: 460, y: 370, angle: 0 },
    // Swarm
    { t: 12.0, x: 420, y: 520, angle: -30 },
    { t: 12.8, x: 600, y: 640, angle: 40 },
    { t: 13.6, x: 300, y: 720, angle: 60 },
    // Exit
    { t: 14.8, x: -100, y: 820, angle: 45 },
  ];

  // 4. Kai (Gold #e3bf65): Tagline box (types) -> Hanging Gold Rail -> Swarm
  const kaiWaypoints: Waypoint[] = [
    { t: 0.0, x: 720, y: -60, angle: 10 },
    { t: 1.4, x: 920, y: 510, angle: -15 },
    { t: 2.6, x: 950, y: 530, angle: 0 },
    // Types tagline
    { t: 5.8, x: 940, y: 540, angle: 0, typing: true },
    { t: 6.5, x: 1050, y: 560, angle: 0, typing: true },
    { t: 7.3, x: 1140, y: 580, angle: 0, typing: true },
    // Drops gold rail on navbar
    { t: 8.9, x: 1120, y: 50, angle: -10 },
    { t: 10.5, x: 1080, y: 80, angle: 0 },
    // Swarm
    { t: 12.0, x: 1150, y: 420, angle: 30 },
    { t: 12.8, x: 850, y: 480, angle: -20 },
    { t: 13.6, x: 1250, y: 620, angle: 45 },
    // Exit
    { t: 14.8, x: 1560, y: 720, angle: 30 },
  ];

  // 5. Robin (Deep Purple #4a3f7a): Location Stamp -> Adjusts guides -> Swarm
  const robinWaypoints: Waypoint[] = [
    { t: 0.0, x: 1500, y: 620, angle: -20 },
    { t: 1.6, x: 280, y: 220, angle: -10 },
    { t: 2.8, x: 270, y: 230, angle: 0 },
    // Drops stamp
    { t: 7.9, x: 270, y: 220, angle: 10 },
    { t: 9.2, x: 290, y: 240, angle: 0 },
    { t: 10.5, x: 330, y: 260, angle: 5 },
    // Swarm
    { t: 12.0, x: 360, y: 160, angle: -30 },
    { t: 12.8, x: 620, y: 140, angle: 20 },
    { t: 13.6, x: 800, y: 800, angle: 60 },
    // Exit
    { t: 14.8, x: 850, y: 980, angle: 45 },
  ];

  // 6. Dev (Accent Violet #9d80fe): Guides alignment -> Swarm
  const devWaypoints: Waypoint[] = [
    { t: 0.0, x: 550, y: 920, angle: 30 },
    { t: 1.8, x: 740, y: 320, angle: 10 },
    { t: 3.5, x: 760, y: 310, angle: 0 },
    { t: 7.0, x: 820, y: 330, angle: -10 },
    { t: 10.5, x: 790, y: 340, angle: 0 },
    // Swarm
    { t: 12.0, x: 720, y: 240, angle: 25 },
    { t: 12.8, x: 840, y: 360, angle: -35 },
    { t: 13.6, x: 680, y: -40, angle: -50 },
    // Exit
    { t: 14.8, x: 650, y: -80, angle: -60 },
  ];

  const pKanak = interpolatePath(kanakWaypoints, t, 1);
  const pAlex = interpolatePath(alexWaypoints, t, -1);
  const pSam = interpolatePath(samWaypoints, t, 1);
  const pKai = interpolatePath(kaiWaypoints, t, -1);
  const pRobin = interpolatePath(robinWaypoints, t, 1);
  const pDev = interpolatePath(devWaypoints, t, -1);

  return [
    { id: "kanak", name: "Kanak", color: PURPLE, ...pKanak, opacity: exitOpacity },
    { id: "alex", name: "Alex", color: PINK, ...pAlex, opacity: exitOpacity },
    { id: "sam", name: "Sam", color: GREEN, ...pSam, opacity: exitOpacity },
    { id: "kai", name: "Kai", color: GOLD, ...pKai, opacity: exitOpacity },
    { id: "robin", name: "Robin", color: DARK_PURPLE, ...pRobin, opacity: exitOpacity },
    { id: "dev", name: "Dev", color: ACCENT_VIOLET, ...pDev, opacity: exitOpacity },
  ];
}

function getMobileCursorPositions(t: number, isSwarm: boolean): RenderedCursor[] {
  const exitOpacity = t >= 13.8 ? Math.max(0, 1 - (t - 13.8) / 1.0) : 1;

  const kanakWaypoints: Waypoint[] = [
    { t: 0.0, x: -40, y: 80, angle: 0 },
    { t: 1.5, x: 180, y: 70, angle: 5 },
    { t: 4.0, x: 180, y: 75, angle: 0, typing: true },
    { t: 5.4, x: 260, y: 85, angle: 0, typing: true },
    { t: 7.5, x: 200, y: 180, angle: -10 },
    { t: 12.0, x: 160, y: 220, angle: 25 },
    { t: 13.5, x: 80, y: 80, angle: -45 },
    { t: 14.8, x: -60, y: -40, angle: -45 },
  ];

  const alexWaypoints: Waypoint[] = [
    { t: 0.0, x: 420, y: 60, angle: -15 },
    { t: 1.8, x: 240, y: 140, angle: -5 },
    { t: 5.2, x: 150, y: 150, angle: 0 },
    { t: 8.5, x: 250, y: 260, angle: 10 },
    { t: 12.0, x: 260, y: 180, angle: -20 },
    { t: 13.5, x: 360, y: 100, angle: 40 },
    { t: 14.8, x: 460, y: -30, angle: 30 },
  ];

  const kaiWaypoints: Waypoint[] = [
    { t: 0.0, x: 200, y: -40, angle: 10 },
    { t: 2.2, x: 190, y: 280, angle: 0 },
    { t: 7.2, x: 180, y: 320, angle: -5 },
    { t: 12.0, x: 220, y: 340, angle: 30 },
    { t: 13.5, x: 280, y: 460, angle: 45 },
    { t: 14.8, x: 340, y: 600, angle: 45 },
  ];

  const pKanak = interpolatePath(kanakWaypoints, t, 1);
  const pAlex = interpolatePath(alexWaypoints, t, -1);
  const pKai = interpolatePath(kaiWaypoints, t, 1);

  return [
    { id: "kanak", name: "Kanak", color: PURPLE, ...pKanak, opacity: exitOpacity },
    { id: "alex", name: "Alex", color: PINK, ...pAlex, opacity: exitOpacity },
    { id: "kai", name: "Kai", color: GOLD, ...pKai, opacity: exitOpacity },
  ];
}
