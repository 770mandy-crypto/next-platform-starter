// The Canon data the page synthesizes: tuning, bar shape and arpeggio.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PROGRESSION, arpeggio, midiToFreq } from './wedding/score.js';

test('A4 is 440 Hz and an octave doubles the frequency', () => {
    assert.equal(midiToFreq(69), 440);
    assert.equal(midiToFreq(81), 880);
});

test('the progression is the Canon: D A Bm F#m G D G A', () => {
    assert.deepEqual(PROGRESSION.map((c) => c.name), ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A']);
    for (const chord of PROGRESSION) {
        assert.equal(chord.pad.length, 3);
        assert.ok(chord.bass < Math.min(...chord.pad), `${chord.name}: bass under the pad`);
    }
});

test('the arpeggio is the pad an octave up, rising then falling back', () => {
    assert.deepEqual(arpeggio(PROGRESSION[0]), [74, 78, 81, 78]);
});
