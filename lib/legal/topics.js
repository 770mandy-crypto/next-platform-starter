// Topic map for the legal assistant: which areas it covers, the main statutes
// it should name, and the concepts it should explain. Statute names are listed
// only where they are well known; section numbers are NOT listed here, because
// they must be checked against the official text (Nevo / Takdin) by an attorney.
//
// `verified: false` means the entry has not yet been checked by an attorney.
// The assistant may name the topic and the statute, but must not quote sections.

export const LEGAL_TOPICS = [
    {
        id: 'lease',
        title: 'שכירות ודיור',
        statutes: ['חוק השכירות והשאילה, התשל״א-1971'],
        concepts: ['פיקדון ותקרתו', 'דירה מוגנת ותנאי הגנה', 'פינוי והליך משפטי נדרש', 'הודעה מוקדמת לסיום חוזה', 'תיקוני דירה ואחריות'],
        urgentSignals: ['מכתב פינוי', 'נעילת דירה בלי צו', 'איום בפינוי'],
        verified: false
    },
    {
        id: 'employment',
        title: 'עבודה ושכר',
        statutes: ['חוק שוויון הזדמנויות בעבודה, התשמ״ח-1988', 'חוק הודעה לעובד (תנאי עבודה), התשס״ב-2002'],
        concepts: ['פיטורים והודעה מוקדמת', 'פיצויי פיטורים', 'שכר מינימום ושעות נוספות', 'ימי מחלה וחופשה', 'הפליה והטרדה', 'הריון ופיטורים'],
        urgentSignals: ['פיטורים בהריון', 'אי תשלום שכר במשך חודשים'],
        verified: false
    },
    {
        id: 'consumer',
        title: 'צרכנות',
        statutes: ['חוק הגנת הצרכן, התשמ״א-1981'],
        concepts: ['ביטול עסקה והחזר כספי', 'מוצר פגום ואחריות', 'דמי ביטול', 'חיוב שלא הוזמן', 'מכירה מרחוק'],
        urgentSignals: [],
        verified: false
    },
    {
        id: 'contracts',
        title: 'חוזים',
        statutes: ['חוק החוזים (חלק כללי), התשל״ג-1973', 'חוק החוזים (תרופות בשל הפרת חוזה), התשל״א-1970'],
        concepts: ['תוקף חוזה בעל פה', 'טעות, הטעיה ולחץ', 'פיצוי מוסכם', 'הפרת חוזה ותרופות', 'חוזה אחיד'],
        urgentSignals: [],
        verified: false
    },
    {
        id: 'traffic',
        title: 'תעבורה',
        statutes: ['פקודת התעבורה [נוסח חדש]'],
        concepts: ['מועד הגשת ערר או ערעור על דו״ח', 'נקודות ושלילת רישיון', 'מצלמות מהירות'],
        urgentSignals: ['מועד ערר על דו״ח', 'נהיגה תחת השפעה', 'פגיעה ונהג שנמלט'],
        verified: false
    },
    {
        id: 'family',
        title: 'משפחה',
        statutes: ['חוק לשיפור הסדרי הדין בתביעות ממון בין בני זוג', 'חוק הכשרות המשפטית והאפוטרופסות, התשכ״ב-1962'],
        concepts: ['מזונות ילדים', 'משמורת והסדרי ראייה', 'הסכם ממון', 'הליך גירושין בהסכמה', 'סמכות בית הדין הרבני לעומת בית המשפט לענייני משפחה'],
        urgentSignals: ['איום של בן הזוג', 'מניעת הסדרי ראייה'],
        verified: false
    },
    {
        id: 'inheritance',
        title: 'ירושה',
        statutes: ['חוק הירושה, התשכ״ה-1965'],
        concepts: ['ירושה על פי דין כשאין צוואה', 'צוואה ותקפותה', 'צו ירושה וצו קיום צוואה', 'חובות המנוח'],
        urgentSignals: [],
        verified: false
    },
    {
        id: 'criminal',
        title: 'פלילי (בהסבר כללי בלבד)',
        statutes: ['חוק סדר הדין הפלילי [נוסח משולב]'],
        concepts: ['זכות השתיקה', 'זכות להיוועץ בעורך דין', 'מעצר עד תום ההליכים', 'צו הגנה'],
        urgentSignals: ['חקירה במשטרה', 'מעצר', 'איום בפגיעה'],
        verified: false
    },
    {
        id: 'privacy',
        title: 'פרטיות',
        statutes: ['חוק הגנת הפרטיות, התשמ״א-1981'],
        concepts: ['זכות עיון במידע על עצמך', 'תיקון מידע', 'דיוור ישיר והסכמה'],
        urgentSignals: [],
        verified: false
    },
    {
        id: 'tax',
        title: 'מס',
        statutes: ['פקודת מס הכנסה [נוסח חדש]'],
        concepts: ['חובת הגשת דוח שנתי', 'שומה והגשת השגה וערר', 'זיכוי ממס והחזרים'],
        urgentSignals: ['שומה שמחייבת תשלום', 'מועד השגה'],
        verified: false
    },
    {
        id: 'debt',
        title: 'חובות וגבייה',
        statutes: ['חוק ההוצאה לפועל, התשכ״ז-1967', 'חוק הגבלת התיישנות, התשי״ח-1958'],
        concepts: ['צו תשלום והזמנה לדין', 'עיקול משכורת', 'התיישנות חוב', 'הסדר חוב ופשיטת רגל'],
        urgentSignals: ['צו תשלום', 'עיקול חשבון'],
        verified: false
    }
];

export function topicById(id) {
    return LEGAL_TOPICS.find((t) => t.id === id) ?? null;
}

// The part of the topic map the assistant sees, as plain text for the prompt.
// Unverified entries are labelled, so the model treats them as hints to check.
export function topicsForPrompt() {
    return LEGAL_TOPICS.map((t) => {
        const label = t.verified ? '' : ' (טרם אומת על ידי עורך דין)';
        return `- ${t.title}${label}: חוקים מרכזיים: ${t.statutes.join('; ')}. מושגים: ${t.concepts.join(', ')}.`;
    }).join('\n');
}

// Where the assistant should point people to check the law. These are the
// general sites, not links to specific sections: a link to a section needs
// checking, and an attorney adds it once verified.
export const LEGAL_SOURCES = [
    { name: 'נבו', url: 'https://www.nevo.co.il' },
    { name: 'תקדין', url: 'https://www.takdin.co.il' },
    { name: 'אתר הממשלה', url: 'https://www.gov.il' }
];

export function sourcesForPrompt() {
    return LEGAL_SOURCES.map((s) => `${s.name} (${s.url})`).join(', ');
}
