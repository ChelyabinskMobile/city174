// Шум воздуха с плавной атакой и спадом. Аудиоконтекст запускается жестом игрока.
let ctx, noise, breath;
function enable() {
  if (!document.getElementById('sound').checked || !window.AudioContext) return false;
  if (!ctx) {
    ctx = new AudioContext();
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return true;
}
function air(frequency, volume, duration, attack) {
  const src = ctx.createBufferSource(),
    tone = ctx.createBiquadFilter(),
    amp = ctx.createGain();
  const t = ctx.currentTime;
  src.buffer = noise;
  src.loop = true;
  tone.type = 'bandpass';
  tone.frequency.setValueAtTime(frequency, t);
  tone.frequency.exponentialRampToValueAtTime(frequency * 0.61, t + duration);
  tone.Q.value = 0.85;
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(volume, t + attack);
  amp.gain.setValueAtTime(volume * 0.93, t + duration * 0.62);
  amp.gain.linearRampToValueAtTime(0, t + duration);
  src.connect(tone).connect(amp).connect(ctx.destination);
  src.start(t);
  src.stop(t + duration + 0.01);
  return () => {
    const end = ctx.currentTime;
    amp.gain.cancelScheduledValues(end);
    amp.gain.setTargetAtTime(0, end, 0.02);
    src.stop(end + 0.11);
  };
}
export function silence() {
  breath?.();
  breath = null;
}
// A continuous filtered air stream. Its envelope ends on key-up, independent of frame rate.
function xros() {
  const t = ctx.currentTime;
  const gain = ctx.createGain(),
    mod = ctx.createOscillator(),
    depth = ctx.createGain();
  const voices = [];
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.32, t + 0.075);
  gain.gain.linearRampToValueAtTime(0.26, t + 0.36);
  gain.connect(ctx.destination);
  mod.frequency.value = 3.45;
  depth.gain.value = 0.012;
  mod.connect(depth).connect(gain.gain);
  mod.start(t);
  for (const [hz, q, vol, offset] of [
    [4550, 0.97, 0.92, 0.16],
    [7630, 1.35, 0.35, 0.47],
    [1350, 0.72, 0.44, 0.98],
  ]) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      level = ctx.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(hz * 0.75, t);
    filter.frequency.exponentialRampToValueAtTime(hz, t + 0.13);
    filter.frequency.linearRampToValueAtTime(hz * 0.94, t + 1.6);
    level.gain.value = vol;
    source.connect(filter).connect(level).connect(gain);
    source.start(t, offset);
    voices.push(source);
  }
  return () => {
    const now = ctx.currentTime;
    depth.gain.setTargetAtTime(0, now, 0.012);
    if (gain.gain.cancelAndHoldAtTime) gain.gain.cancelAndHoldAtTime(now);
    else gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.024);
    for (const node of [...voices, mod]) node.stop(now + 0.16);
  };
}

export function inhale(model) {
  silence();
  if (!enable()) return;
  if (model === 'ixor') {
    breath = xros();
    return;
  }
  const hiss = air(3950, 0.22, 6, 0.16),
    draw = air(1280, 0.15, 6, 0.28);
  breath = () => {
    hiss();
    draw();
  };
}
export function exhale(power) {
  silence();
  if (enable()) breath = air(1080, 0.19 + 0.29 * power, 0.53 + power * 1.42, 0.09);
}

export function bell() {
  if (!enable()) return;
  for (const [hz, delay] of [
    [880, 0],
    [660, 0.21],
  ]) {
    const sine = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + delay;
    sine.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.063, t + 0.013);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.74);
    sine.connect(gain).connect(ctx.destination);
    sine.start(t);
    sine.stop(t + 0.8);
  }
}
