// HomeBrain's rules, over the shared key-value store (lib/pilot/db.js).
// One record per home, written with compare-and-set so two phones acting at
// once don't overwrite each other.
//
// A session is "<homeId>.<secret>". Only the secret's hash is stored.

import { createHash, randomBytes, randomUUID } from 'node:crypto';

export class HomeError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
}

export const ICONS = ['🐶', '🥛', '📒', '🔑', '🧹', '🎒', '🗑️', '🪴'];

const SAMPLE_TASKS = [
    ['🐶', 'להוציא את הכלב', 'אחרי הלימודים'],
    ['🥛', 'חלב ולחם', 'בדרך הביתה'],
    ['📒', 'מחברת חשבון', 'למחר בבוקר'],
    ['🔑', 'מפתחות', 'במגירה בכניסה']
];

const MAX_MEMBERS = 12;
const MAX_TASKS = 100;
const MAX_ITEMS = 100;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const hash = (text) => createHash('sha256').update(text).digest('hex');
const homeKey = (id) => `homebrain/home/${id}`;
const codeKey = (code) => `homebrain/code/${code}`;

const newCode = () => [...randomBytes(8)].map((byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('');

function text(value, label, max = 40) {
    const clean = typeof value === 'string' ? value.trim() : '';
    if (!clean) throw new HomeError(`חסר ${label}`);
    if (clean.length > max) throw new HomeError(`${label} ארוך מדי (עד ${max} תווים)`);
    return clean;
}

function newMember(name, role) {
    const secret = randomBytes(24).toString('base64url');
    return { member: { id: randomUUID(), name, role, secret: hash(secret) }, secret };
}

export async function createHome(db, { name, homeName }) {
    const id = randomUUID();
    const code = newCode();
    const { member, secret } = newMember(text(name, 'השם שלך'), 'admin');
    const home = { id, code, name: text(homeName, 'שם הבית'), members: [member], tasks: [], shopping: [], gear: [] };
    await db.set(homeKey(id), home);
    await db.set(codeKey(code), { homeId: id });
    return { session: `${id}.${secret}` };
}

// A ready-made family for trying the app without three phones. Returns one
// session per person; it is an ordinary home under the same rules.
export async function createDemo(db) {
    const { session } = await createHome(db, { name: 'אמא', homeName: 'בית לדוגמה' });
    const { code } = await viewHome(db, session);
    const sessions = { אמא: session };
    for (const [name, shopping, gear] of [
        ['נועם', ['חלב', 'לחם'], ['מחברת חשבון', 'קלמר', 'בקבוק מים', 'בגדי ספורט']],
        ['יעל', ['ביצים'], ['ספר קריאה', 'קלמר', 'ארוחת עשר']]
    ]) {
        sessions[name] = (await joinHome(db, { name, code })).session;
        const memberId = (await viewHome(db, sessions[name])).me.id;
        await act(db, session, 'approve', { memberId, role: 'child' });
        for (const title of shopping) await act(db, session, 'addShopping', { memberId, title });
        for (const title of gear) await act(db, session, 'addGear', { memberId, title });
    }
    return { sessions };
}

async function change(db, homeId, edit) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const { value, etag } = await db.getVersioned(homeKey(homeId));
        if (!value) throw new HomeError('הבית לא נמצא', 401);
        const result = edit(value);
        if (await db.setIfUnchanged(homeKey(homeId), value, etag)) return result;
    }
    throw new HomeError('מישהו אחר עדכן את הבית באותו רגע. נסו שוב.', 409);
}

export async function joinHome(db, { name, code }) {
    const clean = text(code, 'קוד הבית', 20).toUpperCase();
    const found = /^[A-Z0-9]{8}$/.test(clean) ? await db.get(codeKey(clean)) : null;
    if (!found) throw new HomeError('לא מצאנו בית עם הקוד הזה', 404);
    const { member, secret } = newMember(text(name, 'השם שלך'), 'pending');
    await change(db, found.homeId, (home) => {
        if (home.members.length >= MAX_MEMBERS) throw new HomeError('הבית מלא');
        home.members.push(member);
    });
    return { session: `${found.homeId}.${secret}` };
}

function whoIs(home, secret) {
    const me = home.members.find((member) => member.secret === hash(secret));
    if (!me) throw new HomeError('החיבור לבית לא תקף', 401);
    return me;
}

function parse(session) {
    const [homeId, secret] = typeof session === 'string' ? session.split('.') : [];
    if (!secret || !/^[0-9a-f-]{36}$/.test(homeId)) throw new HomeError('צריך להתחבר לבית', 401);
    return { homeId, secret };
}

// What one member may see: a pending member learns nothing about the family,
// a child sees their own tasks, an admin sees everything.
export async function viewHome(db, session) {
    const { homeId, secret } = parse(session);
    const home = await db.get(homeKey(homeId));
    if (!home) throw new HomeError('הבית לא נמצא', 401);
    const me = whoIs(home, secret);
    const view = {
        me: { id: me.id, name: me.name, role: me.role },
        homeName: home.name,
        members: [],
        tasks: [],
        shopping: [],
        gear: []
    };
    if (me.role === 'pending') return view;
    view.members = home.members.map(({ id, name, role }) => ({ id, name, role }));
    const visible = (list = []) => (me.role === 'admin' ? list : list.filter((item) => item.memberId === me.id));
    view.tasks = visible(home.tasks);
    view.shopping = visible(home.shopping);
    view.gear = visible(home.gear);
    if (me.role === 'admin') view.code = home.code;
    return view;
}

const ACTIONS = {
    // role: 'child' | 'admin'
    approve(home, me, { memberId, role }) {
        requireAdmin(me);
        const member = find(home.members, memberId, 'בן המשפחה');
        if (role !== 'child' && role !== 'admin') throw new HomeError('תפקיד לא מוכר');
        if (member.role === 'admin') throw new HomeError('אי אפשר לשנות מנהל');
        const firstApproval = member.role === 'pending';
        member.role = role;
        if (firstApproval && role === 'child') {
            for (const [icon, title, when] of SAMPLE_TASKS) {
                home.tasks.push({ id: randomUUID(), memberId: member.id, icon, title, when, done: false });
            }
        }
    },
    addTask(home, me, { memberId, icon, title, when }) {
        requireAdmin(me);
        const member = find(home.members, memberId, 'בן המשפחה');
        if (member.role === 'pending') throw new HomeError('קודם צריך לאשר את בן המשפחה');
        if (home.tasks.length >= MAX_TASKS) throw new HomeError('יש יותר מדי משימות. מחקו כמה.');
        home.tasks.push({
            id: randomUUID(),
            memberId: member.id,
            icon: ICONS.includes(icon) ? icon : ICONS[0],
            title: text(title, 'שם המשימה'),
            when: typeof when === 'string' ? when.trim().slice(0, 40) : '',
            done: false
        });
    },
    toggleTask(home, me, { taskId }) {
        const task = find(home.tasks, taskId, 'המשימה');
        if (me.role !== 'admin' && task.memberId !== me.id) throw new HomeError('זו לא המשימה שלך', 403);
        task.done = !task.done;
    },
    removeTask(home, me, { taskId }) {
        requireAdmin(me);
        find(home.tasks, taskId, 'המשימה');
        home.tasks = home.tasks.filter((task) => task.id !== taskId);
    },
    // Shopping: an admin sends an item to someone, who ticks it off.
    addShopping(home, me, { memberId, title }) {
        requireAdmin(me);
        addItem(home, 'shopping', memberId, title, 'שם המוצר');
    },
    toggleShopping(home, me, { itemId }) {
        const item = own(home, me, 'shopping', itemId);
        item.done = !item.done;
    },
    removeShopping(home, me, { itemId }) {
        requireAdmin(me);
        remove(home, me, 'shopping', itemId);
    },
    // School bag: a child keeps their own list, an admin anyone's.
    addGear(home, me, { memberId, title }) {
        if (me.role !== 'admin' && memberId !== me.id) throw new HomeError('זה לא התיק שלך', 403);
        addItem(home, 'gear', memberId, title, 'שם הציוד');
    },
    toggleGear(home, me, { itemId }) {
        const item = own(home, me, 'gear', itemId);
        item.done = !item.done;
    },
    removeGear(home, me, { itemId }) {
        remove(home, me, 'gear', itemId);
    },
    // A new day: everything in one bag goes back to unpacked.
    resetGear(home, me, { memberId }) {
        if (me.role !== 'admin' && memberId !== me.id) throw new HomeError('זה לא התיק שלך', 403);
        for (const item of home.gear ?? []) if (item.memberId === memberId) item.done = false;
    }
};

// Homes created before these lists existed don't have them yet.
function addItem(home, list, memberId, title, label) {
    const member = find(home.members, memberId, 'בן המשפחה');
    if (member.role === 'pending') throw new HomeError('קודם צריך לאשר את בן המשפחה');
    home[list] ??= [];
    if (home[list].length >= MAX_ITEMS) throw new HomeError('הרשימה מלאה. מחקו כמה פריטים.');
    home[list].push({ id: randomUUID(), memberId: member.id, title: text(title, label), done: false });
}

function own(home, me, list, itemId) {
    const item = find(home[list] ?? [], itemId, 'הפריט');
    if (me.role !== 'admin' && item.memberId !== me.id) throw new HomeError('הפריט לא שלך', 403);
    return item;
}

function remove(home, me, list, itemId) {
    own(home, me, list, itemId);
    home[list] = home[list].filter((item) => item.id !== itemId);
}

function requireAdmin(me) {
    if (me.role !== 'admin') throw new HomeError('רק מנהל הבית יכול לעשות את זה', 403);
}

function find(list, id, label) {
    const item = list.find((entry) => entry.id === id);
    if (!item) throw new HomeError(`${label} לא נמצא`, 404);
    return item;
}

export async function act(db, session, action, input) {
    const { homeId, secret } = parse(session);
    if (!Object.hasOwn(ACTIONS, action)) throw new HomeError('פעולה לא מוכרת');
    await change(db, homeId, (home) => {
        const me = whoIs(home, secret);
        if (me.role === 'pending') throw new HomeError('עדיין ממתינים לאישור', 403);
        ACTIONS[action](home, me, input);
    });
    return viewHome(db, session);
}
