// =============================================================================
// synth.js — generate retro sound effects in code (no sound files needed)
// =============================================================================
//
// A digital sound is just a long list of numbers between -1 and 1 ("samples"),
// played back very fast (here 22 050 per second). A speaker cone moves to
// follow those numbers, and that movement is what you hear.
//
//  - A wave that repeats 440 times a second sounds like the note A.
//  - The *shape* of the wave sets the character: square = buzzy/retro,
//    triangle = soft/flute-like, sine = pure, noise = hiss/explosions.
//  - An "envelope" fades the volume in and out so it doesn't click.
//
// We build the samples, wrap them in a WAV file header, and hand back a
// `blob:` URL — which the AssetLoader can load exactly like a real .wav file.
// =============================================================================

export const SAMPLE_RATE = 22050;

/**
 * One tone, optionally sliding in pitch.
 * @param {object} o
 * @param {'square'|'triangle'|'sine'|'saw'|'noise'} [o.wave='square']
 * @param {number} [o.freq=440]       start frequency (Hz); 0 = silence (a rest)
 * @param {number} [o.freqEnd]        end frequency (Hz) — slides from freq
 * @param {number} [o.duration=0.1]   seconds
 * @param {number} [o.volume=0.3]     0..1
 * @param {number} [o.attack=0.005]   fade-in seconds
 * @param {number} [o.release=0.05]   fade-out seconds
 * @param {number} [o.duty=0.5]       square wave "width" (0.125 / 0.25 sound thinner)
 * @returns {Float32Array}
 */
export function tone({
  wave = 'square', freq = 440, freqEnd = freq, duration = 0.1,
  volume = 0.3, attack = 0.005, release = 0.05, duty = 0.5,
} = {}) {
  const n = Math.floor(duration * SAMPLE_RATE);
  const out = new Float32Array(n);
  if (freq <= 0) return out; // a rest: silence

  let phase = 0;          // position within one cycle of the wave, 0..1
  let noiseValue = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    // Exponential slide sounds more natural to our ears than a linear one.
    const f = freq * Math.pow(freqEnd / freq, i / n);
    phase += f / SAMPLE_RATE;
    if (phase >= 1) {
      phase -= 1;
      noiseValue = Math.random() * 2 - 1; // new random value once per cycle = "pitched" noise
    }

    let s;
    switch (wave) {
      case 'square':   s = phase < duty ? 1 : -1; break;
      case 'triangle': s = 1 - 4 * Math.abs(phase - 0.5); break;
      case 'saw':      s = 2 * phase - 1; break;
      case 'sine':     s = Math.sin(phase * 2 * Math.PI); break;
      case 'noise':    s = noiseValue; break;
      default:         s = 0;
    }

    // Envelope: ramp up over `attack`, ramp down over the last `release`.
    let env = 1;
    if (t < attack) env = t / attack;
    const left = duration - t;
    if (left < release) env = Math.min(env, left / release);

    out[i] = s * env * volume;
  }
  return out;
}

/** Glue several sample arrays end to end. */
export function concat(...parts) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/** Play several sample arrays at the same time (add them together). */
export function mix(...tracks) {
  const out = new Float32Array(Math.max(...tracks.map((t) => t.length)));
  for (const t of tracks) for (let i = 0; i < t.length; i++) out[i] += t[i];
  for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i])); // avoid distortion
  return out;
}

/**
 * Turn a melody string into samples.
 * @param {string} notes  e.g. 'C4 E4 G4 - C5'  ('-' = rest)
 * @param {number} noteLength  seconds per note
 * @param {object} toneOptions  passed to tone() (wave, volume...)
 */
export function melody(notes, noteLength, toneOptions = {}) {
  return concat(...notes.trim().split(/\s+/).map((n) =>
    tone({ release: noteLength * 0.4, ...toneOptions, freq: n === '-' ? 0 : noteToFreq(n), duration: noteLength }),
  ));
}

/** 'A4' -> 440, 'C5' -> 523.25, 'F#3' -> 185 ... */
export function noteToFreq(note) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(note);
  if (!m) throw new Error(`Bad note name "${note}"`);
  const semis = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1]] +
    (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * Math.pow(2, semis / 12); // every 12 semitones doubles the frequency
}

/** Wrap samples in a 16-bit mono WAV file and return a blob: URL for it. */
export function toWavURL(samples) {
  const bytes = 44 + samples.length * 2;
  const buf = new ArrayBuffer(bytes);
  const v = new DataView(buf);
  const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };

  // The 44-byte WAV header describes the format of the data that follows.
  str(0, 'RIFF'); v.setUint32(4, bytes - 8, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true);   // header chunk size
  v.setUint16(20, 1, true);                     // format 1 = plain PCM
  v.setUint16(22, 1, true);                     // 1 channel (mono)
  v.setUint32(24, SAMPLE_RATE, true);
  v.setUint32(28, SAMPLE_RATE * 2, true);       // bytes per second
  v.setUint16(32, 2, true);                     // bytes per sample
  v.setUint16(34, 16, true);                    // bits per sample
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);

  // Convert -1..1 floats to 16-bit integers.
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s * 32767, true);
  }
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
