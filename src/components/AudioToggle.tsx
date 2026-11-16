import { useEffect, useRef, useState } from 'react';

// Pentatonica C maggiore per i click "spaziali"
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
// scala estesa per la melodia (C4-E5, C major)
const MELODY_SCALE = [
  261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99,
];
// arpeggio per il pickup di una stella (C-E-G-C, una mini-fanfara)
const PICKUP_ARPEGGIO = [523.25, 659.25, 783.99, 1046.5];

// Reverb sintetica: white noise con decay esponenziale, niente file esterni.
function createReverbBuffer(ctx: AudioContext, duration = 3.5, decay = 2.5) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}

// Layer audio:
//  · DRONE PAD: Cmaj9 di soli sine con LFO di breathing/detune (sempre on)
//  · MELODY: cluster random di 1-3 note in C maggiore ogni 2-4 s, soft attack
//    e tail lungo via reverb → sensazione "windchime spaziali"
//  · CLICK: pluck pentatonico breve su pointerdown
//  · PICKUP: arpeggio C-E-G-C8va su evento custom `star:collected`
//
// Tutti i layer condividono il bus reverb. Tutti rispondono al gate dell'utente.
export default function AudioToggle() {
  const [on, setOn] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const reverbRef = useRef<ConvolverNode | null>(null);
  const onRef = useRef(false);
  const lastClickAtRef = useRef(0);
  const melodyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onRef.current = on;
  }, [on]);

  const setupGraph = (ctx: AudioContext) => {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    masterRef.current = master;

    const reverb = ctx.createConvolver();
    reverb.buffer = createReverbBuffer(ctx, 3.5, 2.5);
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.55;
    reverb.connect(reverbGain).connect(master);
    reverbRef.current = reverb;

    const droneBus = ctx.createGain();
    droneBus.gain.value = 0.7;
    droneBus.connect(master);

    const droneReverbSend = ctx.createGain();
    droneReverbSend.gain.value = 0.45;
    droneReverbSend.connect(reverb);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    lp.Q.value = 0.4;
    lp.connect(droneBus);
    lp.connect(droneReverbSend);

    const partials = [
      { freq: 65.41,  gain: 0.16, lfo: 0.07 }, // C2
      { freq: 130.81, gain: 0.20, lfo: 0.09 }, // C3
      { freq: 164.81, gain: 0.16, lfo: 0.11 }, // E3
      { freq: 196.00, gain: 0.16, lfo: 0.13 }, // G3
      { freq: 246.94, gain: 0.10, lfo: 0.17 }, // B3
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = p.freq;

      const g = ctx.createGain();
      g.gain.value = p.gain * 0.55;

      const breathLfo = ctx.createOscillator();
      breathLfo.frequency.value = 0.04 + Math.random() * 0.08;
      const breathDepth = ctx.createGain();
      breathDepth.gain.value = p.gain * 0.35;
      breathLfo.connect(breathDepth).connect(g.gain);
      breathLfo.start();

      const detuneLfo = ctx.createOscillator();
      detuneLfo.frequency.value = p.lfo;
      const detuneDepth = ctx.createGain();
      detuneDepth.gain.value = 4;
      detuneLfo.connect(detuneDepth).connect(osc.detune);
      detuneLfo.start();

      osc.connect(g).connect(lp);
      osc.start();
    }
  };

  const ensureContext = () => {
    if (ctxRef.current) return ctxRef.current;
    const Ctor = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    ctxRef.current = ctx;
    setupGraph(ctx);
    return ctx;
  };

  // Voce singola riutilizzabile: fondamentale sine + ottava per shimmer,
  // routing dry/wet, envelope linear-attack/exponential-decay.
  const pluck = (
    freq: number,
    when: number,
    dryAmp = 0.22,
    wetAmp = 0.4,
    attack = 0.006,
    decay = 0.5,
  ) => {
    const ctx = ctxRef.current;
    const reverb = reverbRef.current;
    const master = masterRef.current;
    if (!ctx || !reverb || !master) return;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    lp.Q.value = 0.5;

    const dry = ctx.createGain();
    dry.gain.value = 0;
    dry.connect(master);

    const wet = ctx.createGain();
    wet.gain.value = 0;
    wet.connect(reverb);

    lp.connect(dry);
    lp.connect(wet);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = freq;
    osc1.connect(lp);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.28;
    osc2.connect(osc2Gain).connect(lp);

    dry.gain.setValueAtTime(0, when);
    dry.gain.linearRampToValueAtTime(dryAmp, when + attack);
    dry.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);

    wet.gain.setValueAtTime(0, when);
    wet.gain.linearRampToValueAtTime(wetAmp, when + attack);
    wet.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay * 1.4);

    const stopAt = when + attack + decay * 1.5 + 0.05;
    osc1.start(when);
    osc1.stop(stopAt);
    osc2.start(when);
    osc2.stop(stopAt);
  };

  const playClick = () => {
    if (!onRef.current) return;
    const ctx = ctxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastClickAtRef.current < 0.05) return;
    lastClickAtRef.current = now;
    const freq = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
    pluck(freq, now);
  };

  const playPickup = () => {
    if (!onRef.current) return;
    const ctx = ctxRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;
    // arpeggio ascendente C-E-G-C, decay più lungo per il "magic chime"
    PICKUP_ARPEGGIO.forEach((f, i) => {
      pluck(f, now + i * 0.06, 0.18, 0.45, 0.005, 0.65);
    });
  };

  // Melodia: cluster random di 1-3 note in C maggiore, pause 2-4.5 s tra
  // i cluster. Soft attack (120 ms) + tail lungo (1.8 s) → "musica spaziale".
  const scheduleNextMelodyEvent = () => {
    if (!onRef.current || !ctxRef.current) {
      melodyTimerRef.current = null;
      return;
    }
    const ctx = ctxRef.current;
    const now = ctx.currentTime;

    const clusterSize = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < clusterSize; i++) {
      const freq =
        MELODY_SCALE[Math.floor(Math.random() * MELODY_SCALE.length)];
      pluck(freq, now + i * (0.1 + Math.random() * 0.2), 0.07, 0.32, 0.12, 1.8);
    }

    const delay = 2000 + Math.random() * 2500;
    melodyTimerRef.current = window.setTimeout(scheduleNextMelodyEvent, delay);
  };

  const startMelody = () => {
    if (melodyTimerRef.current !== null) return;
    melodyTimerRef.current = window.setTimeout(
      scheduleNextMelodyEvent,
      800 + Math.random() * 1200,
    );
  };

  const stopMelody = () => {
    if (melodyTimerRef.current !== null) {
      window.clearTimeout(melodyTimerRef.current);
      melodyTimerRef.current = null;
    }
  };

  // atterraggio dell'astronauta sulla luna: un "tonfo" basso e morbido
  const playLand = () => {
    if (!onRef.current) return;
    const ctx = ctxRef.current;
    if (!ctx) return;
    pluck(PENTATONIC[0] / 2, ctx.currentTime, 0.12, 0.3, 0.004, 0.3);
  };

  // listener globali: click utente + raccolta stella nel mini-game
  useEffect(() => {
    const handleClick = () => playClick();
    const handlePickup = () => playPickup();
    window.addEventListener('keyup', handleClick);
    window.addEventListener('pointerdown', handleClick);
    window.addEventListener('star:collected', handlePickup);
    window.addEventListener('moon:land', playLand);
    return () => {
      window.removeEventListener('keyup', handleClick);
      window.removeEventListener('pointerdown', handleClick);
      window.removeEventListener('star:collected', handlePickup);
      window.removeEventListener('moon:land', playLand);
    };
  }, []);

  const toggle = async () => {
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') await ctx.resume();

    const next = !on;
    setOn(next);
    if (masterRef.current) {
      const now = ctx.currentTime;
      masterRef.current.gain.cancelScheduledValues(now);
      masterRef.current.gain.setValueAtTime(masterRef.current.gain.value, now);
      masterRef.current.gain.linearRampToValueAtTime(next ? 0.09 : 0, now + 0.8);
    }
    if (next) startMelody();
    else stopMelody();
  };

  return (
    <button
      type="button"
      className={`audio-toggle ${on ? 'on' : ''}`}
      onClick={toggle}
      aria-label={on ? 'Turn ambient audio off' : 'Turn ambient audio on'}
    >
      <span className="audio-bars" aria-hidden="true">
        <span /><span /><span /><span />
      </span>
      <span>{on ? 'AMBIENT · ON' : 'AMBIENT'}</span>
    </button>
  );
}
