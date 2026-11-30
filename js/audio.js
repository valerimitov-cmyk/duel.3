// Procedural Web Audio API sound effects for 19th-Century WebXR Duel

class DuelAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.75;
    this.master.connect(this.ctx.destination);
    this.noiseBuffer = this._createNoiseBuffer(2.0);
  }

  _createNoiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // Crisp 19th-century pocket watch tick for the 3-second cooldown
  playTick(step = 3) {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = step === 1 ? 1320 : step === 2 ? 1100 : 920;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.06);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Metallic hammer cock + referee brass bell at "DRAW!"
  playDrawSignal() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Brass bell partials
    const partials = [880, 1318.5, 1760, 2489];
    partials.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const amp = 0.25 / (idx + 1);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.9);
    });

    // Crisp hammer cock click
    this.playDryClick(0.0);
  }

  // Empty chamber / hammer click
  playDryClick(delay = 0) {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1900, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.025);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  // Black-powder flintlock pistol shot with sharp crack + rolling meadow echo
  playGunshot(isAI = false) {
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // 1. Sharp powder crack (bandpass-filtered noise burst)
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;

    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'lowpass';
    crackFilter.frequency.setValueAtTime(isAI ? 3600 : 4800, now);
    crackFilter.frequency.exponentialRampToValueAtTime(280, now + 0.55);

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(isAI ? 0.85 : 1.0, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.master);
    crack.start(now);
    crack.stop(now + 0.7);

    // 2. Low chest punch
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(175, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    thumpGain.gain.setValueAtTime(0.75, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thump.connect(thumpGain);
    thumpGain.connect(this.master);
    thump.start(now);
    thump.stop(now + 0.2);

    // 3. Distant meadow echo
    const echo = this.ctx.createBufferSource();
    echo.buffer = this.noiseBuffer;
    const echoFilter = this.ctx.createBiquadFilter();
    echoFilter.type = 'bandpass';
    echoFilter.frequency.setValueAtTime(520, now + 0.22);
    echoFilter.Q.value = 1.2;

    const echoGain = this.ctx.createGain();
    echoGain.gain.setValueAtTime(0.0001, now);
    echoGain.gain.setValueAtTime(0.18, now + 0.22);
    echoGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);

    echo.connect(echoFilter);
    echoFilter.connect(echoGain);
    echoGain.connect(this.master);
    echo.start(now + 0.2);
    echo.stop(now + 1.2);
  }

  // Impact thud when bullet hits an avatar
  playHit() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // Victory / Defeat stingers
  playOutcome(playerWon) {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + 0.18;
    const notes = playerWon ? [392.0, 493.88, 587.33, 783.99] : [293.66, 261.63, 220.0, 174.61];

    notes.forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }
}

export const duelAudio = new DuelAudio();
