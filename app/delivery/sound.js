// Engine note and horn, made with Web Audio so there are no sound files to load.
export function createSound() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    const audio = new Context();
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = audio.createGain();
    gain.gain.value = 0;
    filter.connect(gain).connect(audio.destination);
    // Two slightly detuned saws give the uneven thump of a big twin.
    const engines = [1, 1.51].map((ratio) => {
        const o = audio.createOscillator();
        o.type = 'sawtooth';
        o.connect(filter);
        o.start();
        return { o, ratio };
    });
    const wail = audio.createOscillator();
    const wailGain = audio.createGain();
    wail.type = 'triangle';
    wailGain.gain.value = 0;
    wail.connect(wailGain).connect(audio.destination);
    wail.start();
    return {
        // Two-tone police siren, louder as they get closer (0 to 1).
        siren(level) {
            const now = audio.currentTime;
            wail.frequency.setTargetAtTime(Math.floor(now * 2) % 2 ? 900 : 650, now, 0.05);
            wailGain.gain.setTargetAtTime(level * 0.07, now, 0.1);
        },
        resume: () => audio.resume(),
        // `pitch` is the vehicle's idle note in Hz; `speed` runs from 0 to 1.
        engine(on, pitch, speed, gas) {
            const now = audio.currentTime;
            for (const { o, ratio } of engines) o.frequency.setTargetAtTime(pitch * ratio * (1 + speed * 2.2), now, 0.08);
            filter.frequency.setTargetAtTime(320 + speed * 700 + (gas ? 250 : 0), now, 0.1);
            gain.gain.setTargetAtTime(on ? 0.05 + (gas ? 0.035 : 0) : 0, now, 0.1);
        },
        horn() {
            const now = audio.currentTime;
            const volume = audio.createGain();
            volume.gain.setValueAtTime(0.14, now);
            volume.gain.setTargetAtTime(0, now + 0.3, 0.05);
            volume.connect(audio.destination);
            for (const note of [392, 494]) {
                const o = audio.createOscillator();
                o.type = 'square';
                o.frequency.value = note;
                o.connect(volume);
                o.start(now);
                o.stop(now + 0.6);
            }
        },
        close: () => audio.close()
    };
}
