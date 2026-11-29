// Grades 6 and 8 math, drafted for teacher review. Every wrong choice names its
// misconception, and each misconception has explanations for that mistake.

export const MIDDLE_CONCEPTS = [
    {
        id: 'math.ratio-proportion',
        subject: 'math',
        grades: [6, 6],
        title: 'יחס ופרופורציה',
        lesson: 'יחס בין a ל-b הוא a:b. פרופורציה היא שוויון בין שני יחסים, ואפשר לחשב בה ערך חסר בכפל או בחילוק באותו מספר.',
        teaching: [
            'יחס מראה כמה פעמים כמות אחת נכנסת בשנייה. למשל, 2 תפוחים מול 3 תפוחים הוא היחס 2:3.',
            'כדי לפתור פרופורציה, מוצאים את הכפל או החילוק שמחבר בין הכמויות, ועושים אותו בשני הצדדים.',
            'אם 2:3 = x:12, ה-3 הוגדל פי 4 לקבלת 12, ולכן x = 2·4 = 8.'
        ],
        slides: [
            { title: 'מהו יחס', bullets: ['2 : 3 קורא "שניים לשלושה"', 'הסדר חשוב'] },
            { title: 'פרופורציה', bullets: ['2 : 3 = 8 : 12', 'שני היחסים שווים'] },
            { title: 'פתרון', bullets: ['3 · 4 = 12', 'אז גם 2 · 4 = 8'] }
        ],
        misconceptions: {
            'adds-instead-of-scales': {
                name: 'מחבר במקום להכפיל',
                explanations: [
                    'ביחס משנים את שני הצדדים באותו כפל, לא בחיבור. מ-3 ל-12 הכפל הוא פי 4, ולא +9.',
                    'בדקו: אם מוסיפים 9 לשני הצדדים 2 ו-3, מקבלים 11:12, וזה לא שווה ל-2:3.'
                ]
            },
            'swaps-order': {
                name: 'מחליף את סדר הכמויות ביחס',
                explanations: [
                    'היחס a:b מקפיד על הסדר. "2 תפוחים מול 3 תפוחים" אינו אותו דבר כ"3 מול 2".',
                    'כשכותבים פרופורציה, שומרים על אותו סדר בשני היחסים: כמות ראשונה על כמות ראשונה.'
                ]
            }
        },
        practice: [
            { id: 'rp-p1', prompt: 'מה היחס בין 4 בננות ל-6 תפוזים?', hint: 'הסדר: בננות ראשונות.', choices: [{ text: '4:6', correct: true }, { text: '6:4', misconception: 'swaps-order' }] },
            { id: 'rp-p2', prompt: '2 : 5 = x : 20. מה x?', hint: 'איזה כפל הופך 5 ל-20?', choices: [{ text: '8', correct: true }, { text: '22', misconception: 'adds-instead-of-scales' }, { text: '10', misconception: 'swaps-order' }] },
            { id: 'rp-p3', prompt: '3 : 4 = 9 : x. מה x?', hint: 'מ-3 ל-9 הכפל הוא פי 3. מה עושים עם 4?', choices: [{ text: '12', correct: true }, { text: '13', misconception: 'adds-instead-of-scales' }, { text: '36', misconception: 'swaps-order' }] },
            { id: 'rp-p4', prompt: 'מתכון לעוגה: 2 כוסות קמח ו-1 כוס סוכר. לכמה כוסות סוכר צריך ל-6 כוסות קמח?', hint: 'כמה פעמים 2 נכנסת ב-6?', choices: [{ text: '3', correct: true }, { text: '5', misconception: 'adds-instead-of-scales' }] }
        ],
        test: [
            { id: 'rp-t1', prompt: '5 : 2 = x : 10. מה x?', choices: [{ text: '25', correct: true }, { text: '15', misconception: 'adds-instead-of-scales' }, { text: '4', misconception: 'swaps-order' }] },
            { id: 'rp-t2', prompt: '4 : 6 = 10 : x. מה x?', choices: [{ text: '15', correct: true }, { text: '14', misconception: 'adds-instead-of-scales' }, { text: '6.67', misconception: 'swaps-order' }] },
            { id: 'rp-t3', prompt: 'בכיתה יש 12 בנים ו-18 בנות. מה היחס בין בנים לבנות?', choices: [{ text: '2:3', correct: true }, { text: '3:2', misconception: 'swaps-order' }] }
        ]
    },
    {
        id: 'math.pythagoras',
        subject: 'math',
        grades: [8, 8],
        title: 'משפט פיתגורס',
        lesson: 'במשולש ישר זווית, ריבוע היתר שווה לסכום ריבועי הניצבים: c² = a² + b². היתר הוא הצלע מול הזווית הישרה.',
        teaching: [
            'משולש ישר זווית יש בו זווית של 90 מעלות. הצלע הארוכה ביותר, מול הזווית הישרה, נקראת היתר.',
            'לפי פיתגורס, c² = a² + b², כאשר c הוא היתר ו-a, b הם הניצבים.',
            'כדי למצוא ניצב, מחסרים: b² = c² - a². תמיד מחשבים את היתר בצד של החיבור.'
        ],
        slides: [
            { title: 'מי זה היתר', bullets: ['הצלע מול הזווית הישרה', 'תמיד הארוכה ביותר'] },
            { title: 'הנוסחה', bullets: ['c² = a² + b²', 'לא (a + b)²'] },
            { title: 'דוגמה', bullets: ['ניצבים 3 ו-4', 'c² = 9 + 16 = 25, c = 5'] }
        ],
        misconceptions: {
            'adds-lengths-not-squares': {
                name: 'מחבר את האורכים ולא את הריבועים',
                explanations: [
                    'הנוסחה היא על הריבועים: 3² + 4² = 25, ולא (3 + 4)² = 49.',
                    'בדקו: אם היתר הוא 7, הוא היה צריך להיות קצר מהסכום 3 + 4, אבל כאן הוא 5.'
                ]
            },
            'hypotenuse-as-leg': {
                name: 'מציב את היתר כאחד הניצבים',
                explanations: [
                    'היתר הוא הצלע הארוכה ביותר, ולכן הוא מופיע לבד בצד אחד של השוויון.',
                    'אם היתר 5 והניצב 3, הניצב השני הוא √(25 - 9) = 4, לא √(25 + 9).'
                ]
            }
        },
        practice: [
            { id: 'py-p1', prompt: 'ניצבים 3 ו-4. מהו היתר?', hint: 'ריבוע היתר שווה לסכום ריבועי הניצבים.', choices: [{ text: '5', correct: true }, { text: '7', misconception: 'adds-lengths-not-squares' }] },
            { id: 'py-p2', prompt: 'ניצבים 6 ו-8. מהו היתר?', hint: '6² + 8² = ?', choices: [{ text: '10', correct: true }, { text: '14', misconception: 'adds-lengths-not-squares' }] },
            { id: 'py-p3', prompt: 'היתר 13 וניצב 5. מהו הניצב השני?', hint: 'מחסרים את ריבוע הניצב מריבוע היתר.', choices: [{ text: '12', correct: true }, { text: '18', misconception: 'hypotenuse-as-leg' }] },
            { id: 'py-p4', prompt: 'היתר 10 וניצב 6. מהו הניצב השני?', hint: '10² - 6² = ?', choices: [{ text: '8', correct: true }, { text: '4', misconception: 'hypotenuse-as-leg' }] }
        ],
        test: [
            { id: 'py-t1', prompt: 'ניצבים 5 ו-12. מהו היתר?', choices: [{ text: '13', correct: true }, { text: '17', misconception: 'adds-lengths-not-squares' }] },
            { id: 'py-t2', prompt: 'היתר 15 וניצב 9. מהו הניצב השני?', choices: [{ text: '12', correct: true }, { text: '6', misconception: 'hypotenuse-as-leg' }] },
            { id: 'py-t3', prompt: 'ניצבים 8 ו-15. מהו היתר?', choices: [{ text: '17', correct: true }, { text: '23', misconception: 'adds-lengths-not-squares' }] }
        ]
    }
];
