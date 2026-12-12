import { NextResponse } from 'next/server';
import { isAgentChatConfigured, streamAgentReply } from 'lib/agents/chat';
import { buildExplainRequest, explainSymbol } from 'lib/stocks-explain';
import { fetchHistory } from 'lib/prices';
import { summariseQuote } from 'lib/watchlist';
import { requireUser } from 'lib/pilot/http';
import { isStocksBetaUser } from 'lib/stocks-beta';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// GET /api/stocks/explain?symbol=AAPL
// Asks the market analyst to explain one stock, with the figures we already
// have. Returns the text and the sources it read.
export async function GET(request) {
    // Explanations cost AI calls, so they are for the closed beta only.
    let user;
    try {
        user = await requireUser(request);
    } catch {
        return NextResponse.json({ error: 'ההסבר זמין לבטא סגורה בלבד. התחבר כדי להמשיך.' }, { status: 401 });
    }
    if (!isStocksBetaUser(user)) {
        return NextResponse.json({ error: 'ההסבר זמין לבטא סגורה בלבד.' }, { status: 403 });
    }

    const symbol = explainSymbol(request.nextUrl.searchParams.get('symbol') ?? '');
    if (!symbol) {
        return NextResponse.json({ error: 'טיקר לא תקין.' }, { status: 400 });
    }
    if (!isAgentChatConfigured()) {
        return NextResponse.json({ error: 'ההסבר אינו זמין כרגע: מפתח ה-AI לא מוגדר בשרת.' }, { status: 503 });
    }

    let quote;
    try {
        quote = summariseQuote(await fetchHistory(symbol));
    } catch {
        return NextResponse.json({ error: `לא הצלחתי לטעון את הנתונים של ${symbol}.` }, { status: 502 });
    }

    let text = '';
    const sources = [];
    let stopped = null;
    try {
        for await (const event of streamAgentReply({
            agentId: 'market-analyst',
            messages: [{ role: 'user', content: buildExplainRequest(quote) }]
        })) {
            if (event.type === 'text') text += event.text;
            if (event.type === 'source' && sources.length < 10) sources.push({ url: event.url, title: event.title });
            if (event.type === 'refused' || event.type === 'truncated') stopped = event.type;
        }
    } catch (error) {
        console.error('Stock explanation failed:', error);
        return NextResponse.json({ error: 'ההסבר נכשל. נסה שוב בעוד רגע.' }, { status: 500 });
    }

    if (!text.trim()) {
        return NextResponse.json({ error: 'לא התקבל הסבר. נסה שוב.' }, { status: 502 });
    }
    return NextResponse.json({ symbol, text: text.trim(), sources, stopped });
}
