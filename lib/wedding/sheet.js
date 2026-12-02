// Copies each RSVP to a Google Sheet through a small Apps Script web app
// (see docs/wedding/rsvp-sheet.gs). The sheet is a convenience view: if it
// cannot be reached, the guest's answer is still saved, and the failure is
// only logged.

const TIMEOUT_MS = 8000;

export async function publishToSheet(record, { fetchImpl = fetch, url = process.env.WEDDING_SHEET_WEBHOOK } = {}) {
    if (!url) return { skipped: true };
    try {
        const response = await fetchImpl(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(record),
            redirect: 'follow',
            signal: AbortSignal.timeout(TIMEOUT_MS)
        });
        if (!response.ok) throw new Error(`sheet webhook answered ${response.status}`);
        return { ok: true };
    } catch (err) {
        console.error('[wedding] sheet sync failed:', err.message);
        return { ok: false };
    }
}
