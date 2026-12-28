import { act, addVoice, createDemo, getVoice, createHome, HomeError, joinHome, viewHome } from '../../../lib/homebrain/home';
import { notifyFamily, vapidKeys } from '../../../lib/homebrain/push';
import { getDb } from '../../../lib/pilot/db';

export const dynamic = 'force-dynamic';

async function reply(work) {
    try {
        return Response.json(await work(await getDb()), { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
        const known = error instanceof HomeError || error.status === 503;
        if (!known) console.error('homebrain', error);
        return Response.json({ error: known ? error.message : 'משהו השתבש. נסו שוב.' }, { status: known ? error.status : 500 });
    }
}

const sessionOf = (request) => request.headers.get('x-homebrain-session');

export function GET(request) {
    if (new URL(request.url).searchParams.has('pushKey')) return reply(async (db) => ({ key: (await vapidKeys(db)).publicKey }));
    const voice = new URL(request.url).searchParams.get('voice');
    if (voice) return reply((db) => getVoice(db, sessionOf(request), voice));
    return reply((db) => viewHome(db, sessionOf(request)));
}

export async function POST(request) {
    const body = (await request.json().catch(() => null)) ?? {};
    return reply(async (db) => {
        if (body.action === 'create') return createHome(db, body);
        if (body.action === 'demo') return createDemo(db);
        if (body.action === 'join') return joinHome(db, body);
        const session = sessionOf(request);
        if (body.action === 'addVoice') {
            const view = await addVoice(db, session, body);
            await notifyFamily(db, session, 'הודעה קולית חדשה 🎤', (m) => m.id === body.memberId);
            return view;
        }
        const view = await act(db, session, body.action, body);
        if (body.action === 'addShopping') await notifyFamily(db, session, `נוסף לקניות: ${body.title}`);
        if (body.action === 'addRequest') await notifyFamily(db, session, `בקשה: ${body.title}`, (m) => m.role === 'admin');
        if (body.action === 'answerRequest') {
            // Only to the child who asked.
            await notifyFamily(db, session, body.approved === true ? 'הבקשה אושרה ✅' : 'הבקשה נדחתה', (m, home) =>
                home.requests.some((r) => r.id === body.requestId && r.memberId === m.id)
            );
        }
        return view;
    });
}
