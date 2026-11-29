// Curriculum bank for the tutor. Content is data: a concept is a unit of
// learning, each wrong answer is tied to the misconception behind it, and each
// misconception carries explanations written for that specific mistake.
//
// Grade bands are inclusive (grades: [from, to]). Every concept has a practice
// pool (used during tutoring) and a test pool (held out, used only to measure
// learning, so the test never rewards memorized practice questions).

import { ELEMENTARY_CONCEPTS } from './content-elementary.js';
import { GRADE1_CONCEPTS } from './content-grade1.js';
import { HIGH_CONCEPTS } from './content-high.js';
import { ADVANCED_CONCEPTS } from './content-advanced.js';
import { MIDDLE_CONCEPTS } from './content-middle.js';
import { LANGUAGE_CONCEPTS } from './content-languages.js';
import { SCIENCE_EARLY_CONCEPTS } from './content-science-early.js';
import { MORE_CONCEPTS } from './content-more.js';

export const SUBJECTS = ['math', 'science', 'hebrew', 'english'];

const BASE_CONCEPTS = [
    {
        id: 'math.place-value',
        lesson: 'בשתי הספרות של מספר דו-ספרתי, הספרה הימנית היא האחדות והשמאלית היא העשרות. 47 הוא 4 עשרות ו-7 אחדות.',
        subject: 'math',
        grades: [1, 2],
        title: 'ערך מקום: עשרות ואחדות',
        misconceptions: {
            'reads-digits-as-units': {
                name: 'קורא את המספר כולו כאחדות',
                explanations: [
                    'בשתי הספרות של 47 יש ערכים שונים: הספרה 7 היא אחדות, והספרה 4 היא עשרות. כלומר 47 הוא 4 עשרות ו-7 אחדות.',
                    'תארו 47 קוביות שמחברים לעשרות: מקבלים 4 "מגדלים" של 10, ועוד 7 קוביות בודדות. מספר העשרות הוא 4.'
                ]
            },
            'counts-tens-as-units': {
                name: 'מבלבל בין מספר העשרות למספר האחדות',
                explanations: [
                    'הספרה הכי ימנית היא תמיד האחדות. ב-85 האחדות הן 5, ואילו 8 הן העשרות.',
                    'ספרו את המגדלים (עשרות) ואת הקוביות הבודדות (אחדות) בנפרד. ב-85 יש 8 מגדלים ו-5 קוביות בודדות.'
                ]
            }
        },
        practice: [
            {
                id: 'pv-p1', prompt: 'ב-47, כמה עשרות יש?', hint: 'איזו ספרה נמצאת במקום העשרות?',
                choices: [{ text: '4', correct: true }, { text: '7', misconception: 'counts-tens-as-units' }, { text: '47', misconception: 'reads-digits-as-units' }]
            },
            {
                id: 'pv-p2', prompt: 'ב-63, כמה עשרות יש?', hint: 'הספרה השמאלית היא מספר העשרות.',
                choices: [{ text: '6', correct: true }, { text: '3', misconception: 'counts-tens-as-units' }, { text: '63', misconception: 'reads-digits-as-units' }]
            },
            {
                id: 'pv-p3', prompt: 'ב-85, כמה אחדות יש?', hint: 'הספרה הכי ימנית היא האחדות.',
                choices: [{ text: '5', correct: true }, { text: '8', misconception: 'counts-tens-as-units' }, { text: '85', misconception: 'reads-digits-as-units' }]
            },
            {
                id: 'pv-p4', prompt: 'ב-29, כמה עשרות יש?', hint: 'ספרו כמה "מגדלים" של 10 יש.',
                choices: [{ text: '2', correct: true }, { text: '9', misconception: 'counts-tens-as-units' }, { text: '29', misconception: 'reads-digits-as-units' }]
            }
        ],
        test: [
            { id: 'pv-t1', prompt: 'ב-36, כמה עשרות יש?', choices: [{ text: '3', correct: true }, { text: '6', misconception: 'counts-tens-as-units' }, { text: '36', misconception: 'reads-digits-as-units' }] },
            { id: 'pv-t2', prompt: 'ב-52, כמה אחדות יש?', choices: [{ text: '2', correct: true }, { text: '5', misconception: 'counts-tens-as-units' }, { text: '52', misconception: 'reads-digits-as-units' }] },
            { id: 'pv-t3', prompt: 'ב-74, כמה עשרות יש?', choices: [{ text: '7', correct: true }, { text: '4', misconception: 'counts-tens-as-units' }, { text: '74', misconception: 'reads-digits-as-units' }] }
        ]
    },
    {
        id: 'math.fractions-add',
        lesson: 'כדי לחבר שברים צריך מכנה משותף. ב-1/2 + 1/3 המכנה המשותף הוא 6: 3/6 + 2/6 = 5/6.',
        subject: 'math',
        grades: [5, 6],
        title: 'חיבור שברים בעלי מכנים שונים',
        misconceptions: {
            'add-straight-across': {
                name: 'מחבר מונים עם מונים ומכנים עם מכנים',
                explanations: [
                    'שברים מחברים רק כשהם מתארים חלקים מאותו גודל. לכן קודם משווים מכנים, ורק אז מחברים מונים.',
                    'חצי פיצה ועוד שליש פיצה: אם חותכים את הפיצה לשישיות, חצי הוא 3 שישיות ושליש הוא 2 שישיות. ביחד 5 שישיות, כלומר 5/6.'
                ]
            },
            'multiply-denominators': {
                name: 'מכפיל מכנים במקום לשמור על מכנה משותף',
                explanations: [
                    'בחיבור שברים המכנה נשאר אותו מכנה משותף. הכפל בין המכנים משמש בכפל שברים, לא בחיבור.',
                    'אם יש לכם 1/4 ועוד 1/4 של אותה עוגה, מקבלים חצי עוגה, כלומר 2/4 = 1/2. המכנה לא השתנה.'
                ]
            },
            'converts-only-one': {
                name: 'ממיר רק שבר אחד למכנה המשותף',
                explanations: [
                    'כדי לחבר, שני השברים חייבים לקבל את אותו מכנה. אם ממירים רק אחד, השני נשאר בלי שינוי.',
                    'המירו את שני השברים: 2/3 הוא 4/6, וגם 1/6 נשאר 1/6. רק אז מחברים מונים: 4/6 + 1/6 = 5/6.'
                ]
            }
        },
        practice: [
            {
                id: 'fa-p1', prompt: 'כמה זה 1/2 + 1/3?', hint: 'איזה מכנה משותף מתאים לשני השברים?',
                choices: [{ text: '5/6', correct: true }, { text: '2/5', misconception: 'add-straight-across' }, { text: '1/6', misconception: 'multiply-denominators' }]
            },
            {
                id: 'fa-p2', prompt: 'כמה זה 1/4 + 1/4?', hint: 'המכנה משתנה כשמחברים? עם מה שלמדתם על עוגה?',
                choices: [{ text: '1/2', correct: true }, { text: '2/8', misconception: 'add-straight-across' }, { text: '1/16', misconception: 'multiply-denominators' }]
            },
            {
                id: 'fa-p3', prompt: 'כמה זה 2/3 + 1/6?', hint: 'הפכו את 2/3 למכנה 6.',
                choices: [{ text: '5/6', correct: true }, { text: '3/6', misconception: 'converts-only-one' }, { text: '3/9', misconception: 'add-straight-across' }]
            },
            {
                id: 'fa-p4', prompt: 'כמה זה 3/4 + 1/8?', hint: 'מה המכנה המשותף הקטן ביותר של 4 ו-8?',
                choices: [{ text: '7/8', correct: true }, { text: '4/12', misconception: 'add-straight-across' }, { text: '5/8', misconception: 'converts-only-one' }]
            }
        ],
        test: [
            { id: 'fa-t1', prompt: 'כמה זה 1/3 + 1/6?', choices: [{ text: '1/2', correct: true }, { text: '2/9', misconception: 'add-straight-across' }, { text: '1/18', misconception: 'multiply-denominators' }] },
            { id: 'fa-t2', prompt: 'כמה זה 2/5 + 1/10?', choices: [{ text: '1/2', correct: true }, { text: '3/15', misconception: 'add-straight-across' }, { text: '3/10', misconception: 'converts-only-one' }] },
            { id: 'fa-t3', prompt: 'כמה זה 1/2 + 1/5?', choices: [{ text: '7/10', correct: true }, { text: '2/7', misconception: 'add-straight-across' }, { text: '1/10', misconception: 'multiply-denominators' }] }
        ]
    },
    {
        id: 'math.negative-add',
        lesson: 'בחיבור מספרים בסימנים שונים מחסרים את הערך המוחלט הקטן מהגדול, והסימן הוא של המספר בעל הערך המוחלט הגדול. לכן -3 + 5 = 2.',
        subject: 'math',
        grades: [7, 8],
        title: 'חיבור מספרים שלמים עם סימנים',
        misconceptions: {
            'sign-follows-first-number': {
                name: 'הסימן של המספר הראשון קובע את הסימן של התוצאה',
                explanations: [
                    'בחיבור מספרים בסימנים שונים, הסימן של התוצאה נקבע לפי המספר שגדול יותר בערכו המוחלט (המרחק מ-0), לא לפי המספר הראשון.',
                    'דמיינו מעלית שעומדת בקומה -3 ועולה 5 קומות. איפה תעצרו? בקומה 2, כלומר -3 + 5 = 2.'
                ]
            },
            'add-magnitudes': {
                name: 'מחבר את הערכים המוחלטים ומוסיף סימן מינוס',
                explanations: [
                    'כשהסימנים שונים, לא מחברים את הגדלים. מחסרים את הקטן מהגדול, והסימן הוא של המספר שערכו המוחלט גדול יותר.',
                    'אם חייבים 5 שקלים לחבר ויש לכם 3 שקלים חוב: מה נשאר? 2 שקלים זכות, לא 8 חוב.'
                ]
            },
            'ignores-negative-sign': {
                name: 'מתעלם מהסימן השלילי ומתייחס למספר כחיובי',
                explanations: [
                    'המינוס משנה את המיקום של המספר על ציר המספרים. -7 נמצא משמאל ל-0, לא משמאל ל-7.',
                    'על ציר המספרים מתחילים ב-(-7) ומתקדמים 2 צעדים ימינה. מגיעים ל-(-5).'
                ]
            }
        },
        practice: [
            {
                id: 'na-p1', prompt: 'כמה זה -3 + 5?', hint: 'איזה מספר רחוק יותר מ-0?',
                choices: [{ text: '2', correct: true }, { text: '-8', misconception: 'add-magnitudes' }, { text: '-2', misconception: 'sign-follows-first-number' }]
            },
            {
                id: 'na-p2', prompt: 'כמה זה -7 + 2?', hint: 'התחילו ב-(-7) ועלו 2 צעדים.',
                choices: [{ text: '-5', correct: true }, { text: '9', misconception: 'ignores-negative-sign' }, { text: '-9', misconception: 'add-magnitudes' }]
            },
            {
                id: 'na-p3', prompt: 'כמה זה 4 + (-9)?', hint: 'איזה מספר גדול יותר בערכו המוחלט?',
                choices: [{ text: '-5', correct: true }, { text: '13', misconception: 'ignores-negative-sign' }, { text: '-13', misconception: 'add-magnitudes' }]
            },
            {
                id: 'na-p4', prompt: 'כמה זה -6 + 6?', hint: 'מה המרחק של כל מספר מ-0?',
                choices: [{ text: '0', correct: true }, { text: '-12', misconception: 'add-magnitudes' }, { text: '12', misconception: 'ignores-negative-sign' }]
            }
        ],
        test: [
            { id: 'na-t1', prompt: 'כמה זה -4 + 9?', choices: [{ text: '5', correct: true }, { text: '-13', misconception: 'add-magnitudes' }, { text: '-5', misconception: 'sign-follows-first-number' }] },
            { id: 'na-t2', prompt: 'כמה זה -8 + 3?', choices: [{ text: '-5', correct: true }, { text: '11', misconception: 'ignores-negative-sign' }, { text: '-11', misconception: 'add-magnitudes' }] },
            { id: 'na-t3', prompt: 'כמה זה 2 + (-7)?', choices: [{ text: '-5', correct: true }, { text: '9', misconception: 'ignores-negative-sign' }, { text: '-9', misconception: 'add-magnitudes' }] }
        ]
    },
    {
        id: 'science.force-acceleration',
        lesson: 'F = m·a, ולכן תאוצה = כוח ÷ מסה. באותו כוח: מסה גדולה פירושה תאוצה קטנה. כשהכוח כפול, התאוצה כפולה.',
        subject: 'science',
        grades: [8, 9],
        title: 'כוח, מסה ותאוצה (F = m·a)',
        misconceptions: {
            'heavier-accelerates-more': {
                name: 'חושב שעצם כבד מאיץ יותר מאותו כוח',
                explanations: [
                    'מסה גדולה יותר פירושה יותר חומר להניע, ולכן קשה יותר להאיץ אותו. מאותו כוח, העצם הכבד מאיץ פחות: a = F ÷ m.',
                    'דמיינו שדוחפים עגלת סופר ריקה ואחר כך מלאה באותו כוח. הריקה נעה מהר יותר.'
                ]
            },
            'acceleration-ignores-mass': {
                name: 'חושב שהמסה לא משפיעה על התאוצה',
                explanations: [
                    'אותו כוח על מסות שונות נותן תאוצות שונות. ככל שהמסה גדולה יותר, התאוצה קטנה יותר.',
                    'אם המסה לא משנה, למה דחיפת עגלה ריקה ומלאה נראית שונה לגמרי?'
                ]
            },
            'operation-confusion': {
                name: 'בוחר פעולה חשבונית שגויה לנוסחה',
                explanations: [
                    'F = m·a: לחשב כוח מכפילים. לחשב תאוצה מחלקים: a = F ÷ m. לחשב מסה מחלקים: m = F ÷ a.',
                    'אם מסה כפול תאוצה נותן כוח, מה נותן כוח חלקי תאוצה? בדקו יחידות: N = kg·m/s².'
                ]
            },
            'accel-inverse-to-force': {
                name: 'חושב שתאוצה קטנה כשהכוח גדל',
                explanations: [
                    'במסה קבועה, a = F ÷ m: התאוצה פרופורציונלית ישירות לכוח. אם הכוח כפול, התאוצה כפולה.',
                    'אם דוחפים עגלה פי 2 חזק, העגלה מאיצה יותר או פחות?'
                ]
            }
        },
        practice: [
            {
                id: 'fm-p1', prompt: 'על עצם במסה 2 ק"ג ועל עצם במסה 4 ק"ג פועל אותו כוח. לאיזה התאוצה גדולה יותר?',
                hint: 'לפי a = F ÷ m, מה קורה כשהמסה גדלה?',
                choices: [{ text: 'לעצם במסה 2 ק"ג', correct: true }, { text: 'לעצם במסה 4 ק"ג', misconception: 'heavier-accelerates-more' }, { text: 'שתיהן שוות', misconception: 'acceleration-ignores-mass' }]
            },
            {
                id: 'fm-p2', prompt: 'כוח של 12N פועל על עצם במסה 3 ק"ג. מהי התאוצה?',
                hint: 'a = F ÷ m. איזו פעולה נכונה כאן?',
                choices: [{ text: '4 m/s²', correct: true }, { text: '36 m/s²', misconception: 'operation-confusion' }, { text: '9 m/s²', misconception: 'operation-confusion' }]
            },
            {
                id: 'fm-p3', prompt: 'כוח של 6N גורם לתאוצה של 2 m/s². מהי המסה?',
                hint: 'm = F ÷ a.',
                choices: [{ text: '3 ק"ג', correct: true }, { text: '12 ק"ג', misconception: 'operation-confusion' }, { text: '4 ק"ג', misconception: 'operation-confusion' }]
            },
            {
                id: 'fm-p4', prompt: 'מסה קבועה. אם הכוח מוכפל פי 2, מה קורה לתאוצה?',
                hint: 'a = F ÷ m, עם m קבוע.',
                choices: [{ text: 'מוכפלת פי 2', correct: true }, { text: 'חוצה', misconception: 'accel-inverse-to-force' }, { text: 'נשארת זהה', misconception: 'acceleration-ignores-mass' }]
            }
        ],
        test: [
            { id: 'fm-t1', prompt: 'כוח של 20N פועל על עצם במסה 5 ק"ג. מהי התאוצה?', choices: [{ text: '4 m/s²', correct: true }, { text: '100 m/s²', misconception: 'operation-confusion' }, { text: '15 m/s²', misconception: 'operation-confusion' }] },
            { id: 'fm-t2', prompt: 'כוח של 30N גורם לתאוצה של 6 m/s². מהי המסה?', choices: [{ text: '5 ק"ג', correct: true }, { text: '180 ק"ג', misconception: 'operation-confusion' }, { text: '24 ק"ג', misconception: 'operation-confusion' }] },
            { id: 'fm-t3', prompt: 'עצם במסה 4 ק"ג מאיץ ב-5 m/s². מה הכוח?', choices: [{ text: '20N', correct: true }, { text: '0.8N', misconception: 'operation-confusion' }, { text: '9N', misconception: 'operation-confusion' }] }
        ]
    }
];

export const CONCEPTS = [...BASE_CONCEPTS, ...ELEMENTARY_CONCEPTS, ...GRADE1_CONCEPTS, ...HIGH_CONCEPTS, ...ADVANCED_CONCEPTS, ...MIDDLE_CONCEPTS, ...LANGUAGE_CONCEPTS, ...SCIENCE_EARLY_CONCEPTS, ...MORE_CONCEPTS];

// Lessons generated with AI are registered here once loaded from storage, so
// the engine can look them up synchronously like the curated ones.
const registry = new Map();
export function registerConcept(concept) {
    registry.set(concept.id, concept);
    return concept;
}

export function getConcept(conceptId) {
    return CONCEPTS.find((c) => c.id === conceptId) ?? registry.get(conceptId) ?? null;
}

// What a student sees as the lesson body. Curated concepts without their own
// slides fall back to one slide built from the lesson summary.
export function lessonContent(concept) {
    return {
        title: concept.title,
        teaching: concept.teaching ?? [concept.lesson],
        slides: concept.slides ?? [{ title: concept.title, bullets: [concept.lesson] }]
    };
}

// Structural checks used by the tests and safe to run at startup: every wrong
// answer must name its misconception, or the tutor cannot explain the mistake.
export function validateContent(concepts = CONCEPTS) {
    const problems = [];
    for (const c of concepts) {
        if (typeof c.subject !== 'string' || !c.subject) problems.push(`${c.id}: missing subject`);
        if (!Array.isArray(c.grades) || c.grades.length !== 2 || c.grades[0] > c.grades[1]) problems.push(`${c.id}: bad grade band`);
        if (c.practice.length < 3) problems.push(`${c.id}: needs at least 3 practice items`);
        if (c.test.length < 3) problems.push(`${c.id}: needs at least 3 test items`);
        if (!c.lesson) problems.push(`${c.id}: missing lesson`);
        for (const item of [...c.practice, ...c.test]) {
            const correct = item.choices.filter((ch) => ch.correct).length;
            if (correct !== 1) problems.push(`${item.id}: must have exactly one correct choice`);
            for (const ch of item.choices) {
                if (ch.correct) continue;
                if (!c.misconceptions[ch.misconception]) problems.push(`${item.id}: wrong choice "${ch.text}" has no known misconception`);
            }
        }
        for (const [id, m] of Object.entries(c.misconceptions)) {
            if (!m.explanations?.length) problems.push(`${c.id}/${id}: no explanations`);
        }
    }
    return problems;
}
