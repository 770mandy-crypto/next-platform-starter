// Grade 1 math, drafted as the first full lesson set. Every lesson has
// teaching text, a slide deck, and a quiz whose wrong answers name the
// misconception behind them. Drafted for teacher review before classroom use.

export const GRADE1_CONCEPTS = [
    {
        id: 'math.count-20',
        subject: 'math',
        grades: [1, 1],
        title: 'ספירה עד 20',
        lesson: 'כשסופרים קדימה, כל מספר הוא אחד יותר מהמספר שלפניו. אחרי 14 בא 15.',
        teaching: [
            'כשסופרים קדימה, כל מספר הוא אחד יותר מהמספר שלפניו.',
            'אחרי 14 בא 15, ואחרי 15 בא 16. ספרו לאט עם האצבעות כדי לראות את הרצף.',
            'כשסופרים אחורה, כל מספר הוא אחד פחות: לפני 14 בא 13.'
        ],
        slides: [
            { title: 'ספירה קדימה', bullets: ['כל מספר = המספר שלפניו + 1', 'דוגמה: 14 → 15 → 16'] },
            { title: 'ספירה אחורה', bullets: ['לפני 14 בא 13', 'כל צעד אחורה = פחות 1'] },
            { title: 'תרגול בראש', bullets: ['מה בא אחרי 9? 10', 'מה בא לפני 18? 17'] }
        ],
        misconceptions: {
            'wrong-direction': {
                name: 'מתבלבל בכיוון הספירה',
                explanations: [
                    'אחרי 14 לא בא 13. אחרי המספר בא המספר שגדול ממנו באחד: 15.',
                    'ספרו על האצבעות: 14, ואז עוד אחת: 15. לפני 14 בא 13, אחרי 14 בא 15.'
                ]
            },
            'skips-number': {
                name: 'מדלג על מספר בספירה',
                explanations: [
                    'בין 14 ל-16 יש מספר אחד: 15. אל תדלגו עליו.',
                    'ספרו בקול: 14, 15, 16. כל מספר בא מיד אחרי הקודם.'
                ]
            }
        },
        practice: [
            { id: 'cp-p1', prompt: 'מה בא אחרי 14?', hint: 'ספרו קדימה צעד אחד.', choices: [{ text: '15', correct: true }, { text: '13', misconception: 'wrong-direction' }, { text: '16', misconception: 'skips-number' }] },
            { id: 'cp-p2', prompt: 'מה בא אחרי 7?', hint: 'ספרו קדימה צעד אחד מ-7.', choices: [{ text: '8', correct: true }, { text: '6', misconception: 'wrong-direction' }, { text: '9', misconception: 'skips-number' }] },
            { id: 'cp-p3', prompt: 'מה בא לפני 18?', hint: 'ספרו אחורה צעד אחד מ-18.', choices: [{ text: '17', correct: true }, { text: '19', misconception: 'wrong-direction' }, { text: '16', misconception: 'skips-number' }] },
            { id: 'cp-p4', prompt: 'מה בא אחרי 11?', hint: 'ספרו קדימה צעד אחד מ-11.', choices: [{ text: '12', correct: true }, { text: '10', misconception: 'wrong-direction' }, { text: '13', misconception: 'skips-number' }] }
        ],
        test: [
            { id: 'cp-t1', prompt: 'מה בא אחרי 16?', choices: [{ text: '17', correct: true }, { text: '15', misconception: 'wrong-direction' }, { text: '18', misconception: 'skips-number' }] },
            { id: 'cp-t2', prompt: 'מה בא לפני 10?', choices: [{ text: '9', correct: true }, { text: '11', misconception: 'wrong-direction' }, { text: '8', misconception: 'skips-number' }] },
            { id: 'cp-t3', prompt: 'מה בא אחרי 5?', choices: [{ text: '6', correct: true }, { text: '4', misconception: 'wrong-direction' }, { text: '7', misconception: 'skips-number' }] }
        ]
    },
    {
        id: 'math.compare-20',
        subject: 'math',
        grades: [1, 1],
        title: 'השוואת מספרים עד 20',
        lesson: 'מספר שיש בו עשר ועוד כמה גדול מכל מספר עד 10. 13 גדול מ-9, כי 13 = עשר ועוד 3.',
        teaching: [
            'מספרים עד 10 קטנים ממספרים שיש בהם עשר ועוד כמה, כמו 13.',
            'כשמשווים שני מספרים מעל 10, בודקים קודם את העשרות: למי יש יותר עשרות, הוא הגדול.',
            'אם העשרות שוות, בודקים את האחדות.'
        ],
        slides: [
            { title: 'עשר והלאה', bullets: ['10 ומעלה = עשר ועוד אחדות', '13 = 10 + 3'] },
            { title: 'מי גדול יותר?', bullets: ['קודם בודקים עשרות', 'אם העשרות שוות, בודקים אחדות'] },
            { title: 'תרגול', bullets: ['9 או 13? 13 גדול', '21 או 16? 21 גדול (2 עשרות)'] }
        ],
        misconceptions: {
            'thinks-single-digit-bigger': {
                name: 'חושב שמספר בודד גדול ממספר עם עשר',
                explanations: [
                    '9 הוא פחות מעשר, ו-13 הוא עשר ועוד 3. לכן 13 גדול.',
                    'ספרו מ-9 קדימה: 10, 11, 12, 13. צריך 4 צעדים כדי להגיע ל-13, אז הוא גדול יותר.'
                ]
            },
            'compares-units-only': {
                name: 'משווה רק את ספרת האחדות',
                explanations: [
                    'בין 16 ל-21 העשרות קובעות: ל-21 יש 2 עשרות, ול-16 יש עשרה אחת.',
                    'השוו קודם עשרות: 2 מול 1, לכן 21 גדול. רק כשהעשרות שוות בודקים אחדות.'
                ]
            }
        },
        practice: [
            { id: 'cmp-p1', prompt: 'איזה גדול יותר: 9 או 13?', hint: 'כמה עשרות יש ב-13? ו-9?', choices: [{ text: '13', correct: true }, { text: '9', misconception: 'thinks-single-digit-bigger' }] },
            { id: 'cmp-p2', prompt: 'איזה גדול יותר: 16 או 21?', hint: 'קודם השוו עשרות.', choices: [{ text: '21', correct: true }, { text: '16', misconception: 'compares-units-only' }] },
            { id: 'cmp-p3', prompt: 'איזה גדול יותר: 11 או 20?', hint: 'כמה עשרות יש בכל אחד?', choices: [{ text: '20', correct: true }, { text: '11', misconception: 'compares-units-only' }] },
            { id: 'cmp-p4', prompt: 'איזה גדול יותר: 7 או 12?', hint: 'לאיזה מספר יש עשר?', choices: [{ text: '12', correct: true }, { text: '7', misconception: 'thinks-single-digit-bigger' }] }
        ],
        test: [
            { id: 'cmp-t1', prompt: 'איזה גדול יותר: 8 או 14?', choices: [{ text: '14', correct: true }, { text: '8', misconception: 'thinks-single-digit-bigger' }] },
            { id: 'cmp-t2', prompt: 'איזה גדול יותר: 13 או 21?', choices: [{ text: '21', correct: true }, { text: '13', misconception: 'compares-units-only' }] },
            { id: 'cmp-t3', prompt: 'איזה גדול יותר: 6 או 10?', choices: [{ text: '10', correct: true }, { text: '6', misconception: 'thinks-single-digit-bigger' }] }
        ]
    },
    {
        id: 'math.add-10',
        subject: 'math',
        grades: [1, 1],
        title: 'חיבור עד 10',
        lesson: 'חיבור הוא ספירה קדימה. ב-3 + 4 מתחילים מ-3 וסופרים 4 צעדים קדימה: 4, 5, 6, 7. התוצאה 7.',
        teaching: [
            'חיבור הוא להתחיל מהמספר הראשון ולספור קדימה לפי השני.',
            'אפשר לעזור בתמונה: 3 תפוחים ועוד 4 תפוחים, ביחד יש 7 תפוחים.',
            'בודקים את התשובה: סופרים מחדש את כל הדברים.'
        ],
        slides: [
            { title: 'חיבור הוא איחוד', bullets: ['3 תפוחים + 4 תפוחים', 'ביחד: 7 תפוחים'] },
            { title: 'ספירה מהמספר הראשון', bullets: ['מתחילים ב-3', 'סופרים 4 צעדים: 4, 5, 6, 7'] },
            { title: 'בדיקה', bullets: ['סופרים שוב את הכול', 'אם קיבלנו אותו מספר, התשובה נכונה'] }
        ],
        misconceptions: {
            'off-by-one-count': {
                name: 'סופר צעד אחד פחות או יותר מהנדרש',
                explanations: [
                    'ב-3 + 4 סופרים 4 צעדים מ-3: 3 → 4 (צעד 1), 5 (צעד 2), 6 (צעד 3), 7 (צעד 4).',
                    'ספרו בקול: "3... 4, 5, 6, 7". יש 4 צעדים, והתוצאה 7.'
                ]
            },
            'subtracts-instead': {
                name: 'מחסר במקום לחבר',
                explanations: [
                    'חיבור מוסיף. 3 + 4 גדול מ-4, כי מוסיפים 3 לארבעה.',
                    'אם יש 4 תפוחים ועוד 3, יש יותר מ-4. לכן התשובה חייבת להיות גדולה מ-4.'
                ]
            }
        },
        practice: [
            { id: 'ad-p1', prompt: '3 + 4 = ?', hint: 'התחילו מ-3 וספרו 4 צעדים.', choices: [{ text: '7', correct: true }, { text: '6', misconception: 'off-by-one-count' }, { text: '1', misconception: 'subtracts-instead' }] },
            { id: 'ad-p2', prompt: '2 + 5 = ?', hint: 'התחילו מ-5 וספרו 2 צעדים.', choices: [{ text: '7', correct: true }, { text: '6', misconception: 'off-by-one-count' }, { text: '3', misconception: 'subtracts-instead' }] },
            { id: 'ad-p3', prompt: '6 + 2 = ?', hint: 'התחילו מ-6 וספרו 2 צעדים.', choices: [{ text: '8', correct: true }, { text: '7', misconception: 'off-by-one-count' }, { text: '4', misconception: 'subtracts-instead' }] },
            { id: 'ad-p4', prompt: '5 + 5 = ?', hint: 'חמישה ועוד חמישה.', choices: [{ text: '10', correct: true }, { text: '9', misconception: 'off-by-one-count' }, { text: '0', misconception: 'subtracts-instead' }] }
        ],
        test: [
            { id: 'ad-t1', prompt: '4 + 3 = ?', choices: [{ text: '7', correct: true }, { text: '6', misconception: 'off-by-one-count' }, { text: '1', misconception: 'subtracts-instead' }] },
            { id: 'ad-t2', prompt: '1 + 8 = ?', choices: [{ text: '9', correct: true }, { text: '8', misconception: 'off-by-one-count' }, { text: '7', misconception: 'subtracts-instead' }] },
            { id: 'ad-t3', prompt: '7 + 2 = ?', choices: [{ text: '9', correct: true }, { text: '8', misconception: 'off-by-one-count' }, { text: '5', misconception: 'subtracts-instead' }] }
        ]
    }
];
