// Web Audio API Synthesizer for Hero Build Animation
// Procedural audio effects with zero external audio assets.

export class HeroAudioSynthesizer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isMuted: boolean = false;
  private shimmerOscs: OscillatorNode[] = [];
  private shimmerGain: GainNode | null = null;
  private gestureCleanup: (() => void) | null = null;

  constructor() {
    // Check saved user preference in localStorage
    if (typeof window !== "undefined") {
      try {
        this.isMuted = localStorage.getItem("hero_audio_muted") === "true";
      } catch {
        this.isMuted = false;
      }
    }
  }

  public init() {
    if (typeof window === "undefined" || this.ctx) return;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        console.warn("[HeroAudio] Web Audio API not supported in this browser.");
        return;
      }

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();

      const initialVolume = this.isMuted ? 0 : 0.25;
      this.masterGain.gain.setValueAtTime(initialVolume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      console.log("[HeroAudio] AudioContext initialized, state:", this.ctx.state, "isMuted:", this.isMuted);

      // Attempt immediate resume at start of intro
      this.resume();

      // Listen on every user gesture to unlock immediately
      const handleGesture = () => {
        this.resume();
      };

      const events = ["pointerdown", "mousedown", "touchstart", "keydown", "click"];
      events.forEach((ev) => window.addEventListener(ev, handleGesture, { passive: true }));

      this.gestureCleanup = () => {
        events.forEach((ev) => window.removeEventListener(ev, handleGesture));
      };
    } catch (err) {
      console.warn("[HeroAudio] Initialization error:", err);
      this.ctx = null;
    }
  }

  public resume() {
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") {
      this.ctx
        .resume()
        .then(() => {
          console.log("[HeroAudio] AudioContext resumed successfully, state:", this.ctx?.state);
        })
        .catch((err) => {
          console.warn("[HeroAudio] AudioContext resume failed:", err);
        });
    }
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    try {
      localStorage.setItem("hero_audio_muted", this.isMuted ? "true" : "false");
    } catch {
      // ignore
    }

    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      const target = this.isMuted ? 0 : 0.25;
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(target, now + 0.05);
    }

    if (!this.isMuted) {
      this.resume();
    }

    console.log("[HeroAudio] Mute toggled. isMuted:", this.isMuted, "ctxState:", this.ctx?.state);
    return this.isMuted;
  }

  private isReady(): boolean {
    if (!this.ctx || !this.masterGain || this.isMuted) return false;
    if (this.ctx.state === "suspended") {
      this.resume();
    }
    return true;
  }

  // 1. Cursors arriving: soft rising whoosh
  public playCursorsArriving() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: cursors arriving (state:", this.ctx.state, ")");
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.45);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(260, now);
      filter.frequency.exponentialRampToValueAtTime(800, now + 0.45);
      filter.Q.setValueAtTime(1.5, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.55);
    } catch {
      // ignore
    }
  }

  // 2. Drawing a box: small click on mouse-down
  public playBoxMouseDown() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: mouse-down click");
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.016);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.02);
    } catch {
      // ignore
    }
  }

  // 2. Drawing a box: lighter click on mouse-release
  public playBoxMouseUp() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: mouse-release click");
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(1550, now);
      osc.frequency.exponentialRampToValueAtTime(700, now + 0.012);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.016);
    } catch {
      // ignore
    }
  }

  // 3. Typing: soft keyboard tick for every character
  public playTypingTick(isSpace: boolean = false) {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      if (isSpace) {
        // Deeper tick for space
        const freq = 420 * (0.95 + Math.random() * 0.1);
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.02);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.025);
      } else {
        // Normal character tick with slight random pitch/volume
        const freq = 820 * (0.92 + Math.random() * 0.16);
        const volume = 0.16 * (0.85 + Math.random() * 0.3);

        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.012);

        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.016);
      }
    } catch {
      // ignore
    }
  }

  // 4. Fill colour change: soft pop
  public playColorPop() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: color pop");
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.08);
    } catch {
      // ignore
    }
  }

  // 5. Image drop: soft thud with a tiny shimmer
  public playImageDrop() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: image drop thud + shimmer");
      const now = this.ctx.currentTime;

      // Soft thud
      const thudOsc = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thudOsc.type = "sine";
      thudOsc.frequency.setValueAtTime(105, now);
      thudOsc.frequency.exponentialRampToValueAtTime(45, now + 0.13);

      thudGain.gain.setValueAtTime(0.32, now);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      thudOsc.connect(thudGain);
      thudGain.connect(this.masterGain);
      thudOsc.start(now);
      thudOsc.stop(now + 0.15);

      // Tiny shimmer harmonics
      [2200, 3300].forEach((freq) => {
        if (!this.ctx || !this.masterGain) return;
        const shimOsc = this.ctx.createOscillator();
        const shimGain = this.ctx.createGain();
        shimOsc.type = "sine";
        shimOsc.frequency.setValueAtTime(freq, now + 0.02);

        shimGain.gain.setValueAtTime(0.06, now + 0.02);
        shimGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

        shimOsc.connect(shimGain);
        shimGain.connect(this.masterGain);
        shimOsc.start(now + 0.02);
        shimOsc.stop(now + 0.24);
      });
    } catch {
      // ignore
    }
  }

  // 6. Duplicate (alt-drag): quick swish
  public playDuplicateSwish() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: duplicate alt-drag swish");
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.2);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(500, now);
      filter.Q.setValueAtTime(1.8, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.24);
    } catch {
      // ignore
    }
  }

  // 7. Rail and icons placed: small clack
  public playClack() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: placed clack");
      const now = this.ctx.currentTime;

      // Two rapid micro-clicks 11ms apart
      [0, 0.011].forEach((delay, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(idx === 0 ? 920 : 1280, now + delay);
        osc.frequency.exponentialRampToValueAtTime(350, now + delay + 0.01);

        gain.gain.setValueAtTime(idx === 0 ? 0.2 : 0.14, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.012);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now + delay);
        osc.stop(now + delay + 0.015);
      });
    } catch {
      // ignore
    }
  }

  // 8. Outlines fading: light airy swoosh
  public playAirySwoosh() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: airy swoosh (outlines fading)");
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.7);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.7);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.8);
    } catch {
      // ignore
    }
  }

  // 9. Flock ending: whoosh swell when the flock enters
  public playFlockSwell() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: flock whoosh swell");
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.55);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(450, now);
      filter.frequency.exponentialRampToValueAtTime(950, now + 0.55);
      filter.Q.setValueAtTime(1.4, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.65);
    } catch {
      // ignore
    }
  }

  // 9. Flock ending: start soft shimmer while it flies
  public startFlockShimmer() {
    if (!this.isReady() || !this.ctx || !this.masterGain || this.shimmerGain) return;
    try {
      console.log("[HeroAudio] Sound: flock shimmer start");
      const now = this.ctx.currentTime;
      const shimmerGain = this.ctx.createGain();
      shimmerGain.gain.setValueAtTime(0.0001, now);
      shimmerGain.gain.linearRampToValueAtTime(0.038, now + 0.3);
      shimmerGain.connect(this.masterGain);
      this.shimmerGain = shimmerGain;

      const freqs = [880, 1320, 1760];
      this.shimmerOscs = freqs.map((f, i) => {
        if (!this.ctx) return null as unknown as OscillatorNode;
        const osc = this.ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime((i - 1) * 8, now);
        osc.connect(shimmerGain);
        osc.start(now);
        return osc;
      }).filter(Boolean);
    } catch {
      // ignore
    }
  }

  // 9. Flock ending: stop soft shimmer
  public stopFlockShimmer() {
    if (!this.ctx || !this.shimmerGain) return;
    try {
      console.log("[HeroAudio] Sound: flock shimmer stop");
      const now = this.ctx.currentTime;
      this.shimmerGain.gain.setValueAtTime(this.shimmerGain.gain.value, now);
      this.shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      setTimeout(() => {
        this.shimmerOscs.forEach((osc) => {
          try {
            osc.stop();
            osc.disconnect();
          } catch {}
        });
        this.shimmerOscs = [];
        this.shimmerGain = null;
      }, 250);
    } catch {
      this.shimmerOscs = [];
      this.shimmerGain = null;
    }
  }

  // 9. Flock ending: soft pop when it exits
  public playExitPop() {
    if (!this.isReady() || !this.ctx || !this.masterGain) return;
    try {
      console.log("[HeroAudio] Sound: exit pop");
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.05);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.06);
    } catch {
      // ignore
    }
  }

  // Stop all sound with a quick fade when intro is skipped or ends
  public stop() {
    this.stopFlockShimmer();

    if (this.masterGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        setTimeout(() => {
          if (this.ctx && this.ctx.state !== "closed") {
            this.ctx.suspend().catch(() => {});
          }
        }, 80);
      } catch {
        // ignore
      }
    }

    if (this.gestureCleanup) {
      this.gestureCleanup();
      this.gestureCleanup = null;
    }
  }
}
