// Grades 10-12 math, drafted for teacher review. Every wrong choice names its
// misconception, and each misconception has explanations for that mistake.

export const ADVANCED_CONCEPTS = [
    {
        id: 'math.arithmetic-sequence',
        subject: 'math',
        grades: [10, 11],
        title: 'סדרה חשבונית: איבר כללי',
        lesson: 'בסדרה חשבונית כל איבר מתקבל מהקודם בהוספת אותו הפרש d. האיבר ה-n הוא a_n = a_1 + (n-1)·d.',
        teaching: [
            'סדרה חשבונית היא רשימה שבה כל איבר שווה לקודם ועוד הפרש קבוע d.',
            'האיבר הראשון הוא a_1. לכן האיבר ה-n מוסיף את ההפרש n-1 פעמים: a_n = a_1 + (n-1)·d.',
            'ההפרש מתקבל מחיסור שני איברים סמוכים: d = a_2 - a_1.'
        ],
        slides: [
            { title: 'הרעיון', bullets: ['כל איבר = הקודם + d', 'הפרש קבוע'] },
            { title: 'נוסחה', bullets: ['a_n = a_1 + (n-1)·d', 'n-1 ולא n: מוסיפים פעמים פחות אחת'] },
            { title: 'דוגמה', bullets: ['3, 5, 7, ...: d = 2', 'a_5 = 3 + 4·2 = 11'] }
        ],
        misconceptions: {
            'uses-n-not-n-1': {
                name: 'מציב n במקום n-1',
                explanations: [
                    'האיבר הראשון כבר נתון, ולכן מוסיפים את ההפרש רק n-1 פעמים. ל-a_5 מוסיפים 4 פעמים, לא 5.',
                    'בדקו עם a_2: הוא a_1 + d, כלומר מוסיפים פעם אחת בלבד, ו-2-1 = 1.'
                ]
            },
            'confuses-first-term': {
                name: 'מתעלם מהאיבר הראשון',
                explanations: [
                    'האיבר הראשון נשאר בנוסחה. a_5 אינו 5·d, אלא a_1 ועוד ארבע פעמים d.',
                    'אם a_1 = 3 ו-d = 2, האיבר החמישי הוא 3, 5, 7, 9, 11, כלומר 11.'
                ]
            },
            'takes-term-as-difference': {
                name: 'לוקח איבר במקום ההפרש',
                explanations: [
                    'ההפרש הוא ההפרש בין שני איברים סמוכים, לא האיבר עצמו. ב-5, 9, 13 ההפרש הוא 9 - 5 = 4.',
                    'חשבו: 9 - 5 = 4 ו-13 - 9 = 4. ההפרש הקבוע הוא 4.'
                ]
            }
        },
        practice: [
            { id: 'as-p1', prompt: 'a_1 = 3, d = 2. מהו a_5?', hint: 'כמה פעמים מוסיפים את ההפרש?', choices: [{ text: '11', correct: true }, { text: '13', misconception: 'uses-n-not-n-1' }, { text: '10', misconception: 'confuses-first-term' }] },
            { id: 'as-p2', prompt: 'a_1 = 10, d = -3. מהו a_4?', hint: 'מוסיפים הפרש שלילי שלוש פעמים.', choices: [{ text: '1', correct: true }, { text: '-2', misconception: 'uses-n-not-n-1' }, { text: '-12', misconception: 'confuses-first-term' }] },
            { id: 'as-p3', prompt: 'הסדרה 5, 9, 13, ... מהו ההפרש d?', hint: 'הפרש בין שני איברים סמוכים.', choices: [{ text: '4', correct: true }, { text: '5', misconception: 'takes-term-as-difference' }, { text: '9', misconception: 'takes-term-as-difference' }] },
            { id: 'as-p4', prompt: 'a_1 = 2, d = 5. מהו a_3?', hint: 'a_3 = a_1 + 2d.', choices: [{ text: '12', correct: true }, { text: '17', misconception: 'uses-n-not-n-1' }, { text: '15', misconception: 'confuses-first-term' }] }
        ],
        test: [
            { id: 'as-t1', prompt: 'a_1 = 4, d = 3. מהו a_6?', choices: [{ text: '19', correct: true }, { text: '22', misconception: 'uses-n-not-n-1' }, { text: '18', misconception: 'confuses-first-term' }] },
            { id: 'as-t2', prompt: 'a_1 = 7, d = -2. מהו a_5?', choices: [{ text: '-1', correct: true }, { text: '-3', misconception: 'uses-n-not-n-1' }, { text: '-10', misconception: 'confuses-first-term' }] },
            { id: 'as-t3', prompt: 'הסדרה 20, 17, 14, ... מהו ההפרש d?', choices: [{ text: '-3', correct: true }, { text: '20', misconception: 'takes-term-as-difference' }, { text: '17', misconception: 'takes-term-as-difference' }] }
        ]
    },
    {
        id: 'math.derivative-polynomial',
        subject: 'math',
        grades: [11, 12],
        title: 'נגזרת של פולינום',
        lesson: 'הנגזרת של x^n היא n·x^(n-1). נגזרת של קבוע היא 0, ונגזרת של סכום היא סכום הנגזרות.',
        teaching: [
            'הנגזרת מודדת את קצב השינוי של הפונקציה. לחוקים הבסיסיים יש נוסחה פשוטה.',
            'מורידים את החזקה לפני x, ומורידים את החזקה עצמה באחד: (x^n)\' = n·x^(n-1).',
            'קבוע לא משתנה, ולכן נגזרתו 0. נגזרת של סכום היא סכום הנגזרות.'
        ],
        slides: [
            { title: 'כלל החזקה', bullets: ['(x^n)\' = n·x^(n-1)', 'החזקה יורדת באחד'] },
            { title: 'קבוע', bullets: ['(7)\' = 0', 'קבוע לא משנה את הקצב'] },
            { title: 'סכום', bullets: ['(x² + x + 9)\' = 2x + 1', 'כל איבר בנפרד'] }
        ],
        misconceptions: {
            'keeps-power': {
                name: 'שומר את החזקה המקורית',
                explanations: [
                    'הנגזרת של x^3 אינה x^3. החזקה יורדת באחד ומכפילה את x: 3x^2.',
                    'בדקו עם x^2: הנגזרת היא 2x, ולא 2x^2.'
                ]
            },
            'adds-one-to-power': {
                name: 'מעלה את החזקה במקום להוריד',
                explanations: [
                    'בגזירה החזקה יורדת באחד: (x^3)\' = 3x^2, לא 3x^4.',
                    'נגזרת מקטינה את המעריך, כי היא מודדת קצב שינוי. אם f(x)=x, הנגזרת היא 1, לא x^2.'
                ]
            },
            'constant-has-derivative': {
                name: 'חושב שלקבוע יש נגזרת',
                explanations: [
                    'קבוע לא משתנה כש-x משתנה, ולכן הנגזרת שלו 0. (x²+5)\' = 2x, בלי ה-5.',
                    'הציירו את הגרף של y=5: הוא ישר אופקי, שיפועו 0.'
                ]
            }
        },
        practice: [
            { id: 'dp-p1', prompt: 'f(x) = x^3. מהי f\'(x)?', hint: 'הורידו את החזקה באחד.', choices: [{ text: '3x^2', correct: true }, { text: '3x^3', misconception: 'keeps-power' }, { text: '3x^4', misconception: 'adds-one-to-power' }] },
            { id: 'dp-p2', prompt: 'f(x) = x^2 + 5. מהי f\'(x)?', hint: 'הקבוע נעלם בגזירה.', choices: [{ text: '2x', correct: true }, { text: '2x+5', misconception: 'constant-has-derivative' }, { text: 'x^3', misconception: 'adds-one-to-power' }] },
            { id: 'dp-p3', prompt: 'f(x) = 4x. מהי f\'(x)?', hint: 'נגזרת של x היא 1.', choices: [{ text: '4', correct: true }, { text: '4x', misconception: 'keeps-power' }, { text: '4x^2', misconception: 'adds-one-to-power' }] },
            { id: 'dp-p4', prompt: 'f(x) = 7. מהי f\'(x)?', hint: 'קבוע לא משתנה.', choices: [{ text: '0', correct: true }, { text: '7', misconception: 'constant-has-derivative' }] }
        ],
        test: [
            { id: 'dp-t1', prompt: 'f(x) = x^4. מהי f\'(x)?', choices: [{ text: '4x^3', correct: true }, { text: '4x^4', misconception: 'keeps-power' }, { text: '4x^5', misconception: 'adds-one-to-power' }] },
            { id: 'dp-t2', prompt: 'f(x) = 3x^2 - x. מהי f\'(x)?', choices: [{ text: '6x - 1', correct: true }, { text: '3x^2 - x', misconception: 'keeps-power' }, { text: '6x^3 - x^2', misconception: 'adds-one-to-power' }] },
            { id: 'dp-t3', prompt: 'f(x) = x^2 + x + 9. מהי f\'(x)?', choices: [{ text: '2x + 1', correct: true }, { text: '2x + 10', misconception: 'constant-has-derivative' }, { text: 'x^3 + x^2', misconception: 'adds-one-to-power' }] }
        ]
    }
];
