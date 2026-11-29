// Elementary and middle-school concepts (grades 2-5). Same shape as content.js:
// every wrong choice names its misconception, and each misconception has
// explanations written for that mistake.

export const ELEMENTARY_CONCEPTS = [
    {
        id: 'math.add-carry',
        subject: 'math',
        grades: [2, 3],
        title: 'חיבור עם העברה (נשיאה)',
        lesson: 'מחברים אחדות עם אחדות ועשרות עם עשרות. כשסכום האחדות גדול מ-9, כותבים את האחדות ומעבירים עשרה אחת לעמודת העשרות. 38+15: 8+5=13, כותבים 3 ומעבירים 1, ואז 3+1+1=5 עשרות. התוצאה 53.',
        misconceptions: {
            'ignores-carry': {
                name: 'שוכח להעביר את העשרה לעמודת העשרות',
                explanations: [
                    'ב-38+15 סכום האחדות הוא 13, כלומר עשרה אחת ו-3 אחדות. העשרה עוברת לעמודת העשרות: 3+1+1 = 5 עשרות, והתוצאה 53.',
                    'חשבו את 38+15 בדרך אחרת: 38+2 = 40, ואז 40+13 = 53.'
                ]
            },
            'sums-all-digits': {
                name: 'מחבר את כל הספרות יחד',
                explanations: [
                    'מחברים עמודה עמודה: אחדות עם אחדות ועשרות עם עשרות. 3+8+1+5 הוא לא החיבור הנכון.',
                    'ב-38+15 יש 4 עשרות ו-13 אחדות. ה-13 אחדות הן עוד עשרה ו-3 אחדות, ביחד 53.'
                ]
            }
        },
        practice: [
            { id: 'ac-p1', prompt: '38 + 15 = ?', hint: 'מה סכום האחדות? האם הוא גדול מ-9?', choices: [{ text: '53', correct: true }, { text: '43', misconception: 'ignores-carry' }, { text: '17', misconception: 'sums-all-digits' }] },
            { id: 'ac-p2', prompt: '27 + 36 = ?', hint: 'סכום האחדות 7+6 גדול מ-9.', choices: [{ text: '63', correct: true }, { text: '53', misconception: 'ignores-carry' }, { text: '18', misconception: 'sums-all-digits' }] },
            { id: 'ac-p3', prompt: '49 + 25 = ?', hint: 'כתבו את האחדות ואל תשכחו את העשרה.', choices: [{ text: '74', correct: true }, { text: '64', misconception: 'ignores-carry' }, { text: '20', misconception: 'sums-all-digits' }] },
            { id: 'ac-p4', prompt: '16 + 48 = ?', hint: 'מה סכום האחדות של 6 ו-8?', choices: [{ text: '64', correct: true }, { text: '54', misconception: 'ignores-carry' }, { text: '19', misconception: 'sums-all-digits' }] }
        ],
        test: [
            { id: 'ac-t1', prompt: '26 + 17 = ?', choices: [{ text: '43', correct: true }, { text: '33', misconception: 'ignores-carry' }, { text: '16', misconception: 'sums-all-digits' }] },
            { id: 'ac-t2', prompt: '35 + 47 = ?', choices: [{ text: '82', correct: true }, { text: '72', misconception: 'ignores-carry' }, { text: '19', misconception: 'sums-all-digits' }] },
            { id: 'ac-t3', prompt: '58 + 36 = ?', choices: [{ text: '94', correct: true }, { text: '84', misconception: 'ignores-carry' }, { text: '22', misconception: 'sums-all-digits' }] }
        ]
    },
    {
        id: 'math.multiplication-meaning',
        subject: 'math',
        grades: [3, 4],
        title: 'משמעות הכפל: קבוצות שוות',
        lesson: '4×3 פירושו ארבע קבוצות של שלושה: 3+3+3+3 = 12. כפל הוא חיבור חוזר של קבוצות שוות. המספר הראשון הוא מספר הקבוצות, והשני הוא כמה יש בכל קבוצה.',
        misconceptions: {
            'adds-instead-of-multiplies': {
                name: 'מחבר במקום להכפיל',
                explanations: [
                    '4×3 זה לא 4+3. זה ארבע קבוצות של שלוש: 3+3+3+3 = 12.',
                    'בנו 4 שורות של 3 כוכבים בכל שורה. כמה כוכבים יש בסך הכול? 12.'
                ]
            },
            'counts-groups-only': {
                name: 'סופר את מספר הקבוצות בלבד',
                explanations: [
                    'הקבוצות הן 4, אבל השאלה שואלת כמה יש בסך הכול. בכל קבוצה יש 3.',
                    'אם יש 4 שקיות עם 3 תפוחים בכל אחת, כמה תפוחים יש בסך הכול?'
                ]
            }
        },
        practice: [
            { id: 'mu-p1', prompt: '3×5 = ?', hint: 'כמה קבוצות, ובכל קבוצה כמה?', choices: [{ text: '15', correct: true }, { text: '8', misconception: 'adds-instead-of-multiplies' }, { text: '3', misconception: 'counts-groups-only' }] },
            { id: 'mu-p2', prompt: '6×2 = ?', hint: 'שישה קבוצות של שניים, או שתי קבוצות של שישה?', choices: [{ text: '12', correct: true }, { text: '8', misconception: 'adds-instead-of-multiplies' }, { text: '6', misconception: 'counts-groups-only' }] },
            { id: 'mu-p3', prompt: '4×4 = ?', hint: 'ארבע שורות של ארבעה.', choices: [{ text: '16', correct: true }, { text: '8', misconception: 'adds-instead-of-multiplies' }, { text: '4', misconception: 'counts-groups-only' }] },
            { id: 'mu-p4', prompt: '2×7 = ?', hint: 'שתי קבוצות של שבעה.', choices: [{ text: '14', correct: true }, { text: '9', misconception: 'adds-instead-of-multiplies' }, { text: '2', misconception: 'counts-groups-only' }] }
        ],
        test: [
            { id: 'mu-t1', prompt: '5×3 = ?', choices: [{ text: '15', correct: true }, { text: '8', misconception: 'adds-instead-of-multiplies' }, { text: '5', misconception: 'counts-groups-only' }] },
            { id: 'mu-t2', prompt: '3×6 = ?', choices: [{ text: '18', correct: true }, { text: '9', misconception: 'adds-instead-of-multiplies' }, { text: '3', misconception: 'counts-groups-only' }] },
            { id: 'mu-t3', prompt: '7×2 = ?', choices: [{ text: '14', correct: true }, { text: '9', misconception: 'adds-instead-of-multiplies' }, { text: '7', misconception: 'counts-groups-only' }] }
        ]
    },
    {
        id: 'math.bigger-fraction',
        subject: 'math',
        grades: [3, 4],
        title: 'השוואת שברי יחידה',
        lesson: 'בשבר יחידה (מונה 1), ככל שהמכנה גדול יותר, החלק קטן יותר: השלם מחולק למספר רב יותר של חתיכות. 1/2 של פיצה גדול מ-1/4 שלה.',
        misconceptions: {
            'bigger-denominator-bigger': {
                name: 'חושב שמכנה גדול יותר פירושו שבר גדול יותר',
                explanations: [
                    '1/5 מחלקים שלם ל-5 חלקים, ו-1/3 מחלקים ל-3 חלקים. כשהשלם מחולק למספר גדול יותר של חלקים, כל חלק קטן יותר.',
                    'חצי פיצה גדול מרבע פיצה. מכנה 2 לעומת 4: ככל שהמכנה גדול, החתיכה קטנה.'
                ]
            },
            'thinks-same-numerator-equal': {
                name: 'חושב ששברים עם אותו מונה שווים',
                explanations: [
                    'לשני השברים מונה 1, אבל המכנים שונים. שלם שחולק ל-3 אינו אותו דבר כשלם שחולק ל-5.',
                    'דמיינו שתי פיצות: האחת חתוכה לשלוש, והשנייה לחמש. לאיזו חתיכה הייתם רוצים?'
                ]
            }
        },
        practice: [
            { id: 'bf-p1', prompt: 'איזה גדול יותר: 1/3 או 1/5?', hint: 'איזו חתיכה גדולה יותר, של פיצה שחולקה לשלוש או לחמש?', choices: [{ text: '1/3', correct: true }, { text: '1/5', misconception: 'bigger-denominator-bigger' }, { text: 'שווים', misconception: 'thinks-same-numerator-equal' }] },
            { id: 'bf-p2', prompt: 'איזה גדול יותר: 1/2 או 1/8?', hint: 'חצי פיצה לעומת שמינית.', choices: [{ text: '1/2', correct: true }, { text: '1/8', misconception: 'bigger-denominator-bigger' }, { text: 'שווים', misconception: 'thinks-same-numerator-equal' }] },
            { id: 'bf-p3', prompt: 'איזה גדול יותר: 1/6 או 1/4?', hint: 'ככל שהמכנה גדול יותר, החלק קטן יותר.', choices: [{ text: '1/4', correct: true }, { text: '1/6', misconception: 'bigger-denominator-bigger' }, { text: 'שווים', misconception: 'thinks-same-numerator-equal' }] },
            { id: 'bf-p4', prompt: 'איזה גדול יותר: 1/7 או 1/4?', hint: 'רבע פיצה לעומת שביעית.', choices: [{ text: '1/4', correct: true }, { text: '1/7', misconception: 'bigger-denominator-bigger' }, { text: 'שווים', misconception: 'thinks-same-numerator-equal' }] }
        ],
        test: [
            { id: 'bf-t1', prompt: 'איזה גדול יותר: 1/9 או 1/4?', choices: [{ text: '1/4', correct: true }, { text: '1/9', misconception: 'bigger-denominator-bigger' }, { text: 'שווים', misconception: 'thinks-same-numerator-equal' }] },
            { id: 'bf-t2', prompt: 'איזה גדול יותר: 1/3 או 1/10?', choices: [{ text: '1/3', correct: true }, { text: '1/10', misconception: 'bigger-denominator-bigger' }, { text: 'שווים', misconception: 'thinks-same-numerator-equal' }] },
            { id: 'bf-t3', prompt: 'איזה גדול יותר: 1/8 או 1/5?', choices: [{ text: '1/5', correct: true }, { text: '1/8', misconception: 'bigger-denominator-bigger' }, { text: 'שווים', misconception: 'thinks-same-numerator-equal' }] }
        ]
    },
    {
        id: 'math.area-perimeter',
        subject: 'math',
        grades: [4, 5],
        title: 'שטח והיקף של מלבן',
        lesson: 'שטח מודד כמה מקום יש בתוך הצורה: אורך כפול רוחב. היקף מודד את אורך הקו שמסביב: סכום כל ארבע הצלעות. במלבן 3×5 השטח 15 וההיקף 16.',
        misconceptions: {
            'confuses-area-perimeter': {
                name: 'מבלבל בין שטח להיקף',
                explanations: [
                    'שטח הוא כמה ריבועים קטנים נכנסים בפנים. היקף הוא אורך הקו שמסביב. במלבן 3×5 יש 15 ריבועים בפנים, והולכים 16 צעדים סביבו.',
                    'דמיינו גינה: הגדר שמסביבה היא ההיקף, והדשא שבתוכה הוא השטח. שניהם מספרים שונים.'
                ]
            },
            'adds-two-sides-for-perimeter': {
                name: 'מחשב את ההיקף מסכום שתי צלעות בלבד',
                explanations: [
                    'היקף דורש את כל ארבע הצלעות: 3+5+3+5 = 16, ולא 3+5 = 8.',
                    'הליכה סביב המלבן עוברת בשתי הצלעות הארוכות ובשתי הקצרות.'
                ]
            }
        },
        practice: [
            { id: 'ap-p1', prompt: 'מלבן 2×6. מה השטח?', hint: 'שטח = אורך כפול רוחב.', choices: [{ text: '12', correct: true }, { text: '16', misconception: 'confuses-area-perimeter' }, { text: '8', misconception: 'adds-two-sides-for-perimeter' }] },
            { id: 'ap-p2', prompt: 'מלבן 3×7. מה ההיקף?', hint: 'סכמו את ארבע הצלעות.', choices: [{ text: '20', correct: true }, { text: '21', misconception: 'confuses-area-perimeter' }, { text: '10', misconception: 'adds-two-sides-for-perimeter' }] },
            { id: 'ap-p3', prompt: 'מלבן 5×2. מה השטח?', hint: 'כמה ריבועים נכנסים בפנים?', choices: [{ text: '10', correct: true }, { text: '14', misconception: 'confuses-area-perimeter' }, { text: '7', misconception: 'adds-two-sides-for-perimeter' }] },
            { id: 'ap-p4', prompt: 'מלבן 6×4. מה השטח?', hint: 'שטח = אורך כפול רוחב.', choices: [{ text: '24', correct: true }, { text: '20', misconception: 'confuses-area-perimeter' }, { text: '10', misconception: 'adds-two-sides-for-perimeter' }] }
        ],
        test: [
            { id: 'ap-t1', prompt: 'מלבן 4×9. מה השטח?', choices: [{ text: '36', correct: true }, { text: '26', misconception: 'confuses-area-perimeter' }, { text: '13', misconception: 'adds-two-sides-for-perimeter' }] },
            { id: 'ap-t2', prompt: 'מלבן 2×8. מה ההיקף?', choices: [{ text: '20', correct: true }, { text: '16', misconception: 'confuses-area-perimeter' }, { text: '10', misconception: 'adds-two-sides-for-perimeter' }] },
            { id: 'ap-t3', prompt: 'מלבן 3×5. מה השטח?', choices: [{ text: '15', correct: true }, { text: '16', misconception: 'confuses-area-perimeter' }, { text: '8', misconception: 'adds-two-sides-for-perimeter' }] }
        ]
    }
];
