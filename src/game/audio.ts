// Procedural 8-bit Web Audio API sound effects & chiptune music loop
// Zero external downloads — instant startup & crisp retro feel on Chromebooks.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicOn = true;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  private isNight = false;
  private pickupCombo = 0;
  private lastPickupTime = 0;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.78;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.16 : 0;
      this.musicGain.connect(this.masterGain);

      // Pre-generate 0.5s white noise buffer for footsteps, hits, chopping
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.startMusicLoop();
  }

  public isMuted() {
    return this.muted;
  }

  public isMusicOn() {
    return this.musicOn;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicOn ? 0.16 : 0, this.ctx.currentTime, 0.04);
    }
    return this.musicOn;
  }

  public setNight(night: boolean) {
    this.isNight = night;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume = 0.25,
    delay = 0,
    targetGain?: GainNode | null
  ) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(targetGain ?? this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume = 0.2, filterFreq = 1200, delay = 0) {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playStep(surface: 'grass' | 'sand' | 'stone' | 'snow' | 'water') {
    const pitch = surface === 'stone' ? 2100 : surface === 'snow' ? 3200 : surface === 'sand' ? 900 : surface === 'water' ? 650 : 1400;
    const rand = (Math.random() - 0.5) * 260;
    this.playNoise(0.045, surface === 'stone' ? 0.065 : 0.045, pitch + rand);
  }

  public playSwing() {
    this.playNoise(0.09, 0.16, 1700);
    this.playTone(340, 140, 0.08, 'triangle', 0.12);
  }

  public playDash() {
    this.playNoise(0.12, 0.18, 2200);
    this.playTone(220, 520, 0.1, 'square', 0.07);
  }

  public playChop() {
    this.playNoise(0.07, 0.24, 680);
    this.playTone(170, 72, 0.09, 'triangle', 0.28);
  }

  public playMine(isRare = false) {
    const base = isRare ? 980 : 620;
    const jitter = (Math.random() - 0.5) * 90;
    this.playTone(base + jitter, base * 1.35 + jitter, 0.09, 'square', 0.14);
    this.playNoise(0.05, 0.14, 2900);
  }

  public playHitEnemy() {
    this.playTone(280, 95, 0.1, 'sawtooth', 0.22);
    this.playNoise(0.06, 0.18, 1200);
  }

  public playEnemyDie() {
    this.playTone(420, 160, 0.08, 'square', 0.16);
    this.playTone(190, 620, 0.1, 'triangle', 0.18, 0.06);
  }

  public playBossSlam() {
    this.playTone(120, 38, 0.28, 'sawtooth', 0.28);
    this.playNoise(0.24, 0.3, 420);
  }

  public playPlayerHurt() {
    this.playTone(190, 75, 0.18, 'sawtooth', 0.26);
    this.playTone(140, 55, 0.18, 'square', 0.16, 0.04);
  }

  public playPickup() {
    const now = performance.now();
    if (now - this.lastPickupTime < 700) {
      this.pickupCombo = Math.min(this.pickupCombo + 1, 7);
    } else {
      this.pickupCombo = 0;
    }
    this.lastPickupTime = now;
    const semitones = [0, 2, 4, 7, 9, 12, 14, 16][this.pickupCombo];
    const mult = Math.pow(2, semitones / 12);
    this.playTone(523 * mult, 659 * mult, 0.07, 'square', 0.13);
    this.playTone(784 * mult, 784 * mult, 0.08, 'triangle', 0.12, 0.045);
  }

  public playCoin() {
    this.playTone(988, 988, 0.065, 'square', 0.13);
    this.playTone(1319, 1319, 0.16, 'square', 0.14, 0.06);
  }

  public playCraft() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.09, 'square', 0.12, i * 0.055);
      this.playTone(n / 2, n / 2, 0.11, 'triangle', 0.1, i * 0.055);
    });
  }

  public playPlace() {
    this.playTone(210, 140, 0.08, 'triangle', 0.24);
    this.playNoise(0.05, 0.12, 950);
  }

  public playEat() {
    this.playTone(360, 480, 0.07, 'triangle', 0.18);
    this.playTone(460, 620, 0.08, 'triangle', 0.18, 0.07);
    this.playTone(580, 790, 0.1, 'square', 0.09, 0.14);
  }

  public playChest() {
    const notes = [523, 659, 784, 988, 1319];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.02, 0.12, 'square', 0.12, i * 0.07);
    });
  }

  public playSecret() {
    // Classic retro secret discovery chime
    const notes = [784, 740, 622, 440, 415, 659, 831, 1047];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.11, 'square', 0.13, i * 0.085);
      this.playTone(n * 0.5, n * 0.5, 0.13, 'triangle', 0.1, i * 0.085);
    });
  }

  public playQuestComplete() {
    const notes = [523, 659, 784, 659, 1047];
    const times = [0, 0.08, 0.16, 0.24, 0.34];
    notes.forEach((n, i) => {
      this.playTone(n, n, i === 4 ? 0.38 : 0.1, 'square', 0.13, times[i]);
      this.playTone(n / 2, n / 2, i === 4 ? 0.42 : 0.12, 'triangle', 0.11, times[i]);
    });
  }

  public playDuskWarning() {
    this.playTone(440, 392, 0.22, 'triangle', 0.18, 0);
    this.playTone(349, 261, 0.34, 'triangle', 0.18, 0.24);
  }

  public playDawnChime() {
    const notes = [392, 494, 587, 784, 988];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.18, 'triangle', 0.16, i * 0.09);
    });
  }

  public playUiClick() {
    this.playTone(740, 920, 0.04, 'square', 0.08);
  }

  public playTalkBlip(pitch = 1) {
    const f = 320 * pitch + (Math.random() - 0.5) * 60;
    this.playTone(f, f * 1.1, 0.04, 'square', 0.06);
  }

  private startMusicLoop() {
    if (this.musicTimer !== null) return;
    // Gentle 8-bit adventure loop (C major pentatonic day, A minor mysterious night)
    const dayLead = [
      523, 0, 659, 587, 523, 0, 392, 0,
      440, 0, 523, 440, 392, 0, 330, 0,
      523, 0, 659, 784, 880, 0, 784, 0,
      659, 587, 523, 0, 392, 0, 523, 0,
    ];
    const dayBass = [
      131, 0, 196, 0, 131, 0, 196, 0,
      110, 0, 165, 0, 131, 0, 196, 0,
      147, 0, 220, 0, 175, 0, 262, 0,
      196, 0, 131, 0, 196, 0, 131, 0,
    ];
    const nightLead = [
      440, 0, 0, 523, 494, 0, 392, 0,
      330, 0, 0, 392, 349, 0, 330, 0,
      440, 0, 523, 0, 587, 0, 494, 0,
      392, 0, 330, 0, 294, 0, 0, 0,
    ];
    const nightBass = [
      110, 0, 165, 0, 110, 0, 165, 0,
      98, 0, 147, 0, 98, 0, 147, 0,
      110, 0, 165, 0, 131, 0, 196, 0,
      110, 0, 98, 0, 82, 0, 110, 0,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || !this.musicOn || document.hidden) return;
      if (this.ctx.state !== 'running') return;
      const i = this.stepIdx % 32;
      this.stepIdx++;
      const lead = this.isNight ? nightLead[i] : dayLead[i];
      const bass = this.isNight ? nightBass[i] : dayBass[i];
      if (lead > 0) {
        this.playTone(lead, lead, this.isNight ? 0.24 : 0.16, this.isNight ? 'triangle' : 'square', this.isNight ? 0.18 : 0.08, 0, this.musicGain);
      }
      if (bass > 0) {
        this.playTone(bass, bass, 0.2, 'triangle', 0.24, 0, this.musicGain);
      }
    }, 240);
  }
}

export const sound = new SoundEngine();
