// Every sound is synthesized here, including the music (an original loop).
export function makeAudio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.connect(ctx.destination);
    const music = ctx.createGain();
    music.gain.value = 0.5;
    music.connect(master);

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const bed = (type, freq, gain) => {
        const src = ctx.createBufferSource();
        src.buffer = noise;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = freq;
        const out = ctx.createGain();
        out.gain.value = gain;
        src.connect(filter).connect(out).connect(master);
        src.start();
        return out;
    };
    bed('lowpass', 240, 0.12); // the hum of the city
    const wind = bed('bandpass', 700, 0);

    function tone(freq, at, length, { type = 'sine', gain = 0.1, to = master, attack = 0.01 } = {}) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(gain, at + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, at + length);
        osc.connect(g).connect(to);
        osc.start(at);
        osc.stop(at + length + 0.05);
    }
    const hiss = (at, length, gain) => {
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const f = ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 7000;
        const g = ctx.createGain();
        g.gain.setValueAtTime(gain, at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + length);
        src.connect(f).connect(g).connect(music);
        src.start(at);
        src.stop(at + length);
    };

    // Four bars: Fmaj7, Em7, Dm7, Cmaj7, at 84 beats a minute.
    const chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
    const melody = [76, 0, 72, 74, 0, 71, 0, 67, 69, 0, 72, 0, 67, 0, 64, 0];
    const hz = (m) => 440 * 2 ** ((m - 69) / 12);
    const beat = 60 / 84;
    let next = ctx.currentTime + 0.2;
    let step = 0;
    const timer = setInterval(() => {
        while (next < ctx.currentTime + 0.4) {
            const chord = chords[Math.floor(step / 8) % 4];
            if (step % 8 === 0) for (const n of chord) tone(hz(n), next, beat * 3.8, { type: 'triangle', gain: 0.035, to: music, attack: 0.08 });
            if (step % 4 === 0) tone(hz(chord[0] - 12), next, beat * 1.4, { gain: 0.11, to: music });
            if (step % 4 === 0) tone(62, next, 0.18, { gain: 0.14, to: music });
            hiss(next, 0.04, step % 2 ? 0.02 : 0.035);
            const note = melody[step % 16];
            if (note && Math.floor(step / 32) % 2) tone(hz(note), next, beat * 0.9, { gain: 0.035, to: music });
            next += beat / 2;
            step += 1;
        }
    }, 100);

    return {
        resume: () => ctx.resume(),
        pause: () => ctx.suspend(),
        wind: (speed) => wind.gain.setTargetAtTime(Math.min(0.12, speed * speed * 0.0007), ctx.currentTime, 0.2),
        bell() {
            for (const d of [0, 0.16]) for (const f of [2093, 3136, 4186]) tone(f, ctx.currentTime + d, 0.7, { gain: 0.07, attack: 0.002 });
        },
        horn() {
            for (const f of [392, 494]) tone(f, ctx.currentTime, 0.45, { type: 'square', gain: 0.025, attack: 0.02 });
        },
        step: () => tone(95 + Math.random() * 30, ctx.currentTime, 0.07, { type: 'triangle', gain: 0.07 }),
        crash() {
            for (const [f, d] of [[70, 0], [110, 0.12], [52, 0.3]]) tone(f, ctx.currentTime + d, 0.3, { type: 'square', gain: 0.16 });
            tone(1900, ctx.currentTime + 0.06, 0.25, { type: 'triangle', gain: 0.05 });
        },
        bump: () => tone(80, ctx.currentTime, 0.25, { type: 'square', gain: 0.2 }),
        cheer: () => [72, 76, 79, 84].forEach((n, i) => tone(hz(n), ctx.currentTime + i * 0.09, 0.4, { type: 'triangle', gain: 0.12 })),
        setMusic: (on) => music.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.1),
        close() {
            clearInterval(timer);
            ctx.close();
        }
    };
}
