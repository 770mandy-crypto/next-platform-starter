// Engine, gear shifts, siren, horn and a radio, all made with Web Audio so there are no sound files to load.

// How each kind of engine sounds: `lump` is how hard each firing is heard, `beat` how often it comes.
const ENGINES = {
    twin: { lump: 0.85, beat: 0.25, grit: 18, tone: 260, air: 420 }, // big V-twin: potato-potato
    four: { lump: 0.18, beat: 1, grit: 6, tone: 700, air: 1800 }, // sports bike: smooth and high
    car: { lump: 0.35, beat: 0.5, grit: 9, tone: 340, air: 700 }
};

export function createSound() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    const audio = new Context();
    const node = (make, settings = {}) => Object.assign(audio[make](), settings);
    const tone = (type, to, frequency) => {
        const o = node('createOscillator', { type });
        if (frequency) o.frequency.value = frequency;
        o.connect(to);
        o.start();
        return o;
    };
    const level = (value, to = audio.destination) => {
        const g = node('createGain');
        g.gain.value = value;
        g.connect(to);
        return g;
    };

    // Engine: oscillators -> distortion -> filter -> a pulsing volume -> master.
    const master = level(0);
    const pulse = level(1, master);
    const filter = node('createBiquadFilter', { type: 'lowpass' });
    filter.Q.value = 3;
    filter.connect(pulse);
    const shaper = node('createWaveShaper');
    shaper.connect(filter);
    let grit = 0;
    const distort = (amount) => {
        if (amount === grit) return;
        grit = amount;
        shaper.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * amount) * 0.9);
    };
    distort(ENGINES.twin.grit);
    const mix = level(0.45, shaper);
    const voices = [
        ['sawtooth', 1],
        ['sawtooth', 1.012],
        ['square', 0.5],
        ['triangle', 2]
    ].map(([type, ratio]) => ({ o: tone(type, mix), ratio }));
    const throb = level(0);
    throb.disconnect();
    throb.connect(pulse.gain);
    const lfo = tone('square', throb, 10);

    // Exhaust hiss, also used for the pops and the drums.
    const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    noise.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
    const hiss = node('createBufferSource', { buffer: noise, loop: true });
    const air = node('createBiquadFilter', { type: 'bandpass' });
    const airLevel = level(0, master);
    hiss.connect(air).connect(airLevel);
    hiss.start();

    const siren = level(0);
    const wail = tone('triangle', siren);

    // A short burst: a tone that dies away, or filtered noise.
    const blip = (at, length, volume, { type, from, to, band } = {}, out = audio.destination) => {
        const g = level(0, out);
        g.gain.setValueAtTime(volume, at);
        g.gain.exponentialRampToValueAtTime(0.001, at + length);
        let source;
        if (from) {
            source = node('createOscillator', { type });
            source.frequency.setValueAtTime(from, at);
            if (to) source.frequency.exponentialRampToValueAtTime(to, at + length);
            source.connect(g);
        } else {
            source = node('createBufferSource', { buffer: noise });
            const f = node('createBiquadFilter', { type: 'bandpass' });
            f.frequency.value = band;
            source.connect(f).connect(g);
        }
        source.start(at);
        source.stop(at + length + 0.02);
    };

    // The radio: a four-bar loop of bass, chords picked one note at a time, and drums.
    const speaker = level(0.5);
    const CHORDS = [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]];
    const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
    let radio = null;
    let beat = 0;
    let when = 0;
    const play = () => {
        while (when < audio.currentTime + 0.25) {
            const [root, ...notes] = CHORDS[Math.floor(beat / 8) % CHORDS.length];
            if (beat % 2 === 0) blip(when, 0.24, 0.12, { type: 'triangle', from: hz(root) }, speaker);
            blip(when, 0.16, 0.035, { type: 'square', from: hz(notes[[0, 1, 2, 1][beat % 4]] + 12) }, speaker);
            if (beat % 4 === 0) blip(when, 0.16, 0.22, { type: 'sine', from: 140, to: 45 }, speaker);
            if (beat % 4 === 2) blip(when, 0.13, 0.09, { band: 1800 }, speaker);
            blip(when, 0.04, 0.035, { band: 8000 }, speaker);
            beat += 1;
            when += 0.21;
        }
    };

    return {
        // Two-tone police siren, louder as they get closer (0 to 1).
        siren(loud) {
            const now = audio.currentTime;
            wail.frequency.setTargetAtTime(Math.floor(now * 2) % 2 ? 900 : 650, now, 0.05);
            siren.gain.setTargetAtTime(loud * 0.07, now, 0.1);
        },
        resume: () => audio.resume(),
        // `pitch` is the vehicle's idle note in Hz; `rpm` runs from 0 to 1 within the gear.
        engine(on, kind, pitch, rpm, gas) {
            const now = audio.currentTime;
            const e = ENGINES[kind];
            const f = pitch * (kind === 'four' ? 1.3 : 0.9) * (1 + rpm * (kind === 'four' ? 3 : 2.1));
            distort(e.grit);
            for (const { o, ratio } of voices) o.frequency.setTargetAtTime(f * ratio, now, 0.05);
            // The firing beat speeds up with the revs and blurs into a roar.
            lfo.frequency.setTargetAtTime(f * e.beat, now, 0.05);
            throb.gain.setTargetAtTime(e.lump * (1 - rpm * 0.7), now, 0.1);
            filter.frequency.setTargetAtTime(e.tone + rpm * 1500 + (gas ? 500 : 0), now, 0.08);
            air.frequency.setTargetAtTime(e.air + rpm * 900, now, 0.1);
            airLevel.gain.setTargetAtTime(gas ? 0.35 + rpm * 0.3 : 0.1, now, 0.1);
            master.gain.setTargetAtTime(on ? 0.055 + (gas ? 0.04 : 0) : 0, now, 0.08);
        },
        // A gear change: the clunk of the box, the revs cut, and a pop from the pipe going up.
        shift(up) {
            const now = audio.currentTime;
            master.gain.cancelScheduledValues(now);
            master.gain.setValueAtTime(0.01, now);
            blip(now, 0.09, 0.2, { type: 'square', from: 110, to: 50 });
            if (up) blip(now + 0.07, 0.11, 0.2, { band: 900 });
        },
        music(on) {
            clearInterval(radio);
            radio = null;
            if (!on) return;
            when = audio.currentTime + 0.05;
            radio = setInterval(play, 100);
        },
        horn() {
            const now = audio.currentTime;
            for (const note of [392, 494]) blip(now, 0.5, 0.12, { type: 'square', from: note });
        },
        close: () => {
            clearInterval(radio);
            audio.close();
        }
    };
}
