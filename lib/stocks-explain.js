// Builds the request the market analyst receives when a user asks for an
// explanation of one stock on the watchlist. The numbers come from our own
// quote, so the agent is told what it was given and asked to check it against
// current sources rather than repeat it blindly.

import { normaliseSymbol } from './yahoo.js';

function fmt(value, digits = 2) {
    return Number.isFinite(value) ? value.toFixed(digits) : 'לא ידוע';
}

export function explainSymbol(input) {
    return normaliseSymbol(input);
}

export function buildExplainRequest(quote) {
    const lines = [
        `הסבר לי את המניה ${quote.symbol}.`,
        '',
        'הנתונים שיש לנו (נבדקו בזמן הטעינה, ייתכן שהתעדכנו):',
        `- מחיר אחרון: ${fmt(quote.price)} ${quote.currency ?? ''}`.trimEnd(),
        `- שינוי מול הסגירה הקודמת: ${fmt(quote.change)} (${fmt(quote.changePct)}%)`,
        `- טווח 52 שבועות: ${fmt(quote.low52)} עד ${fmt(quote.high52)}`,
        `- תאריך הנתון האחרון: ${quote.asOf ?? 'לא ידוע'}`,
        '',
        'בבקשה:',
        '1. מה החברה עושה, במשפט או שניים.',
        '2. מה קרה לאחרונה עם המניה, עם תאריכים ומקורות (חפש חדשות ודוחות עדכניים).',
        '3. הסיכונים העיקריים, כולל מה שעלול להכביד על המחיר.',
        '4. מה היה משנה את התמונה, בלי להעריך כיוון של המחיר.',
        '',
        'אל תמליץ לקנות, למכור או להחזיק, ואל תתן יעד מחיר. ציין את התאריך של כל נתון.'
    ];
    return lines.join('\n');
}
