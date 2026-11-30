import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanId, cleanName, cleanInt, cleanChar, cleanSave } from './girbutz/store.js';

test('player ids must look like the random ids the browser makes', () => {
    assert.equal(cleanId('abcdef12-3456_x'), 'abcdef12-3456_x');
    assert.equal(cleanId('short'), null);
    assert.equal(cleanId('bad id with spaces'), null);
    assert.equal(cleanId('../../etc/passwd'), null);
    assert.equal(cleanId(undefined), null);
});

test('names are trimmed, stripped of markup and capped at 16 characters', () => {
    assert.equal(cleanName('  דני <b>x</b>  '), 'דני bx/b');
    assert.equal(cleanName('a'.repeat(40)).length, 16);
    assert.equal(cleanName('bad\u0000name'), 'badname');
    assert.equal(cleanName(null), '');
});

test('numbers are whole, non-negative and capped', () => {
    assert.equal(cleanInt(12.9), 12);
    assert.equal(cleanInt(-5), 0);
    assert.equal(cleanInt('nope'), 0);
    assert.equal(cleanInt(1e20), 1e12);
});

test('avatar names fall back to the default when they are not plain words', () => {
    assert.equal(cleanChar('shmulik'), 'shmulik');
    assert.equal(cleanChar('../x'), 'shmulik');
});

test('saved progress keeps only the known fields, with their sizes capped', () => {
    const out = cleanSave({
        score: 10, coins: -4, best: 'x',
        owned: { char: ['oren', 'shmulik'], evil: 'not-a-list' },
        equip: { char: 'oren', bad: { nested: true } },
        stats: { scratch: 5, meters: -1 },
        claimed: { m1: true, m2: false },
        friends: ['a', '<script>', 'b'.repeat(99)],
        junk: 'ignored',
    });
    assert.equal(out.score, 10);
    assert.equal(out.coins, 0);
    assert.equal(out.best, 0);
    assert.deepEqual(out.owned, { char: ['oren', 'shmulik'], evil: [] });
    assert.deepEqual(out.equip, { char: 'oren' });
    assert.deepEqual(out.stats, { scratch: 5, meters: 0 });
    assert.deepEqual(out.claimed, { m1: true });
    assert.equal(out.friends[1], 'script');
    assert.equal(out.friends[2].length, 16);
    assert.equal('junk' in out, false);
});
