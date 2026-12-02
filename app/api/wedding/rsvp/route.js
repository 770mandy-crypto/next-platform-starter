import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { listRsvps, saveRsvp, summarize, validateRsvp } from 'lib/wedding/rsvp.js';
import { publishToSheet } from 'lib/wedding/sheet.js';

export const dynamic = 'force-dynamic';

// Guests submit: POST { name, attending, guests }.
export async function POST(request) {
    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'הבקשה אינה תקינה.' }, { status: 400 });
    }

    const { value, error } = validateRsvp(body);
    if (error) return NextResponse.json({ error }, { status: 400 });

    try {
        const record = await saveRsvp(value);
        await publishToSheet(record);
        return NextResponse.json({ ok: true, rsvp: record }, { status: 201 });
    } catch (err) {
        console.error('[wedding] could not save RSVP', err);
        return NextResponse.json({ error: 'השמירה נכשלה, נסו שוב בעוד רגע.' }, { status: err.status ?? 500 });
    }
}

// The host reads the list at /wedding/admin, which calls GET with the
// x-admin-key header set to WEDDING_ADMIN_KEY.
// Without that environment variable set, the endpoint does not exist publicly.
const sha = (text) => createHash('sha256').update(text).digest();

export async function GET(request) {
    const expected = process.env.WEDDING_ADMIN_KEY;
    if (!expected) return NextResponse.json({ error: 'לא נמצא.' }, { status: 404 });

    // The admin page sends the key in a header; ?key= still works for a quick look.
    const given = request.headers.get('x-admin-key') ?? new URL(request.url).searchParams.get('key') ?? '';
    if (!timingSafeEqual(sha(given), sha(expected))) {
        return NextResponse.json({ error: 'אין הרשאה.' }, { status: 401 });
    }

    try {
        return NextResponse.json(summarize(await listRsvps()));
    } catch (err) {
        console.error('[wedding] could not read RSVPs', err);
        return NextResponse.json({ error: 'קריאת הנתונים נכשלה.' }, { status: err.status ?? 500 });
    }
}
