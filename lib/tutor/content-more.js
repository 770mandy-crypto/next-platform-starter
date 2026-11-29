// More lessons for grades 5-7, drafted for teacher review. Every wrong choice
// names its misconception, and each misconception has explanations for it.

export const MORE_CONCEPTS = [
    {
        id: 'math.percent-of-number',
        subject: 'math',
        grades: [7, 7],
        title: 'חישוב אחוז ממספר',
        lesson: 'אחוז הוא חלק מ-100. כדי למצוא X% ממספר, מכפילים את המספר ב-X ומחלקים ב-100: 20% מ-150 הוא 150 · 20 ÷ 100 = 30.',
        teaching: [
            'אחוז הוא שבר שהמכנה שלו 100: 20% = 20/100 = 0.2.',
            'כדי למצוא X% ממספר, מכפילים את המספר ב-X ומחלקים ב-100. אפשר גם לכפול במספר העשרוני: 0.2 · 150 = 30.',
            'בדקו את התוצאה: חצי אחוז מהמספר צריך להיות קטן מהמספר המקורי.'
        ],
        slides: [
            { title: 'אחוז', bullets: ['20% = 20/100', '20% = 0.2'] },
            { title: 'חישוב', bullets: ['X% ממספר = המספר · X ÷ 100', '20% מ-150 = 150 · 0.2 = 30'] },
            { title: 'בדיקה', bullets: ['50% מ-80 = 40', 'מחצית מהמספר'] }
        ],
        misconceptions: {
            'divides-by-percent': {
                name: 'מחלק במספר האחוז במקום לחשב ממנו',
                explanations: [
                    '150 ÷ 20 אינו 20% מ-150. צריך לכפול ב-20 ואז לחלק ב-100.',
                    'בדקו: 20% מ-150 צריך להיות חלק קטן מ-150. 150 ÷ 20 נותן 7.5, שזה לא נכון.'
                ]
            },
            'forgets-100': {
                name: 'שוכח לחלק ב-100',
                explanations: [
                    'אחוז הוא חלק מ-100. אחרי שמכפילים ב-20, צריך לחלק ב-100, אחרת מקבלים תוצאה גדולה פי מאה.',
                    '20 · 150 = 3000, אבל 20% מ-150 הוא 30. ההבדל הוא החלוקה ב-100.'
                ]
            }
        },
        practice: [
            { id: 'pc-p1', prompt: 'כמה זה 20% מ-150?', hint: 'הכפילו ב-20 וחלקו ב-100.', choices: [{ text: '30', correct: true }, { text: '7.5', misconception: 'divides-by-percent' }, { text: '3000', misconception: 'forgets-100' }] },
            { id: 'pc-p2', prompt: 'כמה זה 50% מ-80?', hint: 'חצי מהמספר.', choices: [{ text: '40', correct: true }, { text: '1.6', misconception: 'divides-by-percent' }, { text: '4000', misconception: 'forgets-100' }] },
            { id: 'pc-p3', prompt: 'כמה זה 25% מ-200?', hint: 'רבע מהמספר.', choices: [{ text: '50', correct: true }, { text: '8', misconception: 'divides-by-percent' }, { text: '5000', misconception: 'forgets-100' }] },
            { id: 'pc-p4', prompt: 'כמה זה 10% מ-350?', hint: 'עשירית מהמספר.', choices: [{ text: '35', correct: true }, { text: '3.5', misconception: 'divides-by-percent' }, { text: '3500', misconception: 'forgets-100' }] }
        ],
        test: [
            { id: 'pc-t1', prompt: 'כמה זה 30% מ-90?', choices: [{ text: '27', correct: true }, { text: '3', misconception: 'divides-by-percent' }, { text: '2700', misconception: 'forgets-100' }] },
            { id: 'pc-t2', prompt: 'כמה זה 75% מ-60?', choices: [{ text: '45', correct: true }, { text: '0.8', misconception: 'divides-by-percent' }, { text: '4500', misconception: 'forgets-100' }] },
            { id: 'pc-t3', prompt: 'כמה זה 15% מ-200?', choices: [{ text: '30', correct: true }, { text: '13.3', misconception: 'divides-by-percent' }, { text: '3000', misconception: 'forgets-100' }] }
        ]
    },
    {
        id: 'english.comparatives',
        subject: 'english',
        grades: [5, 6],
        title: 'Comparatives: bigger, more, better',
        lesson: 'Short adjectives add -er: big → bigger. Long adjectives use more: interesting → more interesting. Some are irregular: good → better, bad → worse.',
        teaching: [
            'To compare two things, use a comparative adjective and then "than": This box is bigger than that one.',
            'Short adjectives (one syllable) add -er. Long adjectives (three or more syllables, and many two-syllable ones) use more before them.',
            'Some adjectives are irregular and must be learned: good → better, bad → worse.'
        ],
        slides: [
            { title: 'Short adjectives', bullets: ['big → bigger', 'small → smaller', 'heavy → heavier'] },
            { title: 'Long adjectives', bullets: ['interesting → more interesting', 'expensive → more expensive'] },
            { title: 'Irregular', bullets: ['good → better', 'bad → worse'] }
        ],
        misconceptions: {
            'adds-more-to-short': {
                name: 'Adds "more" to a short adjective',
                explanations: [
                    'Short adjectives do not use "more". Write "bigger", not "more big".',
                    'Only long adjectives use "more". Short ones add -er.'
                ]
            },
            'forgets-er': {
                name: 'Forgets the comparative ending',
                explanations: [
                    'When you compare two things, the adjective needs its comparative form: "bigger than", not "big than".',
                    'Say the sentence aloud. If it compares two things, the adjective must change.'
                ]
            },
            'treats-irregular-as-regular': {
                name: 'Treats an irregular adjective as regular',
                explanations: [
                    'Good → better and bad → worse are irregular. "Gooder" and "badder" are wrong.',
                    'Learn the irregular ones as pairs: good/better, bad/worse.'
                ]
            }
        },
        practice: [
            { id: 'cp-p1', prompt: 'This book is ___ than that one. (big)', hint: 'Short word: add -er.', choices: [{ text: 'bigger', correct: true }, { text: 'more big', misconception: 'adds-more-to-short' }, { text: 'big', misconception: 'forgets-er' }] },
            { id: 'cp-p2', prompt: 'My cat is ___ than yours. (small)', hint: 'Short word: add -er.', choices: [{ text: 'smaller', correct: true }, { text: 'more small', misconception: 'adds-more-to-short' }, { text: 'small', misconception: 'forgets-er' }] },
            { id: 'cp-p3', prompt: 'This test is ___ than the last one. (easy)', hint: 'Ends in y: change y to i and add -er.', choices: [{ text: 'easier', correct: true }, { text: 'more easy', misconception: 'adds-more-to-short' }, { text: 'easy', misconception: 'forgets-er' }] },
            { id: 'cp-p4', prompt: 'This game is ___ than that one. (good)', hint: 'This one is irregular.', choices: [{ text: 'better', correct: true }, { text: 'gooder', misconception: 'treats-irregular-as-regular' }] }
        ],
        test: [
            { id: 'cp-t1', prompt: 'The sea is ___ than the lake. (deep)', choices: [{ text: 'deeper', correct: true }, { text: 'more deep', misconception: 'adds-more-to-short' }, { text: 'deep', misconception: 'forgets-er' }] },
            { id: 'cp-t2', prompt: 'My bag is ___ than yours. (heavy)', choices: [{ text: 'heavier', correct: true }, { text: 'more heavy', misconception: 'adds-more-to-short' }, { text: 'heavy', misconception: 'forgets-er' }] },
            { id: 'cp-t3', prompt: 'The movie is ___ than the book. (bad)', choices: [{ text: 'worse', correct: true }, { text: 'badder', misconception: 'treats-irregular-as-regular' }] }
        ]
    }
];
