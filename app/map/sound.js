// The engine note and the horn, made with Web Audio so there are no sound files.
export function makeSound() {
    let context;
    let engine;
    let volume;
    let muted = false;

    function start() {
        if (context) return context.resume();
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio();
        engine = context.createOscillator();
        engine.type = 'sawtooth';
        const filter = context.createBiquadFilter();
        filter.frequency.value = 600;
        volume = context.createGain();
        volume.gain.value = 0;
        engine.connect(filter).connect(volume).connect(context.destination);
        engine.start();
    }

    return {
        start,
        /** `rpm` is 0 to 1; pass null when there is no engine running. */
        engine(rpm, throttle) {
            if (!context) return;
            const on = rpm !== null && !muted;
            volume.gain.setTargetAtTime(on ? 0.03 + throttle * 0.04 : 0, context.currentTime, 0.08);
            if (on) engine.frequency.setTargetAtTime(40 + rpm * 150, context.currentTime, 0.05);
        },
        horn() {
            start();
            if (!context || muted) return;
            const gain = context.createGain();
            gain.gain.value = 0.08;
            gain.connect(context.destination);
            for (const pitch of [340, 425]) {
                const note = context.createOscillator();
                note.type = 'square';
                note.frequency.value = pitch;
                note.connect(gain);
                note.start();
                note.stop(context.currentTime + 0.4);
            }
        },
        coin() {
            if (!context || muted) return;
            const gain = context.createGain();
            gain.gain.setValueAtTime(0.1, context.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.25);
            gain.connect(context.destination);
            const note = context.createOscillator();
            note.frequency.setValueAtTime(988, context.currentTime);
            note.frequency.setValueAtTime(1319, context.currentTime + 0.08);
            note.connect(gain);
            note.start();
            note.stop(context.currentTime + 0.25);
        },
        toggle() {
            muted = !muted;
            return muted;
        },
        close() {
            context?.close();
        }
    };
}
