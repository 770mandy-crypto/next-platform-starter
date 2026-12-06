// Saved letters: each account sees only its own, and the stored record holds
// the request text and the letter, never the attachment or the sender's name.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.MASLUL_STORE = 'memory';
const { saveLetter, listLetters, lettersPrefix } = await import('./letters/store.js');
const { getDb } = await import('./pilot/db.js');

const letter = (subject) => ({
    recipient: { name: 'עיריית חולון', department: '', address: '' },
    subject,
    paragraphs: ['טקסט'],
    requests: [],
    guide: { summary: '', howToSend: [], deadline: '', sources: [] },
    placeholders: []
});

test('each account lists only its own saved letters, newest first', async () => {
    await saveLetter('user-a', { kind: 'parking', situation: 'דוח בשלט מכוסה', recipientHint: '', letter: letter('ערעור 1') });
    await new Promise((r) => setTimeout(r, 5));
    await saveLetter('user-a', { kind: 'parking', situation: 'דוח נוסף', recipientHint: 'חולון', letter: letter('ערעור 2') });
    await saveLetter('user-b', { kind: 'refund', situation: 'ספה לא סופקה', recipientHint: '', letter: letter('ביטול') });

    const a = await listLetters('user-a');
    assert.deepEqual(a.map((l) => l.subject), ['ערעור 2', 'ערעור 1']);
    assert.equal((await listLetters('user-b')).length, 1);
    assert.equal(a[0].situation, 'דוח נוסף');
    assert.equal(a[0].letter, undefined, 'the list omits the full letter');
});

test('a saved record never holds the attachment or the sender block', async () => {
    const userId = 'user-c';
    await saveLetter(userId, { kind: 'other', situation: 'משהו', recipientHint: '', letter: letter('x') });
    const db = await getDb();
    const [key] = await db.list(lettersPrefix(userId));
    const record = await db.get(key);
    assert.equal('attachment' in record, false);
    assert.equal('senderName' in record, false);
    assert.equal(record.situation, 'משהו');
    assert.equal(record.letter.subject, 'x');
});
