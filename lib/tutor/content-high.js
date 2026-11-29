// Grade 9-10 math, drafted for teacher review. Same shape as the other content:
// every wrong choice names its misconception, and each misconception has
// explanations written for that mistake.

export const HIGH_CONCEPTS = [
    {
        id: 'math.linear-equation',
        subject: 'math',
        grades: [9, 9],
        title: 'פתרון משוואה ליניארית',
        lesson: 'כדי לבודד את x מעבירים איברים בזהירות (מחליפים סימן) ומבטלים פעולות בסדר הפוך: קודם חיבור וחיסור, אחר כך כפל וחילוק.',
        teaching: [
            'המטרה היא לבודד את x בצד אחד של השוויון. כל פעולה שמבצעים בצד אחד צריכה להתבצע גם בצד השני.',
            'מעבירים איבר לצד השני מחליפים את הסימן שלו: +3 הופך ל-3, ו-3 הופך ל+3.',
            'מבטלים את הפעולות בסדר הפוך: קודם מבטלים חיבור או חיסור, ואחר כך כפל או חילוק.'
        ],
        slides: [
            { title: 'הרעיון', bullets: ['שומרים על שוויון: מה שעושים לצד אחד, עושים גם לשני', 'המטרה: x לבד'] },
            { title: 'מעבירים איבר', bullets: ['+3 בצד אחד → -3 בצד השני', 'כפל בצד אחד → חילוק בצד השני'] },
            { title: 'סדר הביטולים', bullets: ['2x + 3 = 11', '2x = 8 (מחסרים 3), x = 4 (מחלקים ב-2)'] }
        ],
        misconceptions: {
            'moves-without-sign': {
                name: 'מעביר איבר בלי להחליף את הסימן',
                explanations: [
                    'כשמעבירים +3 לצד השני הופך ל-3. בדקו: 2x + 3 = 11 → 2x = 11 - 3 = 8, ולא 11 + 3.',
                    'הציבו את התוצאה בחזרה: אם x = 7, אז 2·7 + 3 = 17, לא 11. הסימן הופך כשעוברים צד.'
                ]
            },
            'forgets-to-undo': {
                name: 'שוכח לבטל את הפעולה על x',
                explanations: [
                    'אחרי שמבודדים את האיבר עם x, צריך לבטל גם את המקדם או את החלוקה. אם 2x = 8, x אינו 8 אלא 4.',
                    'בדקו בהצבה: אם x = 8 אז 2·8 = 16, לא 8. התוצאה צריכה לקיים את המשוואה המקורית.'
                ]
            },
            'distributes-partially': {
                name: 'מכפיל רק את האיבר הראשון בתוך הסוגריים',
                explanations: [
                    '4(x - 2) אומר ארבע פעמים כל מה שבסוגריים: 4x - 8, לא 4x - 2.',
                    'אם מכפילים רק את x: 4x - 2 = 12 → 4x = 14, וזה שונה מהתשובה הנכונה. פותחים את הסוגריים בשלמותם.'
                ]
            }
        },
        practice: [
            { id: 'le-p1', prompt: 'פתרו: 2x + 3 = 11', hint: 'מה מעבירים קודם: את ה-3 או את ה-2?', choices: [{ text: 'x = 4', correct: true }, { text: 'x = 7', misconception: 'moves-without-sign' }, { text: 'x = 8', misconception: 'forgets-to-undo' }] },
            { id: 'le-p2', prompt: 'פתרו: 3x - 4 = 8', hint: 'מעבירים את ה-4 לצד השני בסימן הפוך.', choices: [{ text: 'x = 4', correct: true }, { text: 'x = 4/3', misconception: 'moves-without-sign' }, { text: 'x = 12', misconception: 'forgets-to-undo' }] },
            { id: 'le-p3', prompt: 'פתרו: x/2 + 1 = 4', hint: 'ביטלו את ה-1 ואז את החלוקה ב-2.', choices: [{ text: 'x = 6', correct: true }, { text: 'x = 3', misconception: 'forgets-to-undo' }] },
            { id: 'le-p4', prompt: 'פתרו: 4(x - 2) = 12', hint: 'פתחו את הסוגריים לפני שמבודדים.', choices: [{ text: 'x = 5', correct: true }, { text: 'x = 3.5', misconception: 'distributes-partially' }] }
        ],
        test: [
            { id: 'le-t1', prompt: 'פתרו: 5x + 2 = 17', choices: [{ text: 'x = 3', correct: true }, { text: 'x = 3.8', misconception: 'moves-without-sign' }, { text: 'x = 15', misconception: 'forgets-to-undo' }] },
            { id: 'le-t2', prompt: 'פתרו: 6 - 2x = 10', choices: [{ text: 'x = -2', correct: true }, { text: 'x = -8', misconception: 'moves-without-sign' }, { text: 'x = -4', misconception: 'forgets-to-undo' }] },
            { id: 'le-t3', prompt: 'פתרו: 3(x + 1) = 15', choices: [{ text: 'x = 4', correct: true }, { text: 'x = 14/3', misconception: 'distributes-partially' }, { text: 'x = 5', misconception: 'forgets-to-undo' }] }
        ]
    },
    {
        id: 'math.exponent-rules',
        subject: 'math',
        grades: [9, 10],
        title: 'חוקי חזקות',
        lesson: 'בכפל חזקות עם אותו בסיס מחברים את המעריכים. בחילוק מחסרים. בחזקה של חזקה מכפילים. כל מספר בחזקת 0 שווה 1.',
        teaching: [
            'a^m · a^n = a^(m+n): כשמכפילים חזקות עם אותו בסיס, המעריכים מתחברים.',
            'a^m ÷ a^n = a^(m-n): בחילוק המעריכים מתחסרים.',
            '(a^m)^n = a^(m·n): חזקה של חזקה מכפילה את המעריכים. וגם a^0 = 1 לכל a שונה מ-0.'
        ],
        slides: [
            { title: 'כפל חזקות', bullets: ['2³ · 2² = 2³⁺² = 2⁵', 'אותו בסיס → מחברים מעריכים'] },
            { title: 'חילוק ו-חזקה של חזקה', bullets: ['3⁴ ÷ 3² = 3²', '(3²)³ = 3⁶'] },
            { title: 'מקרה מיוחד', bullets: ['5⁰ = 1', 'אל תבלבלו: 0 כמעריך ו-0 כתוצאה'] }
        ],
        misconceptions: {
            'multiplies-exponents': {
                name: 'מכפיל מעריכים במקום לחבר',
                explanations: [
                    'ב-2³ · 2² מחברים את המעריכים: 3 + 2 = 5, ולא 3 · 2. התוצאה 2⁵ = 32.',
                    'כפל של שתי חזקות עם אותו בסיס זה כמו לספור: יש 3 כפולים של 2 ועוד 2 כפולים, ביחד 5.'
                ]
            },
            'adds-exponents': {
                name: 'מחבר מעריכים כשצריך לחסר או להכפיל',
                explanations: [
                    'בחילוק מחסרים מעריכים: 3⁴ ÷ 3² = 3⁴⁻² = 3². בחזקה של חזקה מכפילים: (2³)² = 2⁶.',
                    'בדקו עם מספרים קטנים: 2³ ÷ 2² = 8 ÷ 4 = 2, שהוא 2¹, ולא 2⁵.'
                ]
            },
            'adds-bases': {
                name: 'מחבר את הבסיסים',
                explanations: [
                    'הבסיס נשאר אותו בסיס. 2³ · 2² אינו 4⁵, כי 2³ = 8 ו-2² = 4, ומכפלתם 32 = 2⁵.',
                    'חזקה היא כפל חוזר של אותו מספר. אפשר לכתוב את זה במפורש לפני שמחשבים.'
                ]
            },
            'zero-exponent': {
                name: 'חושב ש-a⁰ = 0',
                explanations: [
                    'a⁰ = 1 לכל a שונה מ-0. למשל 2³ ÷ 2³ = 1, ומצד שני לפי חוק החילוק זה 2⁰.',
                    'חזקה 0 אומרת "לא כופלים את המספר באף פעם", כלומר נשארים עם 1.'
                ]
            }
        },
        practice: [
            { id: 'ex-p1', prompt: '2³ · 2² = ?', hint: 'הבסיס זהה. מה קורה למעריכים?', choices: [{ text: '2^5', correct: true }, { text: '2^6', misconception: 'multiplies-exponents' }, { text: '4^5', misconception: 'adds-bases' }] },
            { id: 'ex-p2', prompt: '3^4 ÷ 3^2 = ?', hint: 'בחילוק מחסרים מעריכים.', choices: [{ text: '3^2', correct: true }, { text: '3^6', misconception: 'adds-exponents' }, { text: '3^8', misconception: 'multiplies-exponents' }] },
            { id: 'ex-p3', prompt: '(2^3)^2 = ?', hint: 'חזקה של חזקה: מה עושים למעריכים?', choices: [{ text: '2^6', correct: true }, { text: '2^5', misconception: 'adds-exponents' }, { text: '4^6', misconception: 'adds-bases' }] },
            { id: 'ex-p4', prompt: '5^0 = ?', hint: 'כל מספר בחזקת 0.', choices: [{ text: '1', correct: true }, { text: '0', misconception: 'zero-exponent' }, { text: '5', misconception: 'adds-exponents' }] }
        ],
        test: [
            { id: 'ex-t1', prompt: '2^4 · 2^3 = ?', choices: [{ text: '2^7', correct: true }, { text: '2^12', misconception: 'multiplies-exponents' }, { text: '4^7', misconception: 'adds-bases' }] },
            { id: 'ex-t2', prompt: '(3^2)^3 = ?', choices: [{ text: '3^6', correct: true }, { text: '3^5', misconception: 'adds-exponents' }, { text: '9^6', misconception: 'adds-bases' }] },
            { id: 'ex-t3', prompt: '7^5 ÷ 7^2 = ?', choices: [{ text: '7^3', correct: true }, { text: '7^7', misconception: 'adds-exponents' }, { text: '7^10', misconception: 'multiplies-exponents' }] }
        ]
    }
];
