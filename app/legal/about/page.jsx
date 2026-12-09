// Landing page for the legal information assistant. Server-rendered, no
// scripts. It explains what the assistant does and does not do, before anyone
// signs up. The sign-in flow itself is at /legal.

export const metadata = {
    title: 'עוזר מידע משפטי - מה זה ומה זה לא'
};

const DOES = [
    'מסביר את הדין הישראלי בשפה פשוטה, בתחומים כלליים כמו שכירות, עבודה, צרכנות ותעבורה.',
    'עוזר להבין איזו שאלה כדאי לשאול, אילו מסמכים כדאי להביא, ואיזה צעד לעשות עכשיו.',
    'מסמן מועדים דחופים, כמו מועד ערעור, ומציין מתי צריך עורך דין.',
    'שואל שאלות הבהרה כשחסרים פרטים, במקום לנחש.'
];

const DOES_NOT = [
    'אינו עורך דין, ואינו נותן ייעוץ משפטי מחייב. אינו מייצג אף אחד מול בית משפט או רשות.',
    'אינו מנבא אם תזכה או תפסיד בהליך.',
    'אינו כותב מסמכים סופיים להגשה. נוסח שמוצע הוא טיוטה לבדיקה של עורך דין.',
    'אינו מבקש מספרי תעודת זהות, סיסמאות או פרטי תשלום.',
    'אינו מסייע בזיוף מסמכים, בהסתרת נכסים או בהטעיית רשות.',
    'אינו מחליף בדיקה של מסמך חתום או של מצב דחוף.'
];

const LIMITS = [
    'עד 30 שאלות ביום לכל משתמש.',
    'השירות דורש הרשמה עם אימייל וסיסמה.',
    'התשובות עלולות לטעות, וחלק מהחוקים והמועדים משתנים. לכן כל החלטה חשובה צריכה בדיקה מול עורך דין או מקור רשמי.',
    'השאלות נשלחות לספק מודל ה-AI כדי לקבל תשובה. השירות לא שומר את השיחות בצד שלו.'
];

export default function LegalAboutPage() {
    return (
        <main dir="rtl" style={styles.page}>
            <p style={styles.badge}>מידע כללי, לא ייעוץ משפטי</p>
            <h1 style={styles.h1}>עוזר מידע משפטי לדין הישראלי</h1>
            <p style={styles.lead}>
                שאלה על שכירות, חוזה, עבודה או קנס? העוזר מסביר את הדין בשפה פשוטה, ועוזר לך להבין מה הצעד הבא.
                הוא לא מחליף עורך דין.
            </p>

            <div style={styles.cta}>
                <a href="/legal" style={styles.button}>להתחיל שיחה</a>
                <a href="/legal/privacy" style={styles.link}>מדיניות הפרטיות</a>
            </div>

            <h2 style={styles.h2}>מה העוזר כן עושה</h2>
            <ul style={styles.list}>
                {DOES.map((item) => (
                    <li key={item}>{item}</li>
                ))}
            </ul>

            <h2 style={styles.h2}>מה העוזר לא עושה</h2>
            <ul style={styles.list}>
                {DOES_NOT.map((item) => (
                    <li key={item}>{item}</li>
                ))}
            </ul>

            <h2 style={styles.h2}>מתי לפנות לעורך דין מיד</h2>
            <p>
                מעצר או חקירה, הליך שכבר נפתח בבית משפט, צו הגנה, פירוק, פיטורים או תביעה בשלב מתקדם, סכום גבוה, או
                מסמך שכבר נחתם ויש בו התחייבות כבדה. במצב של סכנה מיידית, התקשר ל-100 (משטרה) או ל-101 (מד״א).
            </p>

            <h2 style={styles.h2}>מגבלות שחשוב לדעת</h2>
            <ul style={styles.list}>
                {LIMITS.map((item) => (
                    <li key={item}>{item}</li>
                ))}
            </ul>

            <div style={styles.cta}>
                <a href="/legal" style={styles.button}>להתחיל שיחה</a>
            </div>

            <p style={styles.small}>
                מפעיל השירות: [שם המפעיל - למלא]. דף זה הוא טיוטה, ונוסחו טרם נבדק על ידי עורך דין.
            </p>
        </main>
    );
}

const styles = {
    page: { minHeight: '100vh', background: '#0c0c0e', color: '#f2efe8', maxWidth: 760, margin: '0 auto', padding: '32px 16px 48px', fontFamily: 'system-ui, sans-serif', lineHeight: 1.7 },
    badge: { display: 'inline-block', background: '#2a2412', border: '1px solid #d4a64a', borderRadius: 999, padding: '4px 12px', fontSize: 13, margin: 0, color: '#d4a64a' },
    h1: { fontSize: 34, margin: '16px 0 8px', color: '#d4a64a' },
    h2: { fontSize: 20, margin: '28px 0 8px', color: '#d4a64a' },
    lead: { fontSize: 18, color: '#f2efe8' },
    list: { paddingRight: 20, lineHeight: 1.8 },
    small: { fontSize: 13, color: '#a7a29a', marginTop: 32 },
    cta: { display: 'flex', gap: 16, alignItems: 'center', margin: '20px 0' },
    button: { display: 'inline-block', padding: '12px 24px', fontSize: 16, fontWeight: 600, borderRadius: 10, background: 'linear-gradient(90deg, #e7c173, #d4a64a)', color: '#1a1406', textDecoration: 'none' },
    link: { color: '#d4a64a' }
};
