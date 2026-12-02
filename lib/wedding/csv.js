// The RSVP list as a CSV file that Excel opens correctly in Hebrew: a UTF-8
// byte-order mark, quoted fields, and Windows line endings. Names starting
// with = + - @ are prefixed with ' so Excel does not run them as formulas.

const BOM = '﻿';
const HEADERS = ['שם', 'מגיע/ה?', 'כמה מגיעים', 'עודכן'];

function cell(value) {
    let text = String(value ?? '');
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
}

export function formatWhen(iso) {
    return new Date(iso).toLocaleString('he-IL', {
        timeZone: 'Asia/Jerusalem',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

export function rsvpCsv(people) {
    const rows = people.map((p) => [p.name, p.attending ? 'מגיע/ה' : 'לא מגיע/ה', p.attending ? p.guests : 0, formatWhen(p.createdAt)]);
    return BOM + [HEADERS, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
