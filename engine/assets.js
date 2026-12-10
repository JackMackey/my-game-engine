// =============================================================================
// assets.js — loading images and sounds before the game starts
// =============================================================================
//
// Loading files over the network is *asynchronous*: you ask for a file, and
// some time later it arrives (or fails). We don't want the game to try to
// draw a sprite whose image hasn't arrived yet, so the usual pattern is:
//
//   1. queue everything:   assets.addImage('hero', 'images/hero.png')
//   2. load it all:        await assets.loadAll(progress => ...)
//   3. use it by name:     assets.image('hero')
//
// Promises let us start all downloads at once and wait for them together.
//
// URLs can be ordinary file paths, `data:` URLs, or `blob:` URLs — the demo
// game generates its art and sounds in code and loads them through here, so
// the same code path would work for real .png / .wav files.
// =============================================================================

export class AssetLoader {
  /** @param {AudioManager} audio  needed to decode sounds */
  constructor(audio) {
    this.audio = audio;
    this.images = new Map();
    this.sounds = new Map();
    this.queue = []; // functions that each return a Promise
  }

  addImage(name, url) {
    this.queue.push(() => loadImage(url).then((img) => this.images.set(name, img)));
    return this; // allows chaining: assets.addImage(...).addImage(...)
  }

  addSound(name, url) {
    this.queue.push(() =>
      fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((bytes) => this.audio.decode(bytes))
        .then((buffer) => this.sounds.set(name, buffer))
        .catch((err) => {
          // A missing sound shouldn't stop the game from running.
          console.warn(`Sound "${name}" failed to load (${url}):`, err);
          this.sounds.set(name, null);
        }),
    );
    return this;
  }

  /**
   * Load everything queued so far.
   * @param {function} [onProgress]  called with a number from 0 to 1
   */
  async loadAll(onProgress) {
    const jobs = this.queue;
    this.queue = [];
    let done = 0;
    if (onProgress) onProgress(jobs.length ? 0 : 1);
    await Promise.all(jobs.map((job) => job().then(() => {
      done++;
      if (onProgress) onProgress(done / jobs.length);
    })));
  }

  image(name) {
    const img = this.images.get(name);
    if (!img) throw new Error(`Image "${name}" was not loaded. Did you call addImage() and loadAll()?`);
    return img;
  }

  /** Returns the AudioBuffer, or null if it failed to load. */
  sound(name) {
    if (!this.sounds.has(name)) throw new Error(`Sound "${name}" was not loaded.`);
    return this.sounds.get(name);
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image: ${url.slice(0, 80)}`));
    img.src = url;
  });
}
