// The kinds of deliveries and side missions, and the gearbox.
import { DISHES } from './kitchen.js';
import { PLACES } from './places.js';
import { farSpot } from './spots.js';
import { CELL, HUB, PARKS, SHOP, STOPS } from './world.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const GEARS = { bike: 6, car: 5 };
const TOPS = { bike: [0.22, 0.4, 0.55, 0.7, 0.85, 1], car: [0.25, 0.45, 0.63, 0.82, 1] };
const PULL = { bike: [1.7, 1.4, 1.15, 0.95, 0.8, 0.7], car: [1.6, 1.3, 1.05, 0.85, 0.7] };

export function gearLimit(vehicle, type, gear) {
    const tops = TOPS[type];
    const g = Math.min(gear, tops.length);
    return { top: vehicle.top * tops[g - 1], accel: vehicle.accel * PULL[type][g - 1], floor: g > 2 ? vehicle.top * tops[g - 3] : 0 };
}
// The gear an automatic box would be in.
export function gearFor(vehicle, type, speed) {
    const i = TOPS[type].findIndex((t) => Math.abs(speed) <= vehicle.top * t * 0.96);
    return i < 0 ? GEARS[type] : i + 1;
}

// pay and time are multipliers; `from` and `to` say which kind of building, if any.
export const JOBS = {
    parcel: { name: 'חבילה', icon: '📦', pay: 1, time: 1, items: ['חבילה', 'פרחים', 'מתנה', 'עוגה'] },
    food: { name: 'אוכל', icon: '🍕', pay: 1.5, time: 1.2, from: 'restaurant', to: ['office', 'home', 'police'], items: ['פיצה'] },
    docs: { name: 'מסמכים למשרד', icon: '📄', pay: 1.6, time: 1.2, from: 'office', to: ['office'], items: ['חוזה', 'תיק מסמכים', 'מחשב נייד'] },
    shopping: { name: 'קניות', icon: '🛍️', pay: 1.7, time: 1.3, from: 'shop', to: ['home', 'office'], items: ['סל קניות', 'צעצוע', 'ספרים', 'זר פרחים'] },
    express: { name: 'משלוח בזק', icon: '⚡', pay: 2.2, time: 0.65, items: ['תרופות', 'מפתחות', 'כרטיסי טיסה'] },
    cargo: { name: 'ארגז כבד (מכונית)', icon: '🚚', pay: 2.8, time: 1.3, car: true, items: ['מקרר', 'ספה', 'טלוויזיה ענקית'] }
};

// What kind of courier you signed up as.
export const ROLES = {
    all: { name: 'הכול', icon: '📦', types: ['parcel', 'food', 'food', 'shopping', 'docs', 'express'] },
    pizza: { name: 'שליח פיצה', icon: '🍕', types: ['food'] },
    parcel: { name: 'שליח חבילות', icon: '📮', types: ['parcel', 'shopping', 'docs', 'express'] }
};

export function newOrder(rand, from, type = pick(rand, ROLES.all.types), dish = null) {
    const job = JOBS[type];
    const inside = (kinds, not) => {
        const place = pick(rand, PLACES.filter((p) => kinds.includes(p.kind) && p !== not && (!dish || !p.dish || p.dish === dish)));
        return { ...place.door, place };
    };
    const pickup = job.from ? inside([job.from]) : farSpot(rand, from, CELL * 1.5);
    const drop = job.to ? inside(job.to, pickup.place) : farSpot(rand, pickup, CELL * 3);
    const cooks = pickup.place?.dish;
    return { type, item: cooks ? DISHES[cooks].name : pick(rand, job.items), pickup, drop, carrying: false, time: 0, condition: 1, tip: 0 };
}

// What goes into the box before it leaves a building.
export const GOODS = {
    food: ['🍕 פיצה', '🍟 צ׳יפס', '🥤 שתייה', '🥗 סלט', '🍣 סושי', '🍦 קינוח', '🧻 מפיות', '🥫 רוטב'],
    shopping: ['🥛 חלב', '🍞 לחם', '🧸 בובה', '📚 ספר', '💐 פרחים', '💊 תרופה', '🔋 סוללות', '🎧 אוזניות'],
    docs: ['📄 חוזה', '📁 תיקייה', '💻 מחשב', '🖊️ עט', '🔖 חותמת', '✉️ מעטפה', '🗂️ קלסר', '💾 גיבוי']
};
export function newPack(rand, type) {
    const left = [...(GOODS[type] || GOODS.shopping)];
    const take = () => left.splice(Math.floor(rand() * left.length), 1)[0];
    const need = [take(), take(), take()];
    const options = [...need, take(), take(), take()];
    for (let i = options.length - 1; i > 0; i--) {
        const k = Math.floor(rand() * (i + 1));
        [options[i], options[k]] = [options[k], options[i]];
    }
    return { need, options, packed: [] };
}

const spots = (rand, from, n, min) => Array.from({ length: n }, () => (from = farSpot(rand, from, min)));
const parkPoint = (rand, [i, j]) => ({ x: (i + 0.25 + rand() * 0.5) * CELL, z: (j + 0.25 + rand() * 0.5) * CELL });

// Side missions: who may do them, where they lead and what they pay.
export const SIDE = {
    taxi: {
        modes: ['car'], need: 'צריך מכונית למשימה הזו',
        plan: (rand, giver) => {
            const drop = farSpot(rand, giver, CELL * 4);
            return { points: [giver, drop], step: 1, limit: 20 + gap(giver, drop) / 8, reward: 90 + Math.round(gap(giver, drop) / 3) };
        },
        text: () => 'הסיעו את הנוסע ליעד (במכונית)'
    },
    race: {
        modes: ['bike', 'car'], need: 'צריך רכב למרוץ',
        plan: (rand, giver) => ({ points: spots(rand, giver, 6, CELL * 2), limit: 110, reward: 220 }),
        text: (m) => `מרוץ: נקודה ${m.step + 1} מתוך ${m.points.length}`
    },
    dog: {
        modes: ['foot'], need: 'רדו מהרכב וגשו אליי ברגל',
        plan: (rand, giver) => ({ points: [parkPoint(rand, pick(rand, PARKS.slice(2))), giver], limit: 150, reward: 130 }),
        text: (m) => (m.step === 0 ? 'מצאו את הכלב בפארק (ברגל)' : 'החזירו את הכלב (ברגל)')
    },
    clean: {
        modes: ['foot'], need: 'את הפארק מנקים ברגל',
        plan: (rand) => ({ points: Array.from({ length: 6 }, () => parkPoint(rand, PARKS[PARKS.length - 2])), limit: 150, reward: 140 }),
        text: (m) => `אספו שקית זבל ${m.step + 1} מתוך ${m.points.length} (ברגל)`
    },
    photo: {
        modes: ['bike', 'car', 'foot'], need: '',
        plan: (rand) => ({ points: [SHOP, pick(rand, STOPS), HUB], limit: 140, reward: 150 }),
        text: (m) => `צלמו: ${['חנות הרכבים', 'תחנת אוטובוס', 'חנות המשלוחים'][m.step]}`
    },
    fire: {
        modes: ['car'], need: 'כיבוי אש רק עם מכונית',
        plan: (rand, giver) => ({ points: spots(rand, giver, 3, CELL * 2.5), limit: 75, reward: 250 }),
        text: (m) => `🔥 כבו את השריפה ${m.step + 1} מתוך ${m.points.length}`
    },
    getaway: {
        modes: ['bike', 'car'], need: 'צריך רכב כדי לברוח',
        plan: (rand, giver) => ({ points: [giver], limit: 120, reward: 300 }),
        text: () => 'ברחו מהמשטרה: התרחקו ואל תעצרו!'
    },
    stunt: {
        modes: ['bike'], need: 'ווילי עושים על אופנוע',
        plan: (rand, giver) => ({ points: [giver], limit: 90, reward: 160, progress: 0, goal: 6 }),
        text: (m) => `עשו ווילי: ${Math.min(m.goal, m.progress).toFixed(1)} מתוך ${m.goal} שניות`
    },
    shift: {
        modes: ['car'], need: 'משמרת מונית עושים במכונית',
        plan: (rand, giver) => ({ points: spots(rand, giver, 6, CELL * 2), limit: 160, reward: 340 }),
        text: (m) => `${m.step % 2 ? 'הורידו' : 'אספו'} נוסע ${Math.floor(m.step / 2) + 1} מתוך 3`
    },
    gifts: {
        modes: ['foot', 'bike'], need: 'את המתנות אוספים ברגל או באופנוע',
        plan: (rand, giver) => ({ points: spots(rand, giver, 5, CELL), limit: 130, reward: 200 }),
        text: (m) => `מתנה ${m.step + 1} מתוך ${m.points.length}`
    },
    rush: {
        modes: ['bike', 'car'], need: 'צריך רכב למשלוחי הפיצה',
        plan: (rand, giver) => ({ points: spots(rand, giver, 5, CELL * 1.5), limit: 90, reward: 260 }),
        text: (m) => `פיצה ${m.step + 1} מתוך ${m.points.length}, לפני שתתקרר!`
    },
    paper: {
        modes: ['bike'], need: 'עיתונים מחלקים על אופנוע',
        plan: (rand, giver) => ({ points: spots(rand, giver, 8, CELL), limit: 110, reward: 180 }),
        text: (m) => `עיתון ${m.step + 1} מתוך ${m.points.length}`
    }
};
