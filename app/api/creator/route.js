import { NextResponse } from 'next/server';
import { runCreator } from 'lib/creator/pipeline';

export const dynamic = 'force-dynamic';

const MAX_DESCRIPTION_CHARS = 1000;

// Builds and checks a product from a plain-language description. Everything
// runs in-process and deterministically; the response says whether the checks
// passed, so the page never claims a product works without that.
export async function POST(request) {
    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: 'הבקשה לא תקינה.' }, { status: 400 });
    }
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    if (!description) return NextResponse.json({ error: 'תארו את המוצר במילים כלשהן.' }, { status: 400 });
    if (description.length > MAX_DESCRIPTION_CHARS) {
        return NextResponse.json({ error: `התיאור ארוך מדי (עד ${MAX_DESCRIPTION_CHARS} תווים).` }, { status: 413 });
    }
    try {
        const result = await runCreator({ description });
        return NextResponse.json(result);
    } catch (error) {
        console.error('Creator failed:', error);
        return NextResponse.json({ error: 'הבנייה נכשלה. נסו שוב.' }, { status: 500 });
    }
}
