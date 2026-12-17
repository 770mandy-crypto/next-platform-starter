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
    'השאלות נשלחות לספק מודל ה-AI כדי לקבל תשובה. השיחות לא נשמרות, אלא אם הפעלתם בחשבון את שמירת ההיסטוריה.'
];

export default function LegalAboutPage() {
    return (
        <main dir="rtl" style={styles.landing} className="lg-rise">
            <header style={styles.nav}>
                <div style={styles.navBrand}>
                    <span style={styles.navScale}>⚖</span>
                    <span>עוזר מידע משפטי</span>
                </div>
                <nav style={styles.navLinks} aria-label="ניווט">
                    <a href="/legal/privacy" style={styles.navLink}>מדיניות פרטיות</a>
                    <a href="/legal" style={styles.navOutline}>התחברות</a>
                    <a href="/legal" style={styles.navGold} className="lg-btn">התחל עכשיו</a>
                </nav>
            </header>

            <section style={styles.hero}>
                <div style={styles.heroText}>
                    <p style={styles.badge}>מידע כללי, לא ייעוץ משפטי</p>
                    <h1 style={styles.heroTitle}>
                        העוזר המשפטי <span style={styles.gold}>החכם</span> שלך
                    </h1>
                    <p style={styles.heroLead}>
                        הסבר בשפה פשוטה על הדין הישראלי, עזרה בהבנת מסמך שקיבלתם, ודרך לנסח טיוטה. לא מחליף עורך דין,
                        ולא נותן ייעוץ משפטי מחייב.
                    </p>
                    <div style={styles.cta}>
                        <a href="/legal" style={styles.navGold} className="lg-btn">התחל עכשיו</a>
                        <a href="/legal/privacy" style={styles.heroGhost} className="lg-btn">מדיניות פרטיות</a>
                    </div>
                </div>
                <div style={styles.heroArt} aria-hidden="true">⚖</div>
            </section>

            <section style={styles.features}>
                <h2 style={styles.featuresTitle}>מה אפשר לעשות עם העוזר</h2>
                <div style={styles.featureGrid} className="lg-stagger">
                    <div style={styles.featureCard} className="lg-card">
                        <div style={styles.featureIcon}>📖</div>
                        <h3 style={styles.featureName}>הסבר הדין</h3>
                        <p style={styles.featureText}>שכירות, עבודה, צרכנות, תעבורה ועוד, בשפה פשוטה.</p>
                    </div>
                    <div style={styles.featureCard} className="lg-card">
                        <div style={styles.featureIcon}>🔍</div>
                        <h3 style={styles.featureName}>ניתוח מסמך</h3>
                        <p style={styles.featureText}>מסמך טקסט (.txt) או הדבקה, ושאלה עליו. בלי מאגר פסיקה חיצוני.</p>
                    </div>
                    <div style={styles.featureCard} className="lg-card">
                        <div style={styles.featureIcon}>✍️</div>
                        <h3 style={styles.featureName}>טיוטה</h3>
                        <p style={styles.featureText}>נוסח ראשוני למכתב או לפנייה, לבדיקה של עורך דין לפני שימוש.</p>
                    </div>
                    <div style={styles.featureCard} className="lg-card">
                        <div style={styles.featureIcon}>⚠️</div>
                        <h3 style={styles.featureName}>מתי לפנות לעורך דין</h3>
                        <p style={styles.featureText}>מועדים דחופים, סכנה, או מסמך חתום שצריך בדיקה מקצועית.</p>
                    </div>
                </div>
            </section>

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
                <a href="/legal" style={styles.button} className="lg-btn">להתחיל שיחה</a>
            </div>

            <p style={styles.small}>
                מפעיל השירות: [שם המפעיל - למלא]. דף זה הוא טיוטה, ונוסחו טרם נבדק על ידי עורך דין.
            </p>
        </main>
    );
}

const styles = {
    page: { minHeight: '100vh', background: '#0c0c0e', color: '#f2efe8', maxWidth: 760, margin: '0 auto', padding: '32px 16px 48px', fontFamily: 'system-ui, sans-serif', lineHeight: 1.7 },
    landing: { minHeight: '100vh', background: 'radial-gradient(circle at 80% 0%, #1c2433 0%, #0c0c0e 55%)', color: '#f2efe8', fontFamily: 'system-ui, sans-serif', lineHeight: 1.7, padding: '0 16px 48px' },
    nav: { maxWidth: 1100, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, padding: '18px 0', borderBottom: '1px solid #2a2a30' },
    navBrand: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#d4a64a', fontSize: 18 },
    navScale: { fontSize: 22 },
    navLinks: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
    navLink: { color: '#c9c4ba', textDecoration: 'none', fontSize: 15 },
    navOutline: { color: '#f2efe8', textDecoration: 'none', fontSize: 15, padding: '8px 16px', borderRadius: 10, border: '1px solid #3a3a42' },
    navGold: { display: 'inline-block', color: '#1a1406', textDecoration: 'none', fontSize: 15, fontWeight: 700, padding: '10px 20px', borderRadius: 10, background: 'linear-gradient(90deg, #e7c173, #d4a64a)' },
    hero: { maxWidth: 1100, margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 32, padding: '56px 0 40px' },
    heroText: { flex: '1 1 380px', maxWidth: 560 },
    heroTitle: { fontSize: 44, lineHeight: 1.25, margin: '16px 0', color: '#f2efe8' },
    gold: { color: '#d4a64a' },
    heroLead: { fontSize: 18, color: '#c9c4ba' },
    heroGhost: { display: 'inline-block', color: '#f2efe8', textDecoration: 'none', fontSize: 15, padding: '10px 20px', borderRadius: 10, border: '1px solid #3a3a42' },
    heroArt: { flex: '0 1 260px', fontSize: 180, color: '#d4a64a', textAlign: 'center', opacity: 0.85, lineHeight: 1 },
    features: { maxWidth: 1100, margin: '0 auto', padding: '24px 0' },
    featuresTitle: { fontSize: 24, color: '#d4a64a', textAlign: 'center', margin: '0 0 20px' },
    featureGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 },
    featureCard: { background: 'rgba(23,23,27,0.9)', border: '1px solid #3a3020', borderRadius: 16, padding: 20 },
    featureIcon: { fontSize: 28, marginBottom: 8 },
    featureName: { fontSize: 18, color: '#f2efe8', margin: '0 0 6px' },
    featureText: { fontSize: 14, color: '#a7a29a', margin: 0 },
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
