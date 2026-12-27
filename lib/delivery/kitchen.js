// Making the food: each dish is a list of steps, and each customer wants it their way.
const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const o = (id, icon, label) => ({ id, icon, label });

const SAUCE = [o('tomato', '🍅', 'רוטב עגבניות'), o('white', '🥛', 'רוטב שמנת'), o('pesto', '🌿', 'פסטו')];
const CHEESE = [o('regular', '🧀', 'גבינה רגילה'), o('extra', '🧀🧀', 'גבינה כפולה'), o('none', '🚫', 'בלי גבינה')];

export const DISHES = {
    pizza: {
        name: 'פיצה', icon: '🍕',
        steps: [
            { id: 'base', type: 'tap', count: 4, title: 'לשים ולמתוח את הבצק', verb: '👐 ללוש' },
            { id: 'sauce', type: 'one', title: 'מורחים רוטב', options: SAUCE },
            { id: 'cheese', type: 'one', title: 'מפזרים גבינה', options: CHEESE },
            { id: 'toppings', type: 'many', title: 'שמים תוספות', options: [
                o('tomato', '🍅', 'עגבניות'), o('olive', '🫒', 'זיתים'), o('mushroom', '🍄', 'פטריות'), o('onion', '🧅', 'בצל'),
                o('pepper', '🫑', 'פלפל'), o('corn', '🌽', 'תירס'), o('basil', '🌿', 'בזיליקום'), o('tuna', '🐟', 'טונה')] },
            { id: 'bake', type: 'oven', title: 'אופים בתנור' },
            { id: 'finish', type: 'one', title: 'חותכים ואורזים', options: [o('6', '🔪', '6 משולשים'), o('8', '🔪', '8 משולשים'), o('4', '🔪', '4 ריבועים')] }
        ]
    },
    burger: {
        name: 'המבורגר', icon: '🍔',
        steps: [
            { id: 'base', type: 'one', title: 'בוחרים לחמנייה', options: [o('sesame', '🍞', 'עם שומשום'), o('whole', '🌾', 'מקמח מלא'), o('brioche', '🥐', 'בריוש')] },
            { id: 'bake', type: 'oven', title: 'צולים את הקציצה' },
            { id: 'sauce', type: 'one', title: 'מוסיפים רוטב', options: [o('ketchup', '🍅', 'קטשופ'), o('mayo', '🥚', 'מיונז'), o('bbq', '🔥', 'ברביקיו')] },
            { id: 'toppings', type: 'many', title: 'בונים את ההמבורגר', options: [
                o('lettuce', '🥬', 'חסה'), o('tomato', '🍅', 'עגבנייה'), o('onion', '🧅', 'בצל'), o('pickle', '🥒', 'מלפפון חמוץ'),
                o('cheese', '🧀', 'צ׳דר'), o('egg', '🍳', 'ביצה')] },
            { id: 'finish', type: 'one', title: 'אורזים', options: [o('box', '📦', 'בקופסה'), o('wrap', '🌯', 'בנייר'), o('fries', '🍟', 'עם צ׳יפס')] }
        ]
    },
    sushi: {
        name: 'סושי', icon: '🍣',
        steps: [
            { id: 'base', type: 'tap', count: 4, title: 'פורסים אורז על האצה', verb: '🍚 לפרוס' },
            { id: 'toppings', type: 'many', title: 'ממלאים את הרול', options: [
                o('salmon', '🐟', 'סלמון'), o('tuna', '🍣', 'טונה'), o('cucumber', '🥒', 'מלפפון'), o('avocado', '🥑', 'אבוקדו'),
                o('carrot', '🥕', 'גזר'), o('shrimp', '🍤', 'טמפורה')] },
            { id: 'finish', type: 'one', title: 'מגלגלים וחותכים', options: [o('6', '🔪', '6 יחידות'), o('8', '🔪', '8 יחידות')] },
            { id: 'sauce', type: 'one', title: 'רוטב ליד', options: [o('soy', '🥢', 'סויה'), o('spicy', '🌶️', 'ספייסי'), o('teriyaki', '🍯', 'טריאקי')] }
        ]
    },
    icecream: {
        name: 'גלידה', icon: '🍦',
        steps: [
            { id: 'base', type: 'one', title: 'גביע או כוס', options: [o('cone', '🍦', 'גביע'), o('cup', '🥤', 'כוס')] },
            { id: 'toppings', type: 'many', title: 'כדורי גלידה', options: [
                o('vanilla', '🤍', 'וניל'), o('choco', '🤎', 'שוקולד'), o('strawberry', '🩷', 'תות'), o('pistachio', '💚', 'פיסטוק'),
                o('mango', '🧡', 'מנגו')] },
            { id: 'sauce', type: 'one', title: 'רוטב מעל', options: [o('choco', '🍫', 'שוקולד'), o('caramel', '🍮', 'קרמל'), o('none', '🚫', 'בלי')] },
            { id: 'finish', type: 'one', title: 'קישוט', options: [o('sprinkles', '🎊', 'סוכריות'), o('cherry', '🍒', 'דובדבן'), o('wafer', '🧇', 'ופל')] }
        ]
    }
};

const NAMES = ['דנה', 'יוסי', 'נועה', 'אבי', 'שירה', 'משה', 'ליאור', 'תמר', 'עומר', 'מיכל'];
export const BAKE_SECONDS = 7;
export const PERFECT = [0.62, 0.84]; // the green part of the oven bar
const BURNT = 1.05;

export function newKitchen(rand, dish, purpose) {
    const ticket = {};
    for (const step of DISHES[dish].steps) {
        if (step.type === 'one') ticket[step.id] = pick(rand, step.options).id;
        if (step.type === 'many') {
            const left = step.options.map((x) => x.id);
            ticket[step.id] = Array.from({ length: 2 + Math.floor(rand() * 2) }, () => left.splice(Math.floor(rand() * left.length), 1)[0]);
        }
    }
    return { dish, purpose, customer: pick(rand, NAMES), ticket, step: 0, made: {}, taps: 0, heat: 0, baking: false, result: null };
}

export const currentStep = (k) => DISHES[k.dish].steps[k.step];

export function kitchenTap(k) {
    const step = currentStep(k);
    if (step?.type === 'tap') k.taps = Math.min(step.count, k.taps + 1);
}

export function kitchenChoose(k, id) {
    const step = currentStep(k);
    if (step?.type === 'one') k.made[step.id] = id;
    if (step?.type === 'many') {
        const list = k.made[step.id] || [];
        k.made[step.id] = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    }
}

// The oven button: in it goes, or out it comes. A burnt one is thrown away.
export function kitchenOven(k) {
    if (currentStep(k)?.type !== 'oven') return;
    if (k.heat >= BURNT) Object.assign(k, { heat: 0, baking: false });
    else k.baking = !k.baking;
}

export function kitchenHeat(k, dt) {
    if (!k.baking) return;
    k.heat = Math.min(BURNT, k.heat + dt / BAKE_SECONDS);
    if (k.heat >= BURNT) k.baking = false;
}

export function stepDone(k) {
    const step = currentStep(k);
    if (!step) return false;
    if (step.type === 'tap') return k.taps >= step.count;
    if (step.type === 'one') return k.made[step.id] !== undefined;
    if (step.type === 'many') return (k.made[step.id] || []).length > 0;
    return !k.baking && k.heat > 0.2 && k.heat < BURNT;
}

// How close the dish is to what was ordered: the mistakes and one to three stars.
export function judge(k) {
    const mistakes = [];
    for (const step of DISHES[k.dish].steps) {
        const want = k.ticket[step.id];
        const got = k.made[step.id];
        if (step.type === 'one' && got !== want) mistakes.push(step.title);
        if (step.type === 'many' && ((got || []).length !== want.length || want.some((x) => !got?.includes(x)))) mistakes.push(step.title);
        if (step.type === 'oven' && (k.heat < PERFECT[0] || k.heat > PERFECT[1])) mistakes.push(k.heat < PERFECT[0] ? 'לא אפוי מספיק' : 'אפוי יותר מדי');
    }
    return { mistakes, stars: Math.max(1, 3 - mistakes.length) };
}

// Moves to the next step; after the last one the dish gets judged.
export function kitchenNext(k) {
    if (k.result || !stepDone(k)) return;
    k.step += 1;
    if (k.step >= DISHES[k.dish].steps.length) k.result = judge(k);
}
