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
const TASK_POINTS = 10;
const BIRTHDAY_POINTS = 50;
export const AVATARS = ['🦁', '🦊', '🐼', '🦄', '🐯', '🐸', '🐙', '🦖'];
const MAX_VOICES = 10;
// About 30 seconds of compressed speech.
const VOICE_PATTERN = /^data:audio\/(webm|mp4|ogg)(;codecs=[\w.]+)?;base64,[A-Za-z0-9+/=]+$/;
const MAX_VOICE_LENGTH = 700_000;
const DAY = 86_400_000;

const voiceKey = (homeId, id) => `homebrain/voice/${homeId}/${id}`;

// "YYYY-MM-DD" where the family lives.
export const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(now);

function isBirthday(member, date = today()) {
    if (!member.birthday) return false;
    const [year] = date.split('-').map(Number);
    const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
    const day = member.birthday === '02-29' && !leap ? '02-28' : member.birthday;
    return date.slice(5) === day;
}

// The bonus is given once a year, the first time anyone opens the app that day.
const owedBonus = (member) => member.role === 'child' && isBirthday(member) && member.bonusYear !== today().slice(0, 4);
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
    for (const [name, gear] of [
        ['נועם', ['מחברת חשבון', 'קלמר', 'בקבוק מים', 'בגדי ספורט']],
        ['יעל', ['ספר קריאה', 'קלמר', 'ארוחת עשר']]
    ]) {
        sessions[name] = (await joinHome(db, { name, code })).session;
        const memberId = (await viewHome(db, sessions[name])).me.id;
        await act(db, session, 'approve', { memberId, role: 'child' });
        for (const title of gear) await act(db, session, 'addGear', { memberId, title });
        await act(db, sessions[name], 'chooseAvatar', { avatar: name === 'נועם' ? '🦁' : '🦊' });
    }
    for (const title of ['חלב', 'לחם', 'ביצים']) await act(db, session, 'addShopping', { title });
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
    let home = await db.get(homeKey(homeId));
    if (!home) throw new HomeError('הבית לא נמצא', 401);
    if (whoIs(home, secret).role !== 'pending' && home.members.some(owedBonus)) {
        home = await change(db, homeId, (fresh) => {
            for (const member of fresh.members.filter(owedBonus)) {
                member.points = (member.points ?? 0) + BIRTHDAY_POINTS;
                member.bonusYear = today().slice(0, 4);
            }
            return fresh;
        });
    }
    const me = whoIs(home, secret);
    const view = {
        me: { id: me.id, name: me.name, role: me.role },
        homeName: home.name,
        members: [],
        tasks: [],
        shopping: [],
        gear: [],
        requests: [],
        voices: []
    };
    if (me.role === 'pending') return view;
    const admin = me.role === 'admin';
    view.members = home.members.map((member) => {
        const { id, name, role, points = 0, avatar = null, birthday = null } = member;
        return { id, name, role, points, avatar, birthdayToday: isBirthday(member), ...(admin && { birthday }) };
    });
    view.voices = (home.voices ?? []).filter((voice) => admin || voice.memberId === me.id);
    if (admin) {
        const since = Date.now() - 7 * DAY;
        const recent = (home.log ?? []).filter((entry) => entry.at >= since);
        view.week = home.members
            .filter((member) => member.role === 'child')
            .map(({ id }) => {
                const tasks = recent.filter((entry) => entry.memberId === id).length;
                return { memberId: id, tasks, points: tasks * TASK_POINTS };
            });
    }
    const visible = (list = []) => (me.role === 'admin' ? list : list.filter((item) => item.memberId === me.id));
    view.tasks = visible(home.tasks);
    // One list for the whole family.
    view.shopping = home.shopping ?? [];
    view.gear = visible(home.gear);
    view.requests = visible(home.requests);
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
        // Kept on the member, so deleting an old task doesn't take points back.
        const owner = find(home.members, task.memberId, 'בן המשפחה');
        owner.points = (owner.points ?? 0) + (task.done ? TASK_POINTS : -TASK_POINTS);
        // What was done when, for the weekly summary. A month is plenty.
        const log = (home.log ?? []).filter((entry) => entry.taskId !== task.id && entry.at >= Date.now() - 31 * DAY);
        if (task.done) log.push({ taskId: task.id, memberId: task.memberId, at: Date.now() });
        home.log = log.slice(-500);
    },
    removeTask(home, me, { taskId }) {
        requireAdmin(me);
        find(home.tasks, taskId, 'המשימה');
        home.tasks = home.tasks.filter((task) => task.id !== taskId);
    },
    // Shopping: one shared list. Anyone adds or ticks off; an admin or whoever
    // added an item may delete it.
    addShopping(home, me, { title }) {
        home.shopping ??= [];
        if (home.shopping.length >= MAX_ITEMS) throw new HomeError('הרשימה מלאה. מחקו כמה פריטים.');
        home.shopping.push({ id: randomUUID(), by: me.id, title: text(title, 'שם המוצר'), done: false });
    },
    toggleShopping(home, me, { itemId }) {
        const item = find(home.shopping ?? [], itemId, 'הפריט');
        item.done = !item.done;
    },
    removeShopping(home, me, { itemId }) {
        const item = find(home.shopping ?? [], itemId, 'הפריט');
        if (item.by !== me.id) requireAdmin(me);
        home.shopping = home.shopping.filter((entry) => entry.id !== itemId);
    },
    // A child asks, an admin answers. The newest 30 are kept.
    addRequest(home, me, { title }) {
        const request = { id: randomUUID(), memberId: me.id, title: text(title, 'הבקשה', 60), status: 'open' };
        home.requests = [...(home.requests ?? []), request].slice(-30);
    },
    answerRequest(home, me, { requestId, approved }) {
        requireAdmin(me);
        const request = find(home.requests ?? [], requestId, 'הבקשה');
        request.status = approved === true ? 'approved' : 'declined';
    },
    chooseAvatar(home, me, { avatar }) {
        if (!AVATARS.includes(avatar)) throw new HomeError('דמות לא מוכרת');
        home.members.find((member) => member.id === me.id).avatar = avatar;
    },
    // date is "YYYY-MM-DD" from the date picker; only month and day are kept.
    setBirthday(home, me, { memberId, date }) {
        requireAdmin(me);
        const member = find(home.members, memberId, 'בן המשפחה');
        const match = /^\d{4}-((0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]))$/.exec(date ?? '');
        if (!match) throw new HomeError('תאריך לא תקין');
        member.birthday = match[1];
    },
    // Where to notify this member. Only real push services, so the server can't
    // be told to call an arbitrary address.
    subscribe(home, me, { subscription }) {
        const { endpoint, keys } = subscription ?? {};
        if (!isPushEndpoint(endpoint) || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') {
            throw new HomeError('לא ניתן להפעיל התראות במכשיר הזה');
        }
        // A device belongs to whoever turned it on last; three per member.
        for (const member of home.members) member.push = (member.push ?? []).filter((entry) => entry.endpoint !== endpoint);
        const mine = home.members.find((member) => member.id === me.id);
        mine.push = [...mine.push, { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }].slice(-3);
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

// The recording is stored beside the home, so reading the home stays small.
export async function addVoice(db, session, { memberId, audio }) {
    const { homeId, secret } = parse(session);
    if (typeof audio !== 'string' || audio.length > MAX_VOICE_LENGTH || !VOICE_PATTERN.test(audio)) {
        throw new HomeError('ההקלטה לא תקינה או ארוכה מדי');
    }
    const check = (home) => {
        const me = whoIs(home, secret);
        requireAdmin(me);
        if (find(home.members, memberId, 'בן המשפחה').role !== 'child') throw new HomeError('אפשר להקליט רק לילד');
        return me;
    };
    const current = await db.get(homeKey(homeId));
    if (!current) throw new HomeError('הבית לא נמצא', 401);
    check(current);
    const id = randomUUID();
    await db.set(voiceKey(homeId, id), { audio });
    const dropped = await change(db, homeId, (home) => {
        const me = check(home);
        const voices = [...(home.voices ?? []), { id, memberId, from: me.name, at: Date.now() }];
        home.voices = voices.slice(-MAX_VOICES);
        return voices.slice(0, -MAX_VOICES);
    });
    for (const voice of dropped) await db.delete(voiceKey(homeId, voice.id));
    return viewHome(db, session);
}

export async function getVoice(db, session, id) {
    const view = await viewHome(db, session);
    if (!view.voices?.some((voice) => voice.id === id)) throw new HomeError('ההודעה לא נמצאה', 404);
    return db.get(voiceKey(parse(session).homeId, id));
}

const PUSH_HOSTS = ['fcm.googleapis.com', 'push.apple.com', 'push.services.mozilla.com', 'notify.windows.com'];

function isPushEndpoint(value) {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
    } catch {
        return false;
    }
}

// Everyone else's devices, for telling them something happened.
export async function audience(db, session, to = () => true) {
    const { homeId, secret } = parse(session);
    const home = await db.get(homeKey(homeId));
    const me = whoIs(home, secret);
    return {
        from: me.name,
        devices: home.members.filter((m) => m.id !== me.id && m.role !== 'pending' && to(m, home)).flatMap((m) => m.push ?? [])
    };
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
