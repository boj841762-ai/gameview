// Procedural WebAudio ambience. No fetched audio, decoded samples, or event-time buffer creation.
const TAU = Math.PI * 2;
const clamp01 = value => Math.max(0, Math.min(1, value));

export function createAudioWorld(lab, emit = () => {}) {
  const disabled = new URLSearchParams(location.search).get('audio') === '0';
  const sceneName = new URLSearchParams(location.search).get('scene') || 'aurora';
  const env = { ctx: null, master: null, ambient: null, effects: null, reverb: null, compressor: null, nodes: {},
    sources: [], voices: [], initialized: false, gesture: false, muted: false, disposed: false, accumulated: 0,
    lastX: null, lastZ: 0, footSide: 0, nextBird: 0, birdSerial: 0, inside: false, room: null };
  const report = (type, detail = {}) => emit(type, detail);

  function noiseBuffer(ctx, seconds, seed) {
    const length = Math.ceil(ctx.sampleRate * seconds), data = new Float32Array(length);
    let s = seed >>> 0;
    for (let i = 0; i < length; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      data[i] = (s / 2147483648 - 1) * 0.76;
    }
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    buffer.copyToChannel(data, 0);
    return buffer;
  }
  function gainNode(ctx, value = 0) { const node = ctx.createGain(); node.gain.value = value; return node; }
  function smoothGain(node, value, seconds = 0.28) {
    const ctx = env.ctx;
    if (!ctx || !node) return;
    const param = node.gain;
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, Math.max(0.012, seconds));
  }
  function loopingNoise(ctx, buffer, parent, { low, high, gain = 1, q = 0.7 } = {}) {
    const source = ctx.createBufferSource();
    const band = ctx.createBiquadFilter();
    const amp = gainNode(ctx, gain);
    source.buffer = buffer; source.loop = true;
    band.type = high ? 'bandpass' : 'lowpass';
    band.frequency.value = high || low || 800;
    band.Q.value = q;
    if (low && high) { band.type = 'bandpass'; band.frequency.value = Math.sqrt(low * high); band.Q.value = 0.7; }
    source.connect(band); band.connect(amp); amp.connect(parent); source.start();
    env.sources.push(source);
    return { source, filter: band, gain: amp };
  }
  function envelope(param, ctx, peak, attack, release, at = ctx.currentTime) {
    param.cancelScheduledValues(at);
    param.setValueAtTime(Math.max(0.0001, param.value), at);
    param.linearRampToValueAtTime(Math.max(0.0001, peak), at + attack);
    param.exponentialRampToValueAtTime(0.0001, at + attack + release);
  }

  function init() {
    if (disabled || env.initialized || env.disposed) return false;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { report('audio-status', { available: false }); return false; }
    try {
      const ctx = env.ctx = new Ctx({ latencyHint: 'interactive' });
      const master = env.master = gainNode(ctx, 0.78);
      const compressor = env.compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -17; compressor.knee.value = 16; compressor.ratio.value = 2.6;
      compressor.attack.value = 0.012; compressor.release.value = 0.24;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -1.5; limiter.knee.value = 1; limiter.ratio.value = 16;
      limiter.attack.value = 0.002; limiter.release.value = 0.10;
      master.connect(compressor); compressor.connect(limiter); limiter.connect(ctx.destination);
      const ambient = env.ambient = gainNode(ctx, 0.72);
      const effects = env.effects = gainNode(ctx, 0.94);
      const send = env.reverb = gainNode(ctx, 0.12);
      const convolver = ctx.createConvolver();
      const impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 1.25), ctx.sampleRate);
      let seed = 50237;
      for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < data.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const t = i / data.length;
          const early = i < ctx.sampleRate * 0.055 ? Math.sin(i / (channel ? 17 : 23)) * 0.14 : 0;
          data[i] = ((seed / 2147483648 - 1) * Math.pow(1 - t, sceneName === 'foxhollow' ? 4.5 : 7.5) * 0.11) + early;
        }
      }
      convolver.buffer = impulse;
      ambient.connect(master); effects.connect(master); effects.connect(send); send.connect(convolver); convolver.connect(master);
      env.room = gainNode(ctx, 0);
      const roomConv = ctx.createConvolver(); roomConv.buffer = impulse;
      env.room.connect(roomConv); roomConv.connect(master);
      const air = noiseBuffer(ctx, 3.2, 11717);
      const lowWind = loopingNoise(ctx, air, ambient, { low: 420, gain: 0 });
      const highWind = loopingNoise(ctx, air, ambient, { low: 620, high: 4400, gain: 0.0001 });
      const water = loopingNoise(ctx, air, ambient, { low: 110, high: 1050, gain: 0.0001, q: 1.2 });
      const foliage = loopingNoise(ctx, air, ambient, { low: 1400, high: 6200, gain: 0.0001, q: 0.55 });
      const fire = loopingNoise(ctx, noiseBuffer(ctx, 1.7, 8871), ambient, { low: 115, high: 2400, gain: 0.0001, q: 1.1 });
      const lfo = ctx.createOscillator(), lfoGain = gainNode(ctx, 0.11);
      lfo.type = 'sine'; lfo.frequency.value = 0.18; lfo.connect(lfoGain); lfoGain.connect(lowWind.filter.frequency); lfo.start();
      env.sources.push(lfo);
      Object.assign(env.nodes, { lowWind, highWind, water, foliage, fire, convolver, ambient, effects, master, lfo });

      // Reusable continuous voices: trigger envelopes on these oscillators rather than creating sound sources per step.
      const makeVoice = (kind, freq, out, gain = 0.0001, type = 'sine') => {
        const osc = ctx.createOscillator(), amp = gainNode(ctx, gain);
        osc.type = type; osc.frequency.value = freq; osc.connect(amp); amp.connect(out); osc.start();
        env.sources.push(osc); env.voices.push({ osc, gain: amp, kind }); return env.voices.at(-1);
      };
      makeVoice('foot-thud', 104, effects, 0.0001, 'sine');
      makeVoice('foot-crunch', 2400, effects, 0.0001, 'sawtooth');
      makeVoice('ripple', 650, effects, 0.0001, 'sine');
      makeVoice('creak', 220, effects, 0.0001, 'triangle');
      const chirps = Array.from({ length: 6 }, (_, i) => makeVoice(`bird-${i}`, 2200 + i * 360, effects, 0.0001, 'sine'));
      env.nodes.chirps = chirps;
      env.nodes.noiseBuffer = air;
      env.initialized = true;
      report('audio-status', { available: true, enabled: true, muted: env.muted });
      return true;
    } catch (error) {
      report('audio-status', { available: false, error: String(error?.message ?? error) });
      return false;
    }
  }

  async function resume() {
    env.gesture = true;
    if (!init() || !env.ctx) return;
    if (env.ctx.state !== 'running') {
      try { await env.ctx.resume(); } catch (error) { report('audio-status', { available: true, suspended: true, error: String(error?.message ?? error) }); }
    }
    smoothGain(env.master, env.muted ? 0 : 0.78, 0.04);
  }
  function playVoice(kind, frequency, strength, duration = 0.18) {
    const voice = env.voices.find(item => item.kind === kind);
    if (!voice || !env.ctx || env.ctx.state !== 'running' || env.muted) return;
    const now = env.ctx.currentTime;
    voice.osc.frequency.cancelScheduledValues(now);
    voice.osc.frequency.setValueAtTime(Math.max(30, frequency), now);
    envelope(voice.gain.gain, env.ctx, Math.max(0.001, strength), 0.008, duration - 0.008, now);
  }
  function chirp() {
    if (!env.voices.length || env.muted || !env.ctx || env.ctx.state !== 'running') return;
    const voice = env.nodes.chirps[Math.floor(Math.random() * env.nodes.chirps.length)];
    const now = env.ctx.currentTime, f = 1800 + Math.random() * 2800;
    voice.osc.frequency.cancelScheduledValues(now);
    voice.osc.frequency.setValueAtTime(f, now);
    voice.osc.frequency.exponentialRampToValueAtTime(f * (0.84 + Math.random() * 0.45), now + 0.09 + Math.random() * 0.12);
    envelope(voice.gain.gain, env.ctx, 0.018 + Math.random() * 0.012, 0.007, 0.10 + Math.random() * 0.18, now);
  }
  async function setMuted(value) {
    env.muted = !!value;
    if (!env.initialized && !env.muted && env.gesture) init();
    if (env.initialized) {
      if (!env.muted && env.ctx.state === 'suspended' && env.gesture) await resume();
      smoothGain(env.master, env.muted ? 0 : 0.78, 0.035);
    }
    report('audio-status', { enabled: !disabled, available: env.initialized, muted: env.muted });
  }

  const gesture = () => { if (!disabled && !env.muted) void resume(); };
  lab.renderer.domElement.addEventListener('pointerdown', gesture);
  window.addEventListener('keydown', gesture, { passive: true });
  const visibility = () => {
    if (!env.ctx) return;
    if (document.hidden) void env.ctx.suspend().catch(() => {});
    else if (env.gesture && !env.muted) void resume();
  };
  document.addEventListener('visibilitychange', visibility);
  const pagehide = () => { env.disposed = true; if (env.ctx && env.ctx.state !== 'closed') void env.ctx.close().catch(() => {}); };
  addEventListener('pagehide', pagehide, { once: true });

  const api = {
    setMuted,
    toggle() { return setMuted(!env.muted); },
    get muted() { return env.muted; },
    get available() { return env.initialized; },
    resume,
    update(dt) {
      if (disabled || !env.ctx || env.ctx.state !== 'running') return;
      const ctx = env.ctx, world = lab.worldLife;
      const wind = lab.shared.uWind.value.z, underground = world?.audioState?.(lab.player?.feet);
      const speed = Math.max(0, lab.player?.speed ?? 0);
      const ambient = env.nodes;
      smoothGain(ambient.lowWind.gain, 0.035 + wind * 0.024, 0.32);
      smoothGain(ambient.highWind.gain, 0.002 + wind * 0.003 + speed * 0.0011, 0.42);
      smoothGain(ambient.foliage.gain, (sceneName === 'autumn' || sceneName === 'emberholm' ? 0.011 : 0.0045) * (0.35 + wind * 0.45 + speed * 0.4), 0.48);
      smoothGain(ambient.water.gain, (sceneName === 'aurora' || underground?.water ? 0.013 : 0.0002), 0.5);
      smoothGain(ambient.fire.gain, (sceneName === 'foxhollow' || sceneName === 'emberholm' || underground?.inside ? 0.008 : 0.0002), 0.6);
      smoothGain(env.room, underground?.inside ? 0.24 : 0.0, 0.65);
      const now = performance.now() / 1000;
      if (now > env.nextBird && (sceneName === 'autumn' || sceneName === 'emberholm' || sceneName === 'foxhollow')) {
        chirp(); env.nextBird = now + 3.2 + Math.random() * 7.5;
      }
      const player = lab.player;
      if (!player?.feet) return;
      if (env.lastX === null) { env.lastX = player.feet.x; env.lastZ = player.feet.z; return; }
      const dx = player.feet.x - env.lastX, dz = player.feet.z - env.lastZ;
      env.accumulated += Math.hypot(dx, dz);
      env.lastX = player.feet.x; env.lastZ = player.feet.z;
      const grounded = player.grounded && player.mode !== 'air' && player.mode !== 'jump';
      const stride = player.speed > 4.3 ? 0.78 : player.speed > 1.6 ? 0.62 : 0.86;
      if (!grounded || player.speed < 0.6 || env.accumulated < stride) return;
      env.accumulated %= stride;
      env.footSide ^= 1;
      const snow = sceneName === 'aurora' || sceneName === 'foxhollow' || sceneName === 'facet';
      const wet = lab.shared.uWeatherWet?.value ?? 0;
      const impact = snow ? 0.11 : (sceneName === 'emberholm' ? 0.12 : 0.085);
      playVoice('foot-thud', snow ? 95 + env.footSide * 12 : 120 + env.footSide * 20, impact, 0.16);
      playVoice('foot-crunch', snow ? 1500 + Math.random() * 700 : 2100 + Math.random() * 1000, snow ? 0.023 + (1 - Math.min(1, player.speed / 6)) * 0.012 : 0.012 + wet * 0.02, snow ? 0.17 : 0.11);
      if (underground?.water) playVoice('ripple', 950 - Math.random() * 300, 0.012, 0.32);
      if (speed > 3.2) report('audio-footstep', { surface: snow ? 'snow' : wet > 0.2 ? 'mud' : 'leaf' });
    },
    dispose() {
      env.disposed = true;
      lab.renderer.domElement.removeEventListener('pointerdown', gesture);
      removeEventListener('keydown', gesture);
      document.removeEventListener('visibilitychange', visibility);
      if (env.ctx && env.ctx.state !== 'closed') void env.ctx.close().catch(() => {});
    },
    stats: () => ({ available: env.initialized, state: env.ctx?.state ?? 'suspended', muted: env.muted, sources: env.sources.length, voices: env.voices.length }),
  };
  if (disabled) report('audio-status', { available: false, disabled: true, muted: true });
  return api;
}