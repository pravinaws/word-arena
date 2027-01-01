const MUSIC_STORAGE_KEY = 'zypword_music_enabled';
const SFX_STORAGE_KEY = 'zypword_sfx_enabled';
const MUSIC_VOL_KEY = 'zypword_music_volume';
const SFX_VOL_KEY = 'zypword_sfx_volume';

type AudioListener = () => void;

class NeonSoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true; // Default ON when game opens; user can manually turn OFF
  private musicVolume = 0.75;
  private sfxVolume = 0.85;
  private musicInterval: number | null = null;
  private lastSpecialSfxAt = 0;
  private listeners = new Set<AudioListener>();

  constructor() {
    if (typeof window !== 'undefined') {
      // Load saved preferences (default ON unless user explicitly turned OFF)
      try {
        const savedMusic = window.localStorage.getItem(MUSIC_STORAGE_KEY);
        if (savedMusic === 'false') this.musicEnabled = false;
        const savedSfx = window.localStorage.getItem(SFX_STORAGE_KEY);
        if (savedSfx === 'false') this.sfxEnabled = false;
        const savedMusicVol = Number(window.localStorage.getItem(MUSIC_VOL_KEY));
        if (!Number.isNaN(savedMusicVol) && savedMusicVol >= 0 && savedMusicVol <= 1 && window.localStorage.getItem(MUSIC_VOL_KEY) !== null) {
          this.musicVolume = savedMusicVol;
        }
        const savedSfxVol = Number(window.localStorage.getItem(SFX_VOL_KEY));
        if (!Number.isNaN(savedSfxVol) && savedSfxVol >= 0 && savedSfxVol <= 1 && window.localStorage.getItem(SFX_VOL_KEY) !== null) {
          this.sfxVolume = savedSfxVol;
        }
      } catch {
        // ignore storage errors
      }

      // Start music loop immediately if default ON (AudioContext will unlock on first gesture if browser suspends autoplay)
      if (this.musicEnabled) {
        this.startMusicLoop();
      }

      // Unlock Web Audio API on very first touch/click/key & auto-resume background music if enabled
      const unlockAndTap = (e: Event) => {
        const ctx = this.ensureCtx();
        if (ctx && this.musicEnabled && this.musicInterval === null) {
          this.startMusicLoop();
        }
        const target = e.target as HTMLElement | null;
        if (target && target.closest('button')) {
          setTimeout(() => {
            if (Date.now() - this.lastSpecialSfxAt > 90) {
              this.click();
            }
          }, 10);
        }
      };

      const unlockOnly = () => {
        const ctx = this.ensureCtx();
        if (ctx && this.musicEnabled && this.musicInterval === null) {
          this.startMusicLoop();
        }
      };

      window.addEventListener('pointerdown', unlockAndTap, { passive: true, capture: true });
      window.addEventListener('touchstart', unlockOnly, { passive: true, capture: true });
      window.addEventListener('keydown', unlockOnly, { passive: true, capture: true });
    }
  }

  subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange() {
    this.listeners.forEach((fn) => fn());
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setSfxEnabled(val: boolean) {
    this.sfxEnabled = val;
    try {
      window.localStorage.setItem(SFX_STORAGE_KEY, String(val));
    } catch {
      // ignore
    }
    this.emitChange();
  }

  isSfxEnabled() {
    return this.sfxEnabled;
  }

  setMusicEnabled(val: boolean): boolean {
    this.musicEnabled = val;
    try {
      window.localStorage.setItem(MUSIC_STORAGE_KEY, String(val));
    } catch {
      // ignore
    }
    if (this.musicEnabled) {
      this.ensureCtx();
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
    this.emitChange();
    return this.musicEnabled;
  }

  isMusicEnabled() {
    return this.musicEnabled;
  }

  getMusicVolume() {
    return this.musicVolume;
  }

  setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    try {
      window.localStorage.setItem(MUSIC_VOL_KEY, String(this.musicVolume));
    } catch {
      // ignore
    }
    this.emitChange();
  }

  getSfxVolume() {
    return this.sfxVolume;
  }

  setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    try {
      window.localStorage.setItem(SFX_VOL_KEY, String(this.sfxVolume));
    } catch {
      // ignore
    }
    this.emitChange();
  }

  private startMusicLoop() {
    if (typeof window === 'undefined' || this.musicInterval !== null) return;
    // 32-step (4-bar Am -> F -> C -> G) upbeat Neon Arcade Soundtrack
    const bass = [
      110.0, 110.0, 164.81, 110.0, 130.81, 110.0, 146.83, 130.81, // Am
      87.31, 87.31, 130.81, 87.31, 110.0, 87.31, 130.81, 110.0,   // F
      130.81, 130.81, 196.0, 130.81, 164.81, 130.81, 196.0, 164.81, // C
      98.0, 98.0, 146.83, 98.0, 123.47, 98.0, 146.83, 123.47,     // G
    ];
    const arp = [
      440.0, 523.25, 659.25, 523.25, 783.99, 659.25, 523.25, 659.25, // Am
      349.23, 440.0, 523.25, 440.0, 659.25, 523.25, 440.0, 523.25,   // F
      523.25, 659.25, 783.99, 659.25, 1046.5, 783.99, 659.25, 783.99, // C
      392.0, 493.88, 587.33, 493.88, 783.99, 587.33, 493.88, 587.33, // G
    ];
    const pads = [220.0, 174.61, 261.63, 196.0];
    let step = 0;
    this.musicInterval = window.setInterval(() => {
      if (!this.musicEnabled || this.musicVolume <= 0.01) return;
      const ctx = this.ensureCtx();
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const volScale = this.musicVolume;
      const idx = step % 32;

      // Warm rhythmic triangle bass
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bass[idx], now);
      bGain.gain.setValueAtTime(0.03 * volScale, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      bOsc.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.3);

      // Sparkling melodic sine arpeggio
      const aOsc = ctx.createOscillator();
      const aGain = ctx.createGain();
      aOsc.type = 'sine';
      aOsc.frequency.setValueAtTime(arp[idx], now + 0.03);
      aGain.gain.setValueAtTime(0.017 * volScale, now + 0.03);
      aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      aOsc.connect(aGain);
      aGain.connect(ctx.destination);
      aOsc.start(now + 0.03);
      aOsc.stop(now + 0.26);

      // Soft dreamy chord pad on the downbeat of each bar
      if (idx % 8 === 0) {
        const pOsc = ctx.createOscillator();
        const pGain = ctx.createGain();
        pOsc.type = 'sine';
        pOsc.frequency.setValueAtTime(pads[Math.floor(idx / 8) % pads.length], now);
        pGain.gain.setValueAtTime(0.001, now);
        pGain.gain.linearRampToValueAtTime(0.014 * volScale, now + 0.25);
        pGain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
        pOsc.connect(pGain);
        pGain.connect(ctx.destination);
        pOsc.start(now);
        pOsc.stop(now + 1.95);
      }

      step++;
    }, 280);
  }

  private stopMusicLoop() {
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  /**
   * 2-Voice Upbeat Neon Arcade Synth Loop (Bassline + Sparkle Arpeggio)
   */
  toggleMusic(): boolean {
    return this.setMusicEnabled(!this.musicEnabled);
  }

  playTone(freq: number, duration = 0.12, type: OscillatorType = 'sine', volume = 0.08, delayMs = 0) {
    if (!this.sfxEnabled || this.sfxVolume <= 0.01) return;
    const scaledVol = Math.max(0.002, volume * this.sfxVolume);
    const trigger = () => {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(scaledVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    };
    if (delayMs > 0) setTimeout(trigger, delayMs);
    else trigger();
  }

  click() {
    this.playTone(680, 0.055, 'triangle', 0.06);
  }

  /** Crisp 2-note notification chime for heads-up banners & alerts */
  notify() {
    this.lastSpecialSfxAt = Date.now();
    this.playTone(880, 0.09, 'sine', 0.08, 0);
    this.playTone(1174.66, 0.16, 'triangle', 0.08, 85);
  }

  /** Metallic coin spend sound (hints, lobby entry, conversions) */
  coinUse() {
    this.lastSpecialSfxAt = Date.now();
    this.playTone(987.77, 0.08, 'sine', 0.09, 0);
    this.playTone(1318.51, 0.16, 'triangle', 0.08, 65);
  }

  /** Subtle pitch-rising tick during animated coin count-up */
  coinTick(step = 0) {
    this.playTone(900 + Math.min(step, 12) * 55, 0.045, 'triangle', 0.045);
  }

  /** Sparkling coin cascade when earning or depositing coins */
  coinEarn() {
    this.lastSpecialSfxAt = Date.now();
    [880, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this.playTone(f, 0.14, 'triangle', 0.09, i * 60);
    });
  }

  /** Crystalline diamond chime for Gems (refill play chance / gem store) */
  gemUse() {
    this.lastSpecialSfxAt = Date.now();
    this.playTone(1174.66, 0.1, 'sine', 0.09, 0);
    this.playTone(1567.98, 0.12, 'sine', 0.09, 70);
    this.playTone(2093.0, 0.22, 'triangle', 0.08, 140);
  }

  correct() {
    this.lastSpecialSfxAt = Date.now();
    this.playTone(523.25, 0.11, 'sine', 0.09, 0);
    this.playTone(659.25, 0.13, 'sine', 0.09, 80);
    this.playTone(783.99, 0.2, 'triangle', 0.1, 160);
  }

  wrong() {
    this.lastSpecialSfxAt = Date.now();
    this.playTone(210, 0.16, 'sawtooth', 0.07, 0);
    this.playTone(155, 0.22, 'sawtooth', 0.07, 105);
  }

  /** Gentle descending melody on defeat / time up / lobby cancel */
  loss() {
    this.lastSpecialSfxAt = Date.now();
    this.playTone(392.0, 0.18, 'triangle', 0.08, 0);
    this.playTone(349.23, 0.18, 'triangle', 0.08, 170);
    this.playTone(293.66, 0.22, 'triangle', 0.08, 340);
    this.playTone(261.63, 0.36, 'sine', 0.08, 520);
  }

  countdown() {
    this.lastSpecialSfxAt = Date.now();
    this.playTone(480, 0.09, 'square', 0.05);
  }

  /** Celebratory confetti cannon pop + sparkle burst for Winner Popup Blast */
  blast() {
    this.lastSpecialSfxAt = Date.now();
    if (!this.sfxEnabled || this.sfxVolume <= 0.01) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    [784, 1046.5, 1318.5, 1568, 2093].forEach((f, idx) => {
      this.playTone(f, 0.16, 'sine', 0.07, 60 + idx * 55);
    });
  }

  /** Triumphant 6-note Victory Fanfare */
  victory() {
    const fanfare = [
      { f: 523.25, d: 0.14, t: 0 },
      { f: 659.25, d: 0.14, t: 110 },
      { f: 783.99, d: 0.16, t: 220 },
      { f: 1046.5, d: 0.22, t: 340 },
      { f: 783.99, d: 0.14, t: 500 },
      { f: 1046.5, d: 0.42, t: 620 },
    ];
    fanfare.forEach((n) => this.playTone(n.f, n.d, 'triangle', 0.11, n.t));
  }
}

export const soundEngine = new NeonSoundEngine();
