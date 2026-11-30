import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { clientIp } from 'lib/pilot/http';
import { consumeLimit } from 'lib/pilot/auth';

export const dynamic = 'force-dynamic';

// One short, funny sports-commentary line in Hebrew about what just happened.
const CONTEXT = {
    levelup: 'השחקן בדיוק עלה רמה בגירבוץ וקיבל מלא מטבעות.',
    caught: 'תפסו את השחקן מגרבץ כשאנשים הסתכלו עליו.',
    fightlose: 'השחקן הפסיד בקרב מכות מול חבורת ערסים.',
    wave: 'השחקן ניצח עוד גל של ערסים בקרב מכות.',
    stage: 'השחקן ברח עוד שלב ממשטרת הגירבוצים.',
    milestone: 'השחקן הגיע לשיא גירבוצים ענק.',
};

const DAILY_LIMIT = 300;

export async function POST(request) {
    const body = await request.json().catch(() => ({}));
    const context = CONTEXT[body?.kind];
    if (!context) return NextResponse.json({ error: 'בקשה לא תקינה.' }, { status: 400 });
    if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'הפרשן לא מחובר.' }, { status: 503 });
    try {
        const allowed = await consumeLimit(`girbutz:${clientIp(request)}`, { limit: DAILY_LIMIT, windowMs: 24 * 60 * 60_000 });
        if (!allowed) return NextResponse.json({ error: 'מכסה יומית.' }, { status: 429 });
    } catch (error) {
        console.error('Girbutz commentary rate limit unavailable:', error);
        return NextResponse.json({ error: 'השירות לא זמין כרגע.' }, { status: 503 });
    }
    try {
        const client = new Anthropic();
        const message = await client.messages.create({
            model: 'claude-haiku-5-5',
            max_tokens: 120,
            messages: [{
                role: 'user',
                content: 'אתה פרשן ספורט מצחיק בעברית למשחק טיפשי שבו דמות יושבת על הספה ומגרבצת (מתגרדת). '
                    + `${context} כתוב משפט פרשנות אחד קצר, מצחיק, בעברית בלבד, בלי מרכאות ובלי אימוג'י.`,
            }],
        });
        const text = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
        return NextResponse.json({ text: text.split('\n')[0].slice(0, 90) });
    } catch (error) {
        console.error('Girbutz commentary failed:', error);
        return NextResponse.json({ error: 'הפרשן לא זמין כרגע.' }, { status: 502 });
    }
}
