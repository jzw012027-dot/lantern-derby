// Every sound is synthesised with WebAudio — no audio files, so the game stays fully
// offline. Kicks are a low thump, the whistle is two shrill bursts, and a goal raises a
// swell of filtered crowd noise with a few bright tones over it.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
  }

  /** Browsers only allow audio after a gesture; the first key or click calls this. */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
  }

  tone(freqFrom, freqTo, seconds, type, volume, when = 0) {
    if (!this.context) return;
    const t0 = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  noise(seconds, volume, filterFreq, when = 0) {
    if (!this.context) return;
    const t0 = this.context.currentTime + when;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + seconds * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t0);
  }

  kick(power = 0.5) {
    this.tone(150, 55, 0.11, 'sine', 0.35 + power * 0.3);
    this.noise(0.05, 0.08, 900);
  }

  bounce() {
    this.tone(210, 120, 0.06, 'triangle', 0.12);
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i += 1) {
      this.tone(2350, 2250, 0.16, 'square', 0.06, i * 0.22);
      this.noise(0.16, 0.05, 2400, i * 0.22);
    }
  }

  goalCheer() {
    this.noise(1.6, 0.5, 700);
    this.noise(1.6, 0.3, 1200, 0.05);
    this.tone(523, 523, 0.16, 'triangle', 0.16, 0.02);
    this.tone(659, 659, 0.16, 'triangle', 0.16, 0.18);
    this.tone(784, 784, 0.3, 'triangle', 0.18, 0.34);
  }

  click() {
    this.tone(660, 660, 0.05, 'triangle', 0.1);
  }
}
