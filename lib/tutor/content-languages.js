// Hebrew and English lessons for the early grades, drafted for teacher review.
// Every wrong choice names its misconception, and each misconception has
// explanations for that mistake.

export const LANGUAGE_CONCEPTS = [
    {
        id: 'hebrew.gender-plural',
        subject: 'hebrew',
        grades: [1, 2],
        title: 'זכר, נקבה ורבים',
        lesson: 'לשמות יש צורה לזכר ולנקבה, ולכל אחד מהם יש רבים. ילד הופך לילדה בנקבה ולילדים ברבים.',
        teaching: [
            'בעברית לכל שם עצם יש מין: זכר או נקבה. הנקבה לרוב מסתיימת ב-ה, כמו ילדה או מכונית.',
            'ברבים מוסיפים סיומת: ילדים לזכר, וגם ילדות לנקבה. הרבים לא זהה לנקבה היחיד.',
            'כשמדברים על שם עצם, בודקים קודם אם הוא זכר או נקבה, ורק אחר כך את הרבים.'
        ],
        slides: [
            { title: 'זכר ונקבה', bullets: ['ילד → ילדה', 'חתול → חתולה'] },
            { title: 'רבים', bullets: ['ילד → ילדים', 'כלב → כלבים'] },
            { title: 'לא לבלבל', bullets: ['ילדה היא נקבה יחיד', 'ילדות היא נקבה רבים'] }
        ],
        misconceptions: {
            'confuses-plural': {
                name: 'מתבלבל בין רבים לנקבה',
                explanations: [
                    'ילדים הוא רבים (לזכר ולנקבה ביחד). הנקבה של ילד היא ילדה.',
                    'בדקו: אם יש ילד אחד ואחריו ילדה אחת, זו נקבה. שתי ילדות או ילדים הם כבר רבים.'
                ]
            },
            'keeps-masculine': {
                name: 'משאיר את צורת הזכר בנקבה',
                explanations: [
                    'הנקבה של חתול היא חתולה, עם ה בסוף. החתול הוא זכר, והחתולה נקבה.',
                    'אומרים "החתולה ישנה" ולא "החתול ישנה". הפועל והשם צריכים להסכים במין.'
                ]
            },
            'assumes-masculine': {
                name: 'מניח שכל שם הוא זכר',
                explanations: [
                    'מכונית היא נקבה, כי היא מסתיימת ב-ית ויש לה צורת נקבה טבעית. אוטובוס הוא זכר.',
                    'לפני שבוחרים צורה, שואלים: האם זה זכר או נקבה?'
                ]
            }
        },
        practice: [
            { id: 'hg-p1', prompt: 'מה הנקבה של "ילד"?', hint: 'הנקבה מסתיימת ב-ה.', choices: [{ text: 'ילדה', correct: true }, { text: 'ילדים', misconception: 'confuses-plural' }] },
            { id: 'hg-p2', prompt: 'מה הנקבה של "חתול"?', hint: 'הוסיפו ה בסוף.', choices: [{ text: 'חתולה', correct: true }, { text: 'חתול', misconception: 'keeps-masculine' }, { text: 'חתולים', misconception: 'confuses-plural' }] },
            { id: 'hg-p3', prompt: 'איזו מילה היא נקבה?', hint: 'איזו מילה מסתיימת ב-ית ומתארת דבר שאפשר לנהוג בו?', choices: [{ text: 'מכונית', correct: true }, { text: 'אוטובוס', misconception: 'assumes-masculine' }] },
            { id: 'hg-p4', prompt: 'מה הרבים של "ילד"?', hint: 'ברבים לזכר מוסיפים ים.', choices: [{ text: 'ילדים', correct: true }, { text: 'ילדות', misconception: 'confuses-plural' }] }
        ],
        test: [
            { id: 'hg-t1', prompt: 'מה הנקבה של "תלמיד"?', choices: [{ text: 'תלמידה', correct: true }, { text: 'תלמידים', misconception: 'confuses-plural' }, { text: 'תלמיד', misconception: 'keeps-masculine' }] },
            { id: 'hg-t2', prompt: 'מה הרבים של "כלב"?', choices: [{ text: 'כלבים', correct: true }, { text: 'כלבות', misconception: 'confuses-plural' }] },
            { id: 'hg-t3', prompt: 'איזו מילה היא זכר?', choices: [{ text: 'שולחן', correct: true }, { text: 'מכונית', misconception: 'assumes-masculine' }] }
        ]
    },
    {
        id: 'english.plural-nouns',
        subject: 'english',
        grades: [2, 3],
        title: 'Plural nouns: adding -s and -es',
        lesson: 'Most plural nouns add -s: cat, cats. Nouns that end in s, x, ch or sh add -es: bus, buses.',
        teaching: [
            'To talk about more than one thing, most nouns add -s: one book, two books.',
            'Words that end in s, x, ch or sh add -es: one box, two boxes; one watch, two watches.',
            'Some plurals are irregular: one child, two children. Learn them by heart.'
        ],
        slides: [
            { title: 'Add -s', bullets: ['one cat → two cats', 'one book → two books'] },
            { title: 'Add -es', bullets: ['bus → buses', 'box → boxes', 'watch → watches'] },
            { title: 'Irregular', bullets: ['child → children', 'Learn these by heart'] }
        ],
        misconceptions: {
            'keeps-singular': {
                name: 'Keeps the singular word after "two" or "three"',
                explanations: [
                    'After a number bigger than one, the noun must be plural. "Two cat" is wrong; "two cats" is right.',
                    'Say it out loud: one cat, two cats. The word changes when there is more than one.'
                ]
            },
            'wrong-plural-spelling': {
                name: 'Writes the plural with the wrong spelling',
                explanations: [
                    'Words that end in s, x, ch or sh take -es: box → boxes, watch → watches.',
                    'Check the ending: if the word ends in s, x, ch or sh, add -es. Otherwise, add -s.'
                ]
            }
        },
        practice: [
            { id: 'pn-p1', prompt: 'One cat, two ___', hint: 'Plural means more than one.', choices: [{ text: 'cats', correct: true }, { text: 'cat', misconception: 'keeps-singular' }, { text: 'catss', misconception: 'wrong-plural-spelling' }] },
            { id: 'pn-p2', prompt: 'Two ___ (box)', hint: 'A word ending in x takes -es.', choices: [{ text: 'boxes', correct: true }, { text: 'boxs', misconception: 'wrong-plural-spelling' }, { text: 'box', misconception: 'keeps-singular' }] },
            { id: 'pn-p3', prompt: 'Three ___ (baby)', hint: 'A consonant before y: y becomes ies.', choices: [{ text: 'babies', correct: true }, { text: 'babys', misconception: 'wrong-plural-spelling' }, { text: 'baby', misconception: 'keeps-singular' }] },
            { id: 'pn-p4', prompt: 'Two ___ (child)', hint: 'This one is irregular.', choices: [{ text: 'children', correct: true }, { text: 'childs', misconception: 'wrong-plural-spelling' }, { text: 'child', misconception: 'keeps-singular' }] }
        ],
        test: [
            { id: 'pn-t1', prompt: 'Five ___ (bus)', choices: [{ text: 'buses', correct: true }, { text: 'buss', misconception: 'wrong-plural-spelling' }, { text: 'bus', misconception: 'keeps-singular' }] },
            { id: 'pn-t2', prompt: 'Two ___ (book)', choices: [{ text: 'books', correct: true }, { text: 'bookes', misconception: 'wrong-plural-spelling' }, { text: 'book', misconception: 'keeps-singular' }] },
            { id: 'pn-t3', prompt: 'Four ___ (watch)', choices: [{ text: 'watches', correct: true }, { text: 'watchs', misconception: 'wrong-plural-spelling' }, { text: 'watch', misconception: 'keeps-singular' }] }
        ]
    },
    {
        id: 'english.third-person-s',
        subject: 'english',
        grades: [3, 4],
        title: 'Present simple: he, she, it',
        lesson: 'With he, she and it, the verb gets -s: she plays. With I, you, we and they, the verb stays the same: they play.',
        teaching: [
            'In the present simple, the verb changes for he, she and it: she walks, he plays.',
            'For I, you, we and they, the verb does not change: they play, we walk.',
            'Verbs that end in s, sh, ch, x, or o add -es (goes). Verbs that end in a consonant plus y change y to -ies (fly → flies).'
        ],
        slides: [
            { title: 'he / she / it', bullets: ['She plays.', 'It runs.'] },
            { title: 'I / you / we / they', bullets: ['They play.', 'We run.'] },
            { title: 'Spelling', bullets: ['go → goes', 'fly → flies', 'play → plays'] }
        ],
        misconceptions: {
            'forgets-s': {
                name: 'Forgets the -s after he, she or it',
                explanations: [
                    'After he, she and it, add -s: she plays, not she play.',
                    'Say the sentence with the subject: "He ___ a ball." The subject is one person, so the verb takes -s.'
                ]
            },
            'wrong-third-person-spelling': {
                name: 'Spells the -s form wrongly',
                explanations: [
                    'After a vowel plus y, just add -s: play → plays. After a consonant plus y, change y to ies: fly → flies.',
                    'Check the ending: go → goes, watch → watches, play → plays.'
                ]
            },
            'adds-s-with-they': {
                name: 'Adds -s after they, we, I or you',
                explanations: [
                    'With they, we, I and you, the verb does not change: they go, not they goes.',
                    'Only the one-person subjects he, she and it take -s.'
                ]
            }
        },
        practice: [
            { id: 'ts-p1', prompt: 'She ___ to school every day. (go)', hint: 'She is one person.', choices: [{ text: 'goes', correct: true }, { text: 'go', misconception: 'forgets-s' }, { text: 'gos', misconception: 'wrong-third-person-spelling' }] },
            { id: 'ts-p2', prompt: 'He ___ the ball. (play)', hint: 'Vowel plus y, just add s.', choices: [{ text: 'plays', correct: true }, { text: 'play', misconception: 'forgets-s' }, { text: 'playes', misconception: 'wrong-third-person-spelling' }] },
            { id: 'ts-p3', prompt: 'It ___ very fast. (fly)', hint: 'Consonant plus y: change y to ies.', choices: [{ text: 'flies', correct: true }, { text: 'flys', misconception: 'wrong-third-person-spelling' }, { text: 'fly', misconception: 'forgets-s' }] },
            { id: 'ts-p4', prompt: 'They ___ English. (speak)', hint: 'They is more than one person.', choices: [{ text: 'speak', correct: true }, { text: 'speaks', misconception: 'adds-s-with-they' }] }
        ],
        test: [
            { id: 'ts-t1', prompt: 'She ___ breakfast every morning. (eat)', choices: [{ text: 'eats', correct: true }, { text: 'eat', misconception: 'forgets-s' }, { text: 'eates', misconception: 'wrong-third-person-spelling' }] },
            { id: 'ts-t2', prompt: 'We ___ to the park. (go)', choices: [{ text: 'go', correct: true }, { text: 'goes', misconception: 'adds-s-with-they' }] },
            { id: 'ts-t3', prompt: 'My dog ___ fast. (run)', choices: [{ text: 'runs', correct: true }, { text: 'run', misconception: 'forgets-s' }, { text: 'runes', misconception: 'wrong-third-person-spelling' }] }
        ]
    }
];
