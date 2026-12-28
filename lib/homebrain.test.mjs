import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.MASLUL_STORE = 'memory';
const { getDb } = await import('./pilot/db.js');
const { act, createDemo, createHome, joinHome, viewHome } = await import('./homebrain/home.js');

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

test('shopping and bag lists stay with their child', async () => {
    const db = await getDb();
    const { sessions } = await createDemo(db);
    const [mom, noam, yael] = Object.values(sessions);
    const own = await viewHome(db, noam);
    assert.deepEqual([own.shopping.length, own.gear.length], [2, 4]);
    assert.equal((await viewHome(db, mom)).shopping.length, 3);
    const itemId = own.shopping[0].id;
    await assert.rejects(act(db, yael, 'toggleShopping', { itemId }), { status: 403 });
    await assert.rejects(act(db, noam, 'addShopping', { memberId: own.me.id, title: 'ממתק' }), { status: 403 });
    await assert.rejects(act(db, yael, 'addGear', { memberId: own.me.id, title: 'x' }), { status: 403 });
    await assert.rejects(act(db, yael, 'removeGear', { itemId: own.gear[0].id }), { status: 403 });
    assert.equal((await act(db, noam, 'toggleGear', { itemId: own.gear[0].id })).gear[0].done, true);
    assert.equal((await act(db, noam, 'resetGear', { memberId: own.me.id })).gear[0].done, false);
});
