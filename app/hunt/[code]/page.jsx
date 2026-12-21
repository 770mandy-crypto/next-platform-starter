import { notFound } from 'next/navigation';
import { HuntRoom } from 'components/hunt/room.jsx';

export const dynamic = 'force-dynamic';

// /hunt/1234 — the link that goes out to the friends. Everything that happens
// in the room happens in the browser, against the room's API.
export default async function RoomPage({ params }) {
    const { code } = await params;
    if (!/^\d{4}$/.test(code)) notFound();
    return <HuntRoom code={code} />;
}
