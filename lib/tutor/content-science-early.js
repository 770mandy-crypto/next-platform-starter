// Science lessons for grades 4-6, drafted for teacher review. Every wrong choice
// names its misconception, and each misconception has explanations for it.

export const SCIENCE_EARLY_CONCEPTS = [
    {
        id: 'science.states-of-matter',
        subject: 'science',
        grades: [4, 5],
        title: 'מצבי צבירה של החומר',
        lesson: 'מוצק שומר על צורתו, נוזל לוקח את צורת הכלי שבו הוא נמצא, וגז ממלא כל כלי. לגזים יש מסה, גם אם אי אפשר לראות אותה.',
        teaching: [
            'לחומר יש שלושה מצבים עיקריים: מוצק, נוזל וגז. ההבדל ביניהם הוא איך החלקיקים שלו מסודרים ונעים.',
            'מוצק, כמו אבן או קרח, שומר על צורתו. נוזל, כמו מים, לוקח את צורת הכלי שבו הוא נמצא.',
            'גז, כמו אוויר או אדי מים, ממלא כל כלי שנכנס אליו. לכל גז יש מסה, גם אם היא קטנה מאוד.'
        ],
        slides: [
            { title: 'שלושה מצבים', bullets: ['מוצק: צורה קבועה', 'נוזל: לוקח צורת כלי', 'גז: ממלא כל כלי'] },
            { title: 'מים', bullets: ['קרח = מים במצב מוצק', 'מים = מים במצב נוזלי', 'אדי מים = מים במצב גזי'] },
            { title: 'מסה', bullets: ['לאוויר יש מסה', 'מסה לא נעלמת כשהחומר משנה מצב'] }
        ],
        misconceptions: {
            'liquid-keeps-shape': {
                name: 'חושב שנוזל שומר על צורה קבועה',
                explanations: [
                    'מים שנשפכים לכוס גבוהה ורחבה לוקחים את צורתה. הצורה לא שייכת למים עצמם.',
                    'הקרח הוא מוצק והוא שומר על צורתו. כשהוא נמס, הוא נהיה נוזל והצורה משתנה לפי הכלי.'
                ]
            },
            'gas-weightless': {
                name: 'חושב שלגזים אין מסה',
                explanations: [
                    'לאוויר יש מסה. אפשר לשקול כדור כשהוא מלא אוויר ואחר כך כשהוא ריק, ויש הבדל.',
                    'גז הוא חומר, ולכל חומר יש מסה. מה שקשה לראות הוא לא מה שאין לו.'
                ]
            }
        },
        practice: [
            { id: 'sm-p1', prompt: 'איזה מצב צבירה שומר על צורתו?', hint: 'חשבו על אבן.', choices: [{ text: 'מוצק', correct: true }, { text: 'נוזל', misconception: 'liquid-keeps-shape' }, { text: 'גז', misconception: 'gas-weightless' }] },
            { id: 'sm-p2', prompt: 'מים נשפכים מבקבוק לכוס גבוהה ורחבה. מה קורה לצורתם?', hint: 'מה המים לוקחים מהכלי?', choices: [{ text: 'הם לוקחים את צורת הכוס', correct: true }, { text: 'הם שומרים על צורת הבקבוק', misconception: 'liquid-keeps-shape' }] },
            { id: 'sm-p3', prompt: 'האם לגז יש מסה?', hint: 'אוויר הוא גז.', choices: [{ text: 'כן', correct: true }, { text: 'לא', misconception: 'gas-weightless' }] },
            { id: 'sm-p4', prompt: 'איזה חומר שומר על צורתו בלי כלי?', hint: 'קרח מוצק.', choices: [{ text: 'קרח', correct: true }, { text: 'מים', misconception: 'liquid-keeps-shape' }] }
        ],
        test: [
            { id: 'sm-t1', prompt: 'אוויר בתוך בלון נמצא במצב:', choices: [{ text: 'גז', correct: true }, { text: 'מוצק', misconception: 'liquid-keeps-shape' }] },
            { id: 'sm-t2', prompt: 'האם לאוויר יש מסה?', choices: [{ text: 'כן', correct: true }, { text: 'לא', misconception: 'gas-weightless' }] },
            { id: 'sm-t3', prompt: 'נוזל שנשפך לקערה יקבל:', choices: [{ text: 'את צורת הקערה', correct: true }, { text: 'צורה קבועה משלו', misconception: 'liquid-keeps-shape' }] }
        ]
    },
    {
        id: 'science.water-cycle',
        subject: 'science',
        grades: [5, 6],
        title: 'מעגל המים',
        lesson: 'המים מתאדים מהים ומהאדמה, האדים מתקררים ויוצרים עננים, והמים יורדים כגשם. כך המים חוזרים וממשיכים במעגל.',
        teaching: [
            'אידוי: השמש מחממת מים בים ובאגמים, והם הופכים לאדי מים שעולים למעלה.',
            'עיבוי: כשאדי המים מתקררים בגובה, הם מתכנסים לטיפות זעירות, וזה יוצר עננים.',
            'משקעים: כשהטיפות גדלות ונעשות כבדות, הן יורדות כגשם, שלג או ברד.'
        ],
        slides: [
            { title: 'אידוי', bullets: ['שמש מחממת מים', 'מים → אדי מים'] },
            { title: 'עיבוי', bullets: ['אדי מים מתקררים', 'נוצרים עננים'] },
            { title: 'משקעים', bullets: ['טיפות גדלות', 'יורדות כגשם'] }
        ],
        misconceptions: {
            'vapor-disappears': {
                name: 'חושב שאדי המים נעלמים',
                explanations: [
                    'אדי המים לא נעלמים. הם עולים לאוויר, מתקררים ונהפכים לעננים ולאחר מכן לגשם.',
                    'כשמכסים כוס מים חמים, רואים טיפות על המכסה. אלה אדי מים שהתעבו, והם לא נעלמו.'
                ]
            },
            'rain-from-clouds-fill': {
                name: 'חושב שהעננים מתמלאים במים מהאדמה ישירות',
                explanations: [
                    'העננים מתמלאים מאדי מים שעלו מהים ומהאדמה. המים לא "נשאבים" מהאדמה לעננים בזרם ישר.',
                    'הגשם נוצר כשטיפות בענן מתאחדות ונעשות כבדות מספיק כדי לרדת.'
                ]
            }
        },
        practice: [
            { id: 'wc-p1', prompt: 'מה קורה למים בים כשהשמש מחממת אותם?', hint: 'מים שנעשים אדים.', choices: [{ text: 'הם מתאדים ועולים לאוויר', correct: true }, { text: 'הם נעלמים לגמרי', misconception: 'vapor-disappears' }] },
            { id: 'wc-p2', prompt: 'מה נוצר כשאדי מים מתקררים בגובה?', hint: 'מה רואים בשמיים?', choices: [{ text: 'עננים', correct: true }, { text: 'אדי מים נעלמים', misconception: 'vapor-disappears' }] },
            { id: 'wc-p3', prompt: 'מאיפה מגיעים המים לענן?', hint: 'מהאדים שעלו מהים ומהאדמה.', choices: [{ text: 'מאדי המים שעלו מהים ומהאדמה', correct: true }, { text: 'נשאבים ישר מהאדמה דרך זרם', misconception: 'rain-from-clouds-fill' }] },
            { id: 'wc-p4', prompt: 'איך נוצר גשם?', hint: 'טיפות בענן מתאחדות.', choices: [{ text: 'טיפות בענן גדלות ויורדות', correct: true }, { text: 'העננים נופלים לאדמה', misconception: 'rain-from-clouds-fill' }] }
        ],
        test: [
            { id: 'wc-t1', prompt: 'התהליך שבו מים הופכים לאדי מים נקרא:', choices: [{ text: 'אידוי', correct: true }, { text: 'משקעים', misconception: 'vapor-disappears' }] },
            { id: 'wc-t2', prompt: 'התהליך שבו אדי מים מתקררים ויוצרים עננים נקרא:', choices: [{ text: 'עיבוי', correct: true }, { text: 'אידוי', misconception: 'vapor-disappears' }] },
            { id: 'wc-t3', prompt: 'העננים מתמלאים בעיקר ב:', choices: [{ text: 'אדי מים שעלו מהים ומהאדמה', correct: true }, { text: 'מים שנשאבים מהאדמה בזרם ישר', misconception: 'rain-from-clouds-fill' }] }
        ]
    }
];
