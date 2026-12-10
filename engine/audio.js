// =============================================================================
// audio.js — sound playback with the Web Audio API
// =============================================================================
//
// Web Audio works like a little mixing desk made of connected "nodes":
//
//     [BufferSource] --> [Gain (volume)] --> [Master gain] --> speakers
//
// An AudioBuffer holds decoded sound data (made by the asset loader). To play
// it we create a *new* BufferSource each time — sources are one-shot and
// cheap, so many copies of the same sound can overlap (e.g. lots of coins).
//
// THE iOS RULE: Safari keeps the AudioContext "suspended" (silent) until the
// user touches the screen. We listen for the first tap/key press and call
// `ctx.resume()` from inside that event — the only moment iOS allows it. We
// keep listening afterwards too, because iOS can suspend audio again (phone
// call, switching apps) and the next tap must wake it up.
//
// Also on iPhone: Web Audio is silenced by the ring/silent switch. If you hear
// nothing, check that switch first!
// =============================================================================

export class AudioManager {
  constructor() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = AC ? new AC() : null; // null = no audio support; everything becomes a no-op
    this.muted = false;

    if (this.ctx) {
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this._installUnlock();

      // Pause audio while the page is hidden (e.g. you switched apps).
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.ctx.suspend();
        else this.ctx.resume().catch(() => {}); // may need a tap on iOS; unlock handles that
      });
    }
  }

  /** True once the browser actually lets us make sound. */
  get unlocked() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  _installUnlock() {
    const unlock = () => {
      if (this.ctx.state === 'running') return;
      this.ctx.resume().catch(() => {});
      // Old iOS versions also wanted a sound *started* inside the gesture,
      // so play one sample of silence. Harmless everywhere else.
      const silent = this.ctx.createBufferSource();
      silent.buffer = this.ctx.createBuffer(1, 1, 22050);
      silent.connect(this.ctx.destination);
      silent.start(0);
    };
    // Several event types, because different iOS versions accept different ones.
    for (const type of ['pointerdown', 'touchend', 'mousedown', 'keydown']) {
      window.addEventListener(type, unlock, { capture: true, passive: true });
    }
  }

  /**
   * Turn the raw bytes of a sound file (mp3/wav/ogg/m4a) into an AudioBuffer.
   * Used by the AssetLoader. Older Safari only supports the callback style.
   */
  decode(arrayBuffer) {
    if (!this.ctx) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const p = this.ctx.decodeAudioData(arrayBuffer, resolve, reject);
      if (p && p.then) p.then(resolve, reject);
    });
  }

  /**
   * Play a decoded sound.
   * @param {AudioBuffer} buffer
   * @param {object} [opts]
   * @param {number}  [opts.volume=1]
   * @param {number}  [opts.rate=1]   playback speed (also changes pitch)
   * @param {boolean} [opts.loop=false]
   * @returns {{stop: function}} a handle you can use to stop the sound
   */
  play(buffer, { volume = 1, rate = 1, loop = false } = {}) {
    const handle = { stop() {} };
    if (!this.ctx || !buffer) return handle;

    // A one-shot effect played while audio is still locked would otherwise be
    // queued up and burst out all at once after the first tap. Skip it.
    // Looping sounds (music) are allowed: they just start when unlocked.
    if (!loop && this.ctx.state !== 'running') return handle;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    src.playbackRate.value = rate;

    const gain = this.ctx.createGain();
    gain.gain.value = volume;

    src.connect(gain);
    gain.connect(this.master);
    src.start(0);

    handle.stop = () => {
      try { src.stop(); } catch (e) { /* already stopped */ }
    };
    return handle;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 1;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }
}
