// audio.js — all sound is synthesised with WebAudio: a piston engine whose
// note follows the throttle, wind that rises with airspeed, a two-note chime
// for a threaded ring, a thud for touchdown and a warble for the stall
// warning. No audio files, nothing to load, starts on the first gesture.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function blip(freq, at, dur, gain, type) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime + at);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    update(plane) {
      if (!ctx) return;
      const target = muted ? 0 : 0.028 + plane.throttle * 0.075;
      engineGain.gain.setTargetAtTime(plane.onGround && plane.speed < 1 && plane.throttle < 0.05 ? 0.012 : target, ctx.currentTime, 0.12);
      engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 68 + plane.speed * 0.35, ctx.currentTime, 0.1);
      const windTarget = muted ? 0 : Math.min(0.16, Math.pow(plane.speed / 80, 2) * 0.16);
      windGain.gain.setTargetAtTime(plane.onGround ? 0 : windTarget, ctx.currentTime, 0.2);
    },
    ringChime() { blip(880, 0, 0.22, 0.16); blip(1318, 0.09, 0.3, 0.16); },
    touchdown() { blip(72, 0, 0.28, 0.3, 'triangle'); blip(49, 0.02, 0.4, 0.24, 'sine'); },
    crash() { blip(160, 0, 0.5, 0.28, 'sawtooth'); blip(55, 0.05, 0.8, 0.3, 'triangle'); },
    stallWarn() { blip(1180, 0, 0.09, 0.05, 'square'); },
  };
}
