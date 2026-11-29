// The private teacher chat: grounded in the student's sign-up details and notes,
// keeps history, and refuses empty, long, or un-set-up requests.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTutorService } from './tutor/service.js';
import { chatSystemPrompt, MAX_MESSAGE_CHARS, HISTORY_TURNS } from './tutor/chat.js';

function memoryDb() {
    const m = new Map();
    return {
        async get(k) { return m.has(k) ? structuredClone(m.get(k)) : null; },
        async set(k, v) { m.set(k, structuredClone(v)); },
        async list(prefix) { return [...m.keys()].filter((k) => k.startsWith(prefix)).sort(); }
    };
}

function recordingLlm(reply = 'הנה רמז: מה קורה לשני המספרים כשמחברים?') {
    const calls = [];
    return {
        calls,
        messages: {
            create: async (args) => {
                // Track planning uses the same client; only chat calls are recorded here.
                if (args.system.includes('מתכנן')) return { content: [{ type: 'text', text: '{}' }] };
                calls.push(args);
                return { content: [{ type: 'text', text: reply }] };
            }
        }
    };
}

test('system prompt names the grade, subjects, notes, and the no-spoiler rule', () => {
    const profile = { grade: 8, subjects: [{ id: 'gemara', label: 'גמרא' }, { id: 'math', label: 'מתמטיקה' }], notes: 'לומד את מסכת ברכות, פרק ראשון' };
    const system = chatSystemPrompt({ profile, track: { subjects: [] }, notes: profile.notes });
    assert.match(system, /כיתה: 8/);
    assert.match(system, /גמרא, מתמטיקה/);
    assert.match(system, /מסכת ברכות/);
    assert.match(system, /לא נותנים תשובה סופית/);
});

test('chat: refuses to answer before the student has set up a track', async () => {
    const tutor = createTutorService({ db: memoryDb(), llm: recordingLlm(), experimentId: 'x' });
    await assert.rejects(tutor.chatSend('c1', 'שלום'), /קודם בחרו כיתה/);
});

test('chat: refuses without AI configured, and says why', async () => {
    const tutor = createTutorService({ db: memoryDb(), experimentId: 'x' });
    await tutor.savePlan('c2', { grade: 5, subjects: ['מתמטיקה'] });
    await assert.rejects(tutor.chatSend('c2', 'שלום'), /ANTHROPIC_API_KEY/);
});

test('chat: empty and over-long messages are refused before any model call', async () => {
    const llm = recordingLlm();
    const tutor = createTutorService({ db: memoryDb(), llm, experimentId: 'x' });
    await tutor.savePlan('c3', { grade: 5, subjects: ['מתמטיקה'] });
    await assert.rejects(tutor.chatSend('c3', '   '), /כתבו הודעה/);
    await assert.rejects(tutor.chatSend('c3', 'א'.repeat(MAX_MESSAGE_CHARS + 1)), /ארוכה מדי/);
    assert.equal(llm.calls.length, 0);
});

test('chat: the reply is grounded in the sign-up notes, and history carries over', async () => {
    const llm = recordingLlm();
    const tutor = createTutorService({ db: memoryDb(), llm, experimentId: 'x' });
    await tutor.savePlan('c4', { grade: 7, subjects: ['מתמטיקה'], notes: 'שיעורי בית: שברים והשוואות' });
    const first = await tutor.chatSend('c4', 'איך משווים 2/3 ו-3/4?');
    assert.equal(first.reply, 'הנה רמז: מה קורה לשני המספרים כשמחברים?');
    assert.match(llm.calls[0].system, /שיעורי בית: שברים והשוואות/);

    await tutor.chatSend('c4', 'ואיך בודקים?');
    const second = llm.calls[1];
    assert.equal(second.messages.length, 3, 'previous question, reply, and the new question');
    assert.equal(second.messages[0].content, 'איך משווים 2/3 ו-3/4?');

    const history = await tutor.chatHistory('c4');
    assert.equal(history.length, 4);
    assert.deepEqual(history.map((m) => m.role), ['user', 'assistant', 'user', 'assistant']);
});

test('chat: the model only sees the last turns, not the whole history', async () => {
    const llm = recordingLlm();
    const tutor = createTutorService({ db: memoryDb(), llm, experimentId: 'x' });
    await tutor.savePlan('c5', { grade: 7, subjects: ['מתמטיקה'] });
    for (let i = 0; i < HISTORY_TURNS + 2; i += 1) await tutor.chatSend('c5', `שאלה ${i}`);
    const last = llm.calls.at(-1);
    assert.ok(last.messages.length <= HISTORY_TURNS + 1);
});
