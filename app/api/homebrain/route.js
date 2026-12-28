import { act, createDemo, createHome, HomeError, joinHome, viewHome } from '../../../lib/homebrain/home';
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
    return reply((db) => viewHome(db, sessionOf(request)));
}

export async function POST(request) {
    const body = (await request.json().catch(() => null)) ?? {};
    return reply((db) => {
        if (body.action === 'create') return createHome(db, body);
        if (body.action === 'demo') return createDemo(db);
        if (body.action === 'join') return joinHome(db, body);
        return act(db, sessionOf(request), body.action, body);
    });
}
