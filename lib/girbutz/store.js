// Storage and input checks for the Girbutz game API. Data lives in one Netlify
// Blobs store, under three prefixes:
//   scores/<id>    public row: name, best score, last seen
//   saves/<id>     a player's saved progress (their own, restored on load)
//   presence/<id>  who is in the shared lounge right now (expires after a few seconds)
import { getStore } from '@netlify/blobs';

export const store = () => getStore({ name: 'girbutz', consistency: 'strong' });

const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const CHAR_RE = /^[a-z0-9]{1,20}$/i;

export const cleanId = (v) => (typeof v === 'string' && ID_RE.test(v) ? v : null);
export const cleanChar = (v) => (typeof v === 'string' && CHAR_RE.test(v) ? v : 'shmulik');
export const cleanName = (v) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
export const cleanInt = (v, max = 1e12) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
};

// Keeps only the fields the game uses, with their sizes capped.
export function cleanSave(s = {}) {
    const pick = (obj, fn) => {
        const out = {};
        if (obj && typeof obj === 'object') {
            for (const k of Object.keys(obj).slice(0, 40)) {
                const v = fn(obj[k]);
                if (v !== undefined) out[String(k).slice(0, 40)] = v;
            }
        }
        return out;
    };
    const ids = (a) => (Array.isArray(a) ? a.slice(0, 80).map((x) => String(x).slice(0, 40)) : []);
    return {
        score: cleanInt(s.score),
        coins: cleanInt(s.coins),
        best: cleanInt(s.best),
        owned: pick(s.owned, ids),
        equip: pick(s.equip, (v) => (typeof v === 'string' ? v.slice(0, 40) : undefined)),
        stats: pick(s.stats, (v) => cleanInt(v)),
        claimed: pick(s.claimed, (v) => (v === true ? true : undefined)),
        friends: Array.isArray(s.friends) ? s.friends.slice(0, 50).map(cleanName).filter(Boolean) : [],
    };
}
