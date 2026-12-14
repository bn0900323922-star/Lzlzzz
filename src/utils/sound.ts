let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Playful WeChat-style ascending two-tone notification pop chime when sending messages.
 */
export function playWechatSendChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // First crisp bubbly pop (G5 ~ 783.99Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(760, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.055);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.085, now + 0.012);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.12);

    // Second playful lifted bell note (D6 ~ 1174.66Hz -> 1318.5Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1174.66, now + 0.068);
    osc2.frequency.exponentialRampToValueAtTime(1318.5, now + 0.125);
    gain2.gain.setValueAtTime(0.001, now + 0.068);
    gain2.gain.exponentialRampToValueAtTime(0.075, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.068);
    osc2.stop(now + 0.25);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playBoardTapSound(isPlayer = true): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isPlayer ? 420 : 510, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  } catch {
    // ignore
  }
}

export function playCardFlipSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.04);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  } catch {
    // ignore
  }
}

export function playGameWinChime(won: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = won ? [587.33, 739.99, 880] : [440, 392];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.085;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.065, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  } catch {
    // ignore
  }
}

/**
 * Crisp synthesized finger snap ("啪") when Load snaps his fingers to forcibly switch games.
 */
export function playFingerSnapSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // 1. Short crisp friction burst (filtered white noise)
    const len = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 3.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2150, now);
    bandpass.Q.setValueAtTime(2.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.45, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(bandpass);
    bandpass.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2. Resonant palm-pocket pop (rapid pitch sweep 1850Hz -> 580Hz)
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1850, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.032);
    oGain.gain.setValueAtTime(0.28, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  } catch {
    // ignore
  }
}

export function playRevolverSpinSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(980 + i * 55, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.022);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.045, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.032);
    }
  } catch {
    // ignore
  }
}

export function playTriggerClickSound(isLiveShot: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    if (!isLiveShot) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1240, now);
      osc.frequency.exponentialRampToValueAtTime(310, now + 0.026);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
      return;
    }

    // Dramatic live shot (punchy low-pass burst + sub thump)
    const len = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.25);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.36, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(170, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    sGain.gain.setValueAtTime(0.28, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sub.connect(sGain);
    sGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.19);
  } catch {
    // ignore
  }
}

/**
 * Crisp Alipay / WeChat Pay success chime (bright ascending chime + sparkling finish).
 */
export function playPaymentSuccessChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 1046.5, start: 0, dur: 0.14, peak: 0.12 }, // C6
      { freq: 1318.51, start: 0.09, dur: 0.16, peak: 0.13 }, // E6
      { freq: 1567.98, start: 0.18, dur: 0.36, peak: 0.15 }, // G6
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.peak, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });
  } catch {
    // ignore
  }
}

/**
 * Clean iOS-style two-tone push notification chime.
 */
export function playNotificationChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const pairs = [
      { freq: 880, delay: 0, dur: 0.16, peak: 0.09 },
      { freq: 1174.66, delay: 0.085, dur: 0.28, peak: 0.1 },
    ];
    pairs.forEach((p) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.freq, now + p.delay);
      gain.gain.setValueAtTime(0.001, now + p.delay);
      gain.gain.exponentialRampToValueAtTime(p.peak, now + p.delay + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.delay + p.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + p.delay);
      osc.stop(now + p.delay + p.dur + 0.02);
    });
  } catch {
    // ignore
  }
}

/**
 * Authoritative double-click system lock alert sound when Load locks an App as handset admin.
 */
export function playAdminLockSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [0, 0.11].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 520 : 340, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 310 : 190, now + offset + 0.07);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.11, now + offset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  } catch {
    // ignore
  }
}

/**
 * Soft incoming phone ringtone marimba phrase when Load calls the user.
 */
export function playIncomingRingtoneBurst(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const phrase = [659.25, 783.99, 987.77, 1318.51];
    phrase.forEach((freq, i) => {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  } catch {
    // ignore
  }
}

/**
 * Crisp metallic "叮叮" double bell chime when bank recharge finishes.
 */
export function playDingDingChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const baseFreq = idx === 0 ? 1760 : 2093; // A6 -> C7 crisp bell ding-ding
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      overtone.frequency.setValueAtTime(baseFreq * 2, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.36);
      osc.connect(gain);
      overtone.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      overtone.start(now + offset);
      osc.stop(now + offset + 0.38);
      overtone.stop(now + offset + 0.38);
    });
  } catch {
    // ignore
  }
}

let lastTickMs = 0;

/**
 * Crisp retro/pixel typewriter "哒" tick sound per character (matches crisp keyclick rhythm without background music).
 */
export function playTypewriterTick(charIndex = 0): void {
  const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (nowPerf - lastTickMs < 24) return;
  lastTickMs = nowPerf;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // Slight organic pitch variation so consecutive "哒哒哒" feels alive like physical mechanical typing
    const detune = ((charIndex % 5) - 2) * 32;

    // 1. Crisp wooden/keystroke transient click
    const len = Math.floor(ctx.sampleRate * 0.014);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.6);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2450 + detune, now);
    bp.Q.setValueAtTime(2.8, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.018, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);

    // 2. Short woody "哒" key body tap
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(860 + detune, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.016);
    oGain.gain.setValueAtTime(0.012, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
  } catch {
    // ignore
  }
}

/**
 * Two distinct screen-edge knock-knock sounds ("扣、扣") when summoning the pixel desk pet.
 */
export function playKnockKnockSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    [0, 0.21].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const bodyOsc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      bodyOsc.type = 'triangle';
      const startFreq = idx === 0 ? 215 : 235;
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(76, t + 0.055);
      bodyOsc.frequency.setValueAtTime(startFreq * 2.4, t);
      bodyOsc.frequency.exponentialRampToValueAtTime(160, t + 0.028);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.24, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

      osc.connect(gain);
      bodyOsc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      bodyOsc.start(t);
      osc.stop(t + 0.095);
      bodyOsc.stop(t + 0.095);
    });
  } catch {
    // ignore
  }
}

/**
 * Crisp contactless NFC reader "逼逼" double-beep when card lands on the rectangular reader pad.
 */
export function playCardTapWaitTone(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    // Synced to when card meets NFC pad (~0.28s) -> crisp double electronic "逼—逼—"
    [0.28, 0.45].forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1780, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.11, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    });
  } catch {
    // ignore
  }
}

/**
 * Crisp electronic "滴滴" double-beep when signing/acknowledging a takeout e-receipt.
 */
export function playReceiptSignBeep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.095);
    });
  } catch {
    // ignore
  }
}

/**
 * Realistic thermal receipt printer stepper-motor whir pulses followed by a crisp paper tear.
 */
export function playReceiptPrinterSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const sampleRate = ctx.sampleRate;
    const totalDur = 1.92;
    const bufferSize = Math.floor(sampleRate * totalDur);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Rhythmic line-feed bursts simulating thermal head stepping
    const bursts: Array<[number, number, number]> = [
      [0.02, 0.24, 2100],
      [0.32, 0.26, 2300],
      [0.64, 0.24, 2000],
      [0.94, 0.28, 2250],
      [1.28, 0.32, 2150],
    ];

    bursts.forEach(([start, dur, freq]) => {
      const t = now + start;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, t);
      bp.Q.setValueAtTime(3.2, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.02);
      gain.gain.setValueAtTime(0.048, t + dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start(t, start, dur + 0.02);

      // Subtle low stepper buzz underneath each feed stroke
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.linearRampToValueAtTime(178, t + dur);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      oscGain.gain.setValueAtTime(0.0001, t);
      oscGain.gain.linearRampToValueAtTime(0.022, t + 0.015);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(lp);
      lp.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });

    // Final crisp serrated paper tear
    const tearStart = now + 1.66;
    const tearDur = 0.2;
    const tearSrc = ctx.createBufferSource();
    tearSrc.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, tearStart);
    hp.frequency.exponentialRampToValueAtTime(5400, tearStart + tearDur);
    const tearGain = ctx.createGain();
    tearGain.gain.setValueAtTime(0.0001, tearStart);
    tearGain.gain.linearRampToValueAtTime(0.075, tearStart + 0.035);
    tearGain.gain.exponentialRampToValueAtTime(0.0001, tearStart + tearDur);
    tearSrc.connect(hp);
    hp.connect(tearGain);
    tearGain.connect(ctx.destination);
    tearSrc.start(tearStart, 0.1, tearDur + 0.02);
  } catch {
    // ignore
  }
}

export type MusicInstrumentType =
  | 'acoustic'
  | 'electric'
  | 'classical'
  | 'ukulele'
  | 'bass'
  | 'piano';

export const INSTRUMENT_OPTIONS: Array<{ id: MusicInstrumentType; label: string }> = [
  { id: 'acoustic', label: '木吉他' },
  { id: 'electric', label: '电吉他' },
  { id: 'classical', label: '古典吉他' },
  { id: 'ukulele', label: '尤克里里' },
  { id: 'bass', label: '贝斯' },
  { id: 'piano', label: '电钢/键盘' },
];

export interface GuitarChordSpec {
  id: string;
  label: string;
  mood: string;
  freqs: number[]; // Always 6-string voicing (String 6 Low -> String 1 High)
}

export const GUITAR_CHORDS: Record<string, GuitarChordSpec> = {
  Am: { id: 'Am', label: 'Am', mood: '深夜感', freqs: [82.41, 110.0, 164.81, 220.0, 261.63, 329.63] },
  F: { id: 'F', label: 'F', mood: '柔和微温', freqs: [87.31, 130.81, 174.61, 220.0, 261.63, 349.23] },
  C: { id: 'C', label: 'C', mood: '干净清澈', freqs: [98.0, 130.81, 164.81, 196.0, 261.63, 329.63] },
  G: { id: 'G', label: 'G', mood: '明亮开阔', freqs: [98.0, 123.47, 146.83, 196.0, 246.94, 392.0] },
  Em: { id: 'Em', label: 'Em', mood: '低沉轻缓', freqs: [82.41, 123.47, 164.81, 196.0, 246.94, 329.63] },
  Dm: { id: 'Dm', label: 'Dm', mood: '克制想念', freqs: [110.0, 146.83, 220.0, 293.66, 349.23, 440.0] },
  E7: { id: 'E7', label: 'E7', mood: '摇滚张力', freqs: [82.41, 123.47, 146.83, 207.65, 246.94, 329.63] },
  Dsus2: { id: 'Dsus2', label: 'Dsus2', mood: '余韵悠长', freqs: [110.0, 146.83, 220.0, 293.66, 329.63, 440.0] },
};

export const GUITAR_STRINGS_STANDARD: Array<{ stringNo: number; note: string; freq: number }> = [
  { stringNo: 6, note: '6弦 E', freq: 82.41 },
  { stringNo: 5, note: '5弦 A', freq: 110.0 },
  { stringNo: 4, note: '4弦 D', freq: 146.83 },
  { stringNo: 3, note: '3弦 G', freq: 196.0 },
  { stringNo: 2, note: '2弦 B', freq: 246.94 },
  { stringNo: 1, note: '1弦 e', freq: 329.63 },
];

function resolveInstrument(tone: boolean | MusicInstrumentType | undefined): MusicInstrumentType {
  if (typeof tone === 'string') return tone;
  return tone ? 'electric' : 'acoustic';
}

/**
 * Multi-instrument plucked/struck synthesizer supporting acoustic, electric, classical, ukulele, bass, and piano.
 */
export function playGuitarNote(
  freq: number,
  durationSec = 1.35,
  instrumentOrElectric: boolean | MusicInstrumentType = 'acoustic',
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx || !Number.isFinite(freq) || freq <= 20) return;
  const inst = resolveInstrument(instrumentOrElectric);

  try {
    const startAt = ctx.currentTime + Math.max(0, delaySec);
    const fundamental = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const bodyFilter = ctx.createBiquadFilter();
    const overtoneGain = ctx.createGain();
    const amp = ctx.createGain();

    let effectiveFreq = freq;
    let effectiveDur = durationSec;
    let peakGain = 0.14;

    if (inst === 'ukulele') {
      effectiveFreq = freq < 220 ? freq * 2 : freq * 1.5;
      effectiveDur = Math.min(1.05, durationSec * 0.8);
      fundamental.type = 'triangle';
      overtone.type = 'sine';
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(Math.min(5200, effectiveFreq * 6.5), startAt);
      bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(600, effectiveFreq * 1.9), startAt + effectiveDur * 0.7);
      bodyFilter.Q.setValueAtTime(1.8, startAt);
      overtoneGain.gain.setValueAtTime(0.28, startAt);
      peakGain = 0.13;
    } else if (inst === 'bass') {
      effectiveFreq = freq > 140 ? freq * 0.5 : freq;
      effectiveDur = Math.max(1.1, durationSec * 1.05);
      fundamental.type = 'triangle';
      overtone.type = 'sine';
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(Math.max(240, effectiveFreq * 3.6), startAt);
      bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(120, effectiveFreq * 1.25), startAt + effectiveDur * 0.65);
      bodyFilter.Q.setValueAtTime(2.0, startAt);
      overtoneGain.gain.setValueAtTime(0.18, startAt);
      peakGain = 0.2;
    } else if (inst === 'classical') {
      fundamental.type = 'sine';
      overtone.type = 'triangle';
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(Math.min(2400, effectiveFreq * 4.0), startAt);
      bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(320, effectiveFreq * 1.35), startAt + effectiveDur * 0.78);
      bodyFilter.Q.setValueAtTime(0.9, startAt);
      overtoneGain.gain.setValueAtTime(0.16, startAt);
      peakGain = 0.16;
    } else if (inst === 'piano') {
      effectiveDur = Math.max(1.5, durationSec * 1.15);
      fundamental.type = 'sine';
      overtone.type = 'triangle';
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(Math.min(4600, effectiveFreq * 6.2), startAt);
      bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(480, effectiveFreq * 1.6), startAt + effectiveDur * 0.82);
      bodyFilter.Q.setValueAtTime(0.7, startAt);
      overtoneGain.gain.setValueAtTime(0.26, startAt);
      peakGain = 0.15;
    } else if (inst === 'electric') {
      fundamental.type = 'sawtooth';
      overtone.type = 'triangle';
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(Math.min(4800, effectiveFreq * 7.5), startAt);
      bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(420, effectiveFreq * 1.55), startAt + effectiveDur * 0.72);
      bodyFilter.Q.setValueAtTime(2.5, startAt);
      overtoneGain.gain.setValueAtTime(0.34, startAt);
      peakGain = 0.11;
    } else {
      // acoustic
      fundamental.type = 'triangle';
      overtone.type = 'triangle';
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(Math.min(3400, effectiveFreq * 5.2), startAt);
      bodyFilter.frequency.exponentialRampToValueAtTime(Math.max(380, effectiveFreq * 1.45), startAt + effectiveDur * 0.72);
      bodyFilter.Q.setValueAtTime(1.4, startAt);
      overtoneGain.gain.setValueAtTime(0.22, startAt);
      peakGain = 0.14;
    }

    fundamental.frequency.setValueAtTime(effectiveFreq, startAt);
    overtone.frequency.setValueAtTime(effectiveFreq * 2, startAt);

    amp.gain.setValueAtTime(0.0001, startAt);
    amp.gain.linearRampToValueAtTime(peakGain, startAt + (inst === 'piano' ? 0.008 : 0.012));
    amp.gain.exponentialRampToValueAtTime(peakGain * 0.25, startAt + Math.min(0.32, effectiveDur * 0.35));
    amp.gain.exponentialRampToValueAtTime(0.0001, startAt + effectiveDur);

    fundamental.connect(bodyFilter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(bodyFilter);
    bodyFilter.connect(amp);
    amp.connect(ctx.destination);

    fundamental.start(startAt);
    overtone.start(startAt);
    fundamental.stop(startAt + effectiveDur + 0.05);
    overtone.stop(startAt + effectiveDur + 0.05);
  } catch {
    // ignore
  }
}

export function playGuitarChord(
  chordId: string,
  direction: 'down' | 'up' = 'down',
  instrumentOrElectric: boolean | MusicInstrumentType = 'acoustic'
): void {
  const spec = GUITAR_CHORDS[chordId] || GUITAR_CHORDS.C;
  const inst = resolveInstrument(instrumentOrElectric);
  const freqs = direction === 'up' ? [...spec.freqs].reverse() : spec.freqs;
  const strumStep = inst === 'piano' ? 0.008 : inst === 'bass' ? 0.014 : 0.026;
  freqs.forEach((f, idx) => {
    playGuitarNote(f, 1.55, inst, idx * strumStep);
  });
}

export function playZuojianGuitarPattern(
  style: 'fingerpick' | 'rock' | 'gentle' | 'ballad',
  instrumentOverride?: MusicInstrumentType,
  callbacks?: {
    onChordStep?: (chord: string, progressPct: number) => void;
    onDone?: () => void;
  }
): {
  title: string;
  progression: string;
  durationMs: number;
  stop: () => void;
} {
  const timers: number[] = [];
  let stopped = false;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!stopped) fn();
    }, ms);
    timers.push(id);
  };

  const stop = () => {
    stopped = true;
    timers.forEach((id) => window.clearTimeout(id));
    timers.length = 0;
  };

  const inst: MusicInstrumentType =
    instrumentOverride || (style === 'rock' ? 'electric' : style === 'ballad' ? 'classical' : 'acoustic');

  if (style === 'rock') {
    // 14.4s energetic band riff
    const bars: Array<{ chord: string; hits: Array<[number, 'down' | 'up']> }> = [
      { chord: 'Em', hits: [[0, 'down'], [280, 'down'], [560, 'up'], [820, 'down'], [1040, 'up']] },
      { chord: 'C', hits: [[0, 'down'], [280, 'down'], [560, 'up'], [820, 'down'], [1040, 'up']] },
      { chord: 'G', hits: [[0, 'down'], [280, 'down'], [560, 'up'], [820, 'down'], [1040, 'up']] },
      { chord: 'E7', hits: [[0, 'down'], [320, 'up'], [640, 'down'], [960, 'down']] },
      { chord: 'Em', hits: [[0, 'down'], [240, 'up'], [480, 'down'], [740, 'up'], [980, 'down']] },
      { chord: 'Dm', hits: [[0, 'down'], [260, 'down'], [540, 'up'], [820, 'down']] },
      { chord: 'C', hits: [[0, 'down'], [280, 'up'], [580, 'down'], [860, 'up']] },
      { chord: 'E7', hits: [[0, 'down'], [420, 'down'], [840, 'up']] },
      { chord: 'Em', hits: [[0, 'down'], [650, 'down']] },
    ];
    const barMs = 1520;
    const totalMs = bars.length * barMs + 600;
    bars.forEach((bar, bIdx) => {
      const barStart = bIdx * barMs;
      schedule(() => {
        callbacks?.onChordStep?.(bar.chord, Math.round(((bIdx + 1) / bars.length) * 100));
      }, barStart);
      bar.hits.forEach(([offset, dir]) => {
        schedule(() => playGuitarChord(bar.chord, dir, inst), barStart + offset);
      });
    });
    schedule(() => callbacks?.onDone?.(), totalMs);
    return {
      title: '乐队排练室摇滚扫弦',
      progression: 'Em → C → G → E7 → Em → Dm → C → E7',
      durationMs: totalMs,
      stop,
    };
  }

  if (style === 'fingerpick') {
    // 14.8s intricate midnight fingerpicking
    const seq = ['Am', 'F', 'C', 'G', 'Am', 'Dm', 'F', 'E7', 'Am'];
    const barMs = 1580;
    const totalMs = seq.length * barMs + 600;
    seq.forEach((ch, bIdx) => {
      const spec = GUITAR_CHORDS[ch] || GUITAR_CHORDS.Am;
      const barStart = bIdx * barMs;
      const patternIdx = [0, 2, 3, 5, 4, 3, 2, 4];
      schedule(() => {
        callbacks?.onChordStep?.(ch, Math.round(((bIdx + 1) / seq.length) * 100));
        patternIdx.forEach((strIdx, nIdx) => {
          const f = spec.freqs[strIdx] || spec.freqs[0];
          playGuitarNote(f, 1.35, inst, nIdx * 0.185);
        });
      }, barStart);
    });
    schedule(() => callbacks?.onDone?.(), totalMs);
    return {
      title: '天台深夜指弹长曲',
      progression: 'Am → F → C → G → Am → Dm → F → E7',
      durationMs: totalMs,
      stop,
    };
  }

  if (style === 'ballad') {
    // 15.2s bittersweet classical/piano ballad
    const seq = ['Dm', 'G', 'C', 'Am', 'Dm', 'E7', 'Am', 'F', 'G', 'C'];
    const barMs = 1480;
    const totalMs = seq.length * barMs + 600;
    seq.forEach((ch, bIdx) => {
      const spec = GUITAR_CHORDS[ch] || GUITAR_CHORDS.C;
      const barStart = bIdx * barMs;
      schedule(() => {
        callbacks?.onChordStep?.(ch, Math.round(((bIdx + 1) / seq.length) * 100));
        playGuitarNote(spec.freqs[0], 1.7, inst, 0);
        playGuitarNote(spec.freqs[2], 1.4, inst, 0.24);
        playGuitarNote(spec.freqs[4], 1.35, inst, 0.48);
        playGuitarNote(spec.freqs[5], 1.45, inst, 0.72);
        playGuitarNote(spec.freqs[3], 1.25, inst, 0.98);
        playGuitarNote(spec.freqs[4], 1.25, inst, 1.2);
      }, barStart);
    });
    schedule(() => callbacks?.onDone?.(), totalMs);
    return {
      title: '凌晨窗边慢板抒情曲',
      progression: 'Dm → G → C → Am → Dm → E7 → Am',
      durationMs: totalMs,
      stop,
    };
  }

  // 'gentle': 14.4s cozy folk acoustic progression
  const gentleBars: Array<{ chord: string; hits: Array<[number, 'down' | 'up']> }> = [
    { chord: 'C', hits: [[0, 'down'], [480, 'up'], [900, 'down'], [1180, 'up']] },
    { chord: 'Dsus2', hits: [[0, 'down'], [480, 'up'], [900, 'down'], [1180, 'up']] },
    { chord: 'Am', hits: [[0, 'down'], [480, 'up'], [900, 'down'], [1180, 'up']] },
    { chord: 'G', hits: [[0, 'down'], [480, 'up'], [900, 'down'], [1180, 'up']] },
    { chord: 'F', hits: [[0, 'down'], [480, 'up'], [900, 'down'], [1180, 'up']] },
    { chord: 'C', hits: [[0, 'down'], [480, 'up'], [900, 'down']] },
    { chord: 'Dm', hits: [[0, 'down'], [480, 'up'], [900, 'down']] },
    { chord: 'G', hits: [[0, 'down'], [520, 'up'], [980, 'down']] },
    { chord: 'C', hits: [[0, 'down'], [720, 'down']] },
  ];
  const barMs = 1520;
  const totalMs = gentleBars.length * barMs + 600;
  gentleBars.forEach((bar, bIdx) => {
    const barStart = bIdx * barMs;
    schedule(() => {
      callbacks?.onChordStep?.(bar.chord, Math.round(((bIdx + 1) / gentleBars.length) * 100));
    }, barStart);
    bar.hits.forEach(([offset, dir]) => {
      schedule(() => playGuitarChord(bar.chord, dir, inst), barStart + offset);
    });
  });
  schedule(() => callbacks?.onDone?.(), totalMs);
  return {
    title: '靠在一起听的民谣长段',
    progression: 'C → Dsus2 → Am → G → F → C → Dm → G → C',
    durationMs: totalMs,
    stop,
  };
}



