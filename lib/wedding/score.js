// Background music for the wedding page: Pachelbel's Canon in D (public
// domain), as data the browser synthesizes. No audio file is needed.
//
// Notes are MIDI numbers. Each chord lasts one bar; the bass and a soft pad
// play the chord, the theme plays one note per bar, and from the second pass
// on, a gentle arpeggio joins in.

export const BAR_SECONDS = 2.2;

export const PROGRESSION = [
    { name: 'D', bass: 38, pad: [62, 66, 69], theme: 78 },
    { name: 'A', bass: 45, pad: [61, 64, 69], theme: 76 },
    { name: 'Bm', bass: 47, pad: [62, 66, 71], theme: 74 },
    { name: 'F#m', bass: 42, pad: [61, 66, 69], theme: 73 },
    { name: 'G', bass: 43, pad: [62, 67, 71], theme: 71 },
    { name: 'D', bass: 38, pad: [62, 66, 69], theme: 69 },
    { name: 'G', bass: 43, pad: [62, 67, 71], theme: 71 },
    { name: 'A', bass: 45, pad: [61, 64, 69], theme: 73 }
];

export const midiToFreq = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Arpeggio for one bar: the pad an octave up, rising and falling back.
export function arpeggio(chord) {
    const [a, b, c] = chord.pad.map((n) => n + 12);
    return [a, b, c, b];
}
