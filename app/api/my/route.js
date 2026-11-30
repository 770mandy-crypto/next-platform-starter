import { NextResponse } from 'next/server';
import { findCheapest, isPriceConfigured } from 'lib/my/price';
import * as my from 'lib/my/store';
import { HttpError, readJson, requireUser, route } from 'lib/pilot/http';

export const dynamic = 'force-dynamic';

// The signed-in person's own items. Everything is scoped to the user.
export const GET = route(async (request) => {
    const user = await requireUser(request);
    return NextResponse.json({ items: await my.listItems(user.id), priceConfigured: isPriceConfigured() });
});

export const POST = route(async (request) => {
    const user = await requireUser(request);
    const body = await readJson(request);
    switch (body?.action) {
        case 'add':
            return NextResponse.json({ item: await my.addItem(user.id, { kind: body.kind, text: body.text, dueAt: body.dueAt }) });
        case 'done':
            return NextResponse.json({ ok: await my.setDone(user.id, body.id, body.done) });
        case 'delete':
            return NextResponse.json({ ok: await my.deleteItem(user.id, body.id) });
        case 'price': {
            const item = await my.getItem(user.id, body.id);
            if (!item || item.kind !== 'shop') throw new HttpError('הפריט לא נמצא ברשימת הקניות.', 404);
            if (!isPriceConfigured()) throw new HttpError('חיפוש מחירים דורש מפתח Claude בהגדרות האתר.', 503);
            const found = await findCheapest(item.text);
            if (!found) return NextResponse.json({ item, notFound: true });
            return NextResponse.json({ item: await my.setPrice(user.id, item.id, found) });
        }
        default:
            throw new HttpError('פעולה לא מוכרת.', 400);
    }
});
