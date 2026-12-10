// =============================================================================
// sounds.js — the demo's sound effects and music, synthesised in code
// =============================================================================
//
// Each entry returns a blob: URL to a generated .wav file. main.js loads these
// through the AssetLoader. To use real files instead, replace a line with e.g.
//     game.assets.addSound('jump', 'demo/sounds/jump.mp3');
// (iOS Safari plays .mp3, .m4a/.aac and .wav. Avoid .ogg for iPhone.)
// =============================================================================

import { synth } from '../engine/index.js';

const { tone, concat, mix, melody, toWavURL } = synth;

export function makeSoundURLs() {
  return {
    // Quick upward "boing"
    jump: toWavURL(tone({ wave: 'square', duty: 0.25, freq: 260, freqEnd: 620, duration: 0.14, volume: 0.25 })),

    // Two bright notes: the classic "ding-ding"
    coin: toWavURL(concat(
      tone({ wave: 'square', duty: 0.5, freq: 988, duration: 0.06, volume: 0.2, release: 0.01 }),
      tone({ wave: 'square', duty: 0.5, freq: 1319, duration: 0.22, volume: 0.2, release: 0.18 }),
    )),

    // Crunchy downward noise
    hurt: toWavURL(mix(
      tone({ wave: 'noise', freq: 1800, freqEnd: 200, duration: 0.3, volume: 0.35, release: 0.2 }),
      tone({ wave: 'square', freq: 300, freqEnd: 80, duration: 0.3, volume: 0.15, release: 0.2 }),
    )),

    // Happy rising arpeggio
    win: toWavURL(melody('C5 E5 G5 C6 - G5 C6', 0.11, { wave: 'square', duty: 0.25, volume: 0.2 })),

    // Sad falling notes
    lose: toWavURL(melody('G4 F#4 F4 E4', 0.22, { wave: 'triangle', volume: 0.35 })),

    music: toWavURL(makeMusic()),
  };
}

// A short loop: a melody on a soft square wave over a triangle bass line.
// 32 eighth-notes at 0.2 s each = 6.4 seconds, then it loops.
function makeMusic() {
  const eighth = 0.2;
  const lead = melody(
    'E5 - G5 E5 D5 - C5 - ' +
    'D5 - E5 G5 A5 - G5 - ' +
    'E5 - G5 E5 D5 - C5 D5 ' +
    'E5 - D5 - C5 - - - ',
    eighth, { wave: 'square', duty: 0.125, volume: 0.07 },
  );
  const bass = melody(
    'C3 C3 G3 G3 A2 A2 E3 E3 ' +
    'F2 F2 C3 C3 G2 G2 D3 D3 ' +
    'C3 C3 G3 G3 A2 A2 E3 E3 ' +
    'F2 F2 G2 G2 C3 C3 C3 C3 ',
    eighth, { wave: 'triangle', volume: 0.16 },
  );
  return mix(lead, bass);
}
