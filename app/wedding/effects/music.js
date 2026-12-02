// Plays the Canon (lib/wedding/score.js) with the Web Audio API: a soft pad,
// a bass, a bell-like theme and, from the second pass on, an arpeggio, all
// through a small generated reverb. Browsers only allow sound after a click
// or tap, so start() must be called from a user gesture.

import { BAR_SECONDS, PROGRESSION, arpeggio, midiToFreq } from 'lib/wedding/score.js';

const LOOKAHEAD_SECONDS = 1.2;
const TICK_MS = 250;
const VOLUME = 0.22;

function makeReverb(ctx) {
    const length = ctx.sampleRate * 2.8;
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i += 1) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.5;
        }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
}

// One note with an envelope: attack, then a hold, then a release.
function note(ctx, out, { midi, start, length, type, gain, attack = 0.02, release = 0.6 }) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = midiToFreq(midi);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(gain, start + attack);
    env.gain.setValueAtTime(gain, start + Math.max(attack, length - release));
    env.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(env).connect(out);
    osc.start(start);
    osc.stop(start + length + 0.05);
}

function scheduleBar(ctx, out, chord, start, pass) {
    const bar = BAR_SECONDS;
    note(ctx, out, { midi: chord.bass, start, length: bar, type: 'sine', gain: 0.16, attack: 0.08, release: 0.5 });
    for (const midi of chord.pad) {
        note(ctx, out, { midi, start, length: bar + 0.3, type: 'triangle', gain: 0.035, attack: 0.5, release: 0.9 });
    }
    note(ctx, out, { midi: chord.theme, start, length: bar * 0.95, type: 'sine', gain: 0.09, attack: 0.01, release: 1.6 });
    if (pass > 0) {
        arpeggio(chord).forEach((midi, i) => {
            note(ctx, out, {
                midi,
                start: start + (i * bar) / 4,
                length: bar / 4 + 0.4,
                type: 'sine',
                gain: 0.045,
                attack: 0.01,
                release: 0.45
            });
        });
    }
}

export function createMusic() {
    let ctx = null;
    let master = null;
    let timer = null;
    let nextBarTime = 0;
    let bar = 0;

    function tick() {
        while (nextBarTime < ctx.currentTime + LOOKAHEAD_SECONDS) {
            const chord = PROGRESSION[bar % PROGRESSION.length];
            const pass = Math.floor(bar / PROGRESSION.length);
            scheduleBar(ctx, master, chord, nextBarTime, pass);
            nextBarTime += BAR_SECONDS;
            bar += 1;
        }
    }

    return {
        get playing() {
            return timer !== null;
        },
        async start() {
            if (timer) return;
            if (!ctx) {
                ctx = new AudioContext();
                master = ctx.createGain();
                const reverb = makeReverb(ctx);
                const wet = ctx.createGain();
                wet.gain.value = 0.45;
                master.connect(ctx.destination);
                master.connect(reverb).connect(wet).connect(ctx.destination);
            }
            await ctx.resume();
            master.gain.cancelScheduledValues(ctx.currentTime);
            master.gain.setValueAtTime(0, ctx.currentTime);
            master.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + 2);
            nextBarTime = ctx.currentTime + 0.1;
            tick();
            timer = setInterval(tick, TICK_MS);
        },
        stop() {
            if (!timer) return;
            clearInterval(timer);
            timer = null;
            const now = ctx.currentTime;
            master.gain.cancelScheduledValues(now);
            master.gain.setValueAtTime(master.gain.value, now);
            master.gain.linearRampToValueAtTime(0, now + 0.8);
            setTimeout(() => ctx && ctx.state === 'running' && !timer && ctx.suspend(), 900);
        },
        close() {
            clearInterval(timer);
            timer = null;
            ctx?.close();
            ctx = null;
        }
    };
}
