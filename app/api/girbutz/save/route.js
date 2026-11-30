import { NextResponse } from 'next/server';
import { store, cleanId, cleanName, cleanSave } from 'lib/girbutz/store';

export const dynamic = 'force-dynamic';

const MAX_BODY = 40_000;

export async function GET(request) {
    const id = cleanId(new URL(request.url).searchParams.get('id'));
    if (!id) return NextResponse.json({ error: 'בקשה לא תקינה.' }, { status: 400 });
    try {
        const row = await store().get(`saves/${id}`, { type: 'json' });
        return NextResponse.json({ name: row?.name || '', save: row?.save || null });
    } catch (error) {
        console.error('Girbutz save read failed:', error);
        return NextResponse.json({ error: 'השרת לא זמין כרגע.' }, { status: 503 });
    }
}

export async function PUT(request) {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return NextResponse.json({ error: 'הבקשה ארוכה מדי.' }, { status: 413 });
    let body;
    try {
        body = JSON.parse(raw || '{}');
    } catch {
        return NextResponse.json({ error: 'בקשה לא תקינה.' }, { status: 400 });
    }
    const id = cleanId(body.id);
    if (!id) return NextResponse.json({ error: 'בקשה לא תקינה.' }, { status: 400 });
    try {
        await store().setJSON(`saves/${id}`, { name: cleanName(body.name), save: cleanSave(body.save), ts: Date.now() });
        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error('Girbutz save write failed:', error);
        return NextResponse.json({ error: 'השרת לא זמין כרגע.' }, { status: 503 });
    }
}
