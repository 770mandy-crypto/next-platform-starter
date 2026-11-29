// The curriculum map: grade -> subject -> units -> lessons. A lesson is a
// concept id. Grades 1-12 are all present; a subject with no curated units yet
// shows the AI lesson generator instead of an empty page.

export const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);
export const SUBJECTS = [
    { id: 'math', label: 'מתמטיקה' },
    { id: 'hebrew', label: 'עברית' },
    { id: 'english', label: 'אנגלית' },
    { id: 'science', label: 'מדעים' }
];

const unit = (id, title, concepts) => ({ id, title, concepts });

const CURATED = [
    { grade: 5, subject: 'english', units: [unit('g5-eng-compare', 'Comparatives', ['english.comparatives'])] },
    { grade: 6, subject: 'english', units: [unit('g6-eng-compare', 'Comparatives', ['english.comparatives'])] },
    { grade: 7, subject: 'math', units: [unit('g7-math-percent', 'אחוזים', ['math.percent-of-number'])] },
    { grade: 4, subject: 'science', units: [unit('g4-sci-states', 'מצבי צבירה', ['science.states-of-matter'])] },
    { grade: 5, subject: 'science', units: [unit('g5-sci-states', 'מצבי צבירה', ['science.states-of-matter']), unit('g5-sci-water', 'מעגל המים', ['science.water-cycle'])] },
    { grade: 6, subject: 'science', units: [unit('g6-sci-water', 'מעגל המים', ['science.water-cycle'])] },
    { grade: 1, subject: 'hebrew', units: [unit('g1-heb-gender', 'זכר, נקבה ורבים', ['hebrew.gender-plural'])] },
    { grade: 2, subject: 'hebrew', units: [unit('g2-heb-gender', 'זכר, נקבה ורבים', ['hebrew.gender-plural'])] },
    { grade: 2, subject: 'english', units: [unit('g2-eng-plural', 'Plural nouns', ['english.plural-nouns'])] },
    { grade: 3, subject: 'english', units: [unit('g3-eng-plural', 'Plural nouns', ['english.plural-nouns']), unit('g3-eng-verbs', 'Present simple', ['english.third-person-s'])] },
    { grade: 4, subject: 'english', units: [unit('g4-eng-verbs', 'Present simple', ['english.third-person-s'])] },
    { grade: 1, subject: 'math', units: [unit('g1-math-20', 'מספרים עד 20', ['math.count-20', 'math.compare-20', 'math.add-10'])] },
    { grade: 2, subject: 'math', units: [unit('g2-math-100', 'עשרות ואחדות', ['math.place-value']), unit('g2-math-carry', 'חיבור עם העברה', ['math.add-carry'])] },
    { grade: 3, subject: 'math', units: [unit('g3-math-mult', 'כפל: קבוצות שוות', ['math.multiplication-meaning']), unit('g3-math-frac', 'שברי יחידה', ['math.bigger-fraction'])] },
    { grade: 4, subject: 'math', units: [unit('g4-math-area', 'שטח והיקף', ['math.area-perimeter']), unit('g4-math-frac', 'שברי יחידה', ['math.bigger-fraction'])] },
    { grade: 5, subject: 'math', units: [unit('g5-math-frac', 'חיבור שברים', ['math.fractions-add'])] },
    { grade: 6, subject: 'math', units: [unit('g6-math-frac', 'חיבור שברים', ['math.fractions-add']), unit('g6-math-ratio', 'יחס ופרופורציה', ['math.ratio-proportion'])] },
    { grade: 7, subject: 'math', units: [unit('g7-math-int', 'חיבור מספרים שלמים', ['math.negative-add'])] },
    { grade: 8, subject: 'math', units: [unit('g8-math-int', 'חיבור מספרים שלמים', ['math.negative-add']), unit('g8-math-pyth', 'משפט פיתגורס', ['math.pythagoras'])] },
    { grade: 8, subject: 'science', units: [unit('g8-sci-force', 'כוח ותאוצה', ['science.force-acceleration'])] },
    { grade: 9, subject: 'math', units: [unit('g9-math-linear', 'משוואות ליניאריות', ['math.linear-equation']), unit('g9-math-exp', 'חוקי חזקות', ['math.exponent-rules'])] },
    { grade: 10, subject: 'math', units: [unit('g10-math-exp', 'חוקי חזקות', ['math.exponent-rules']), unit('g10-math-seq', 'סדרות חשבוניות', ['math.arithmetic-sequence'])] },
    { grade: 11, subject: 'math', units: [unit('g11-math-seq', 'סדרות חשבוניות', ['math.arithmetic-sequence']), unit('g11-math-der', 'נגזרות', ['math.derivative-polynomial'])] },
    { grade: 12, subject: 'math', units: [unit('g12-math-der', 'נגזרות', ['math.derivative-polynomial'])] },
    { grade: 9, subject: 'science', units: [unit('g9-sci-force', 'כוח ותאוצה', ['science.force-acceleration'])] }
];

// Every entry for this grade and subject, so a subject can list units in several places.
export function curatedFor(grade, subject) {
    return CURATED.filter((c) => c.grade === grade && c.subject === subject).flatMap((c) => c.units);
}

// Summary for the grade picker: how many curated lessons each grade has.
export function gradeOverview() {
    return GRADES.map((grade) => ({
        grade,
        lessons: CURATED.filter((c) => c.grade === grade).reduce((n, c) => n + c.units.reduce((k, u) => k + u.concepts.length, 0), 0)
    }));
}
