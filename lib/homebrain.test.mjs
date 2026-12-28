import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.MASLUL_STORE = 'memory';
const { getDb } = await import('./pilot/db.js');
const { act, addVoice, audience, getVoice, today, createDemo, createHome, joinHome, viewHome } = await import('./homebrain/home.js');

async function family() {
    const db = await getDb();
    const parent = (await createHome(db, { name: 'מנדי', homeName: 'בית' })).session;
    const { code } = await viewHome(db, parent);
    const child = (await joinHome(db, { name: 'נועם', code: code.toLowerCase() })).session;
    const childId = (await viewHome(db, child)).me.id;
    return { db, parent, child, childId };
}

test('a pending member sees nothing and can do nothing', async () => {
    const { db, child, childId } = await family();
    const view = await viewHome(db, child);
    assert.equal(view.me.role, 'pending');
    assert.deepEqual([view.members, view.tasks, view.code], [[], [], undefined]);
    await assert.rejects(act(db, child, 'approve', { memberId: childId, role: 'admin' }), { status: 403 });
});

test('approval as child gives own tasks only, without admin rights', async () => {
    const { db, parent, child, childId } = await family();
    await act(db, parent, 'approve', { memberId: childId, role: 'child' });
    const view = await viewHome(db, child);
    assert.equal(view.tasks.length, 4);
    assert.equal(view.code, undefined);
    await assert.rejects(act(db, child, 'removeTask', { taskId: view.tasks[0].id }), { status: 403 });
    const after = await act(db, child, 'toggleTask', { taskId: view.tasks[0].id });
    assert.equal(after.tasks[0].done, true);
});

test('a child cannot touch another child, and homes are separate', async () => {
    const { db, parent, child, childId } = await family();
    await act(db, parent, 'approve', { memberId: childId, role: 'child' });
    const task = (await viewHome(db, child)).tasks[0];
    const other = await family();
    await assert.rejects(act(db, other.parent, 'toggleTask', { taskId: task.id }), { status: 404 });
    const { code } = await viewHome(db, parent);
    const sibling = (await joinHome(db, { name: 'דנה', code })).session;
    const siblingId = (await viewHome(db, sibling)).me.id;
    await act(db, parent, 'approve', { memberId: siblingId, role: 'child' });
    await assert.rejects(act(db, sibling, 'toggleTask', { taskId: task.id }), { status: 403 });
});

test('bad code and forged session are refused', async () => {
    const { db, parent } = await family();
    await assert.rejects(joinHome(db, { name: 'x', code: 'NOPE' }), { status: 404 });
    await assert.rejects(viewHome(db, `${parent.split('.')[0]}.forged`), { status: 401 });
});

test('the shopping list is shared, deletion is not', async () => {
    const db = await getDb();
    const { sessions } = await createDemo(db);
    const [mom, noam, yael] = Object.values(sessions);
    assert.equal((await viewHome(db, noam)).shopping.length, 3);
    const added = (await act(db, noam, 'addShopping', { title: 'גבינה' })).shopping.at(-1);
    assert.equal((await act(db, yael, 'toggleShopping', { itemId: added.id })).shopping.at(-1).done, true);
    await assert.rejects(act(db, yael, 'removeShopping', { itemId: added.id }), { status: 403 });
    assert.equal((await act(db, mom, 'removeShopping', { itemId: added.id })).shopping.length, 3);
});

test('points follow ticking a task and survive deleting it', async () => {
    const { db, parent, child, childId } = await family();
    await act(db, parent, 'approve', { memberId: childId, role: 'child' });
    const points = async () => (await viewHome(db, child)).members.find((m) => m.id === childId).points;
    const taskId = (await viewHome(db, child)).tasks[0].id;
    await act(db, child, 'toggleTask', { taskId });
    await act(db, child, 'toggleTask', { taskId });
    assert.equal(await points(), 0);
    await act(db, child, 'toggleTask', { taskId });
    await act(db, parent, 'removeTask', { taskId });
    assert.equal(await points(), 10);
});

test('only real push services are accepted, and the sender is not notified', async () => {
    const { db, parent, child, childId } = await family();
    await act(db, parent, 'approve', { memberId: childId, role: 'child' });
    const keys = { p256dh: 'a', auth: 'b' };
    for (const endpoint of ['https://evil.example/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x']) {
        await assert.rejects(act(db, child, 'subscribe', { subscription: { endpoint, keys } }), { status: 400 });
    }
    await act(db, child, 'subscribe', { subscription: { endpoint: 'https://fcm.googleapis.com/x', keys } });
    assert.equal((await audience(db, parent)).devices.length, 1);
    assert.equal((await audience(db, child)).devices.length, 0);
});

test('only an admin answers a request', async () => {
    const { db, parent, child, childId } = await family();
    await act(db, parent, 'approve', { memberId: childId, role: 'child' });
    const requestId = (await act(db, child, 'addRequest', { title: 'ללכת לחבר' })).requests[0].id;
    await assert.rejects(act(db, child, 'answerRequest', { requestId, approved: true }), { status: 403 });
    await act(db, parent, 'answerRequest', { requestId, approved: true });
    assert.equal((await viewHome(db, child)).requests[0].status, 'approved');
});

test('avatar, weekly summary and birthday bonus', async () => {
    const { db, parent, child, childId } = await family();
    await act(db, parent, 'approve', { memberId: childId, role: 'child' });
    await act(db, child, 'chooseAvatar', { avatar: '🦁' });
    await assert.rejects(act(db, child, 'chooseAvatar', { avatar: '<b>' }), { status: 400 });
    const taskId = (await viewHome(db, child)).tasks[0].id;
    await act(db, child, 'toggleTask', { taskId });
    assert.deepEqual((await viewHome(db, parent)).week, [{ memberId: childId, tasks: 1, points: 10 }]);
    assert.equal((await viewHome(db, child)).week, undefined);
    await assert.rejects(act(db, child, 'setBirthday', { memberId: childId, date: today() }), { status: 403 });
    await act(db, parent, 'setBirthday', { memberId: childId, date: today() });
    await act(db, parent, 'setBirthday', { memberId: childId, date: today() });
    const me = (await viewHome(db, child)).members.find((m) => m.id === childId);
    assert.deepEqual([me.points, me.birthdayToday, me.avatar, me.birthday], [60, true, '🦁', undefined]);
});

test('voice messages reach only their child', async () => {
    const { db, parent, child, childId } = await family();
    await act(db, parent, 'approve', { memberId: childId, role: 'child' });
    const audio = 'data:audio/webm;codecs=opus;base64,AAAA';
    await assert.rejects(addVoice(db, child, { memberId: childId, audio }), { status: 403 });
    await assert.rejects(addVoice(db, parent, { memberId: childId, audio: 'data:text/html;base64,AAAA' }), { status: 400 });
    const id = (await addVoice(db, parent, { memberId: childId, audio })).voices[0].id;
    assert.equal((await getVoice(db, child, id)).audio, audio);
    const other = await family();
    await assert.rejects(getVoice(db, other.parent, id), { status: 404 });
});
