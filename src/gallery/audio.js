/**
 * Soft, sparse procedural classical museum ambient music (inspired by Erik Satie's Gymnopédies)
 * synthesized cleanly with Web Audio API — zero external audio file dependencies.
 */
export class GalleryAudio {
  constructor() {
    this.ctx = null;
    this.playing = false;
    this.timer = null;
    this.step = 0;
  }

  toggle() {
    if (this.playing) {
      this.stop();
      return false;
    } else {
      this.start();
      return true;
    }
  }

  start() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.playing = true;
    this._scheduleLoop();
  }

  stop() {
    this.playing = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  _playNote(freq, duration = 2.6, gainPeak = 0.045, delay = 0) {
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.18;
    osc2.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  _scheduleLoop() {
    if (!this.playing) return;
    // Warm Gymnopédie-like progression: Gmaj7 -> Dmaj7 -> Em7 -> Cmaj7
    const chords = [
      [196.0, 293.66, 369.99, 493.88], // Gmaj7
      [146.83, 220.0, 277.18, 369.99], // Dmaj7
      [164.81, 246.94, 293.66, 392.0], // Em7
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
    ];
    const melody = [587.33, 659.25, 554.37, 493.88, 440.0, 493.88, 392.0, 440.0];

    const chord = chords[this.step % chords.length];
    // Bass note
    this._playNote(chord[0], 3.2, 0.05, 0);
    // Warm upper triad after 0.65s
    chord.slice(1).forEach((f, idx) => {
      this._playNote(f, 2.5, 0.025, 0.65 + idx * 0.04);
    });
    // Sparse delicate melody note
    const melNote = melody[this.step % melody.length];
    this._playNote(melNote, 2.2, 0.03, 1.35);

    this.step++;
    this.timer = setTimeout(() => this._scheduleLoop(), 2800);
  }
}
