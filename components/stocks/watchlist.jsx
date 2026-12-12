'use client';

import { useEffect, useState } from 'react';
import { Sparkline } from 'components/bot/sparkline';
import { MAX_WATCHLIST, parseSymbols, rangeChange } from 'lib/watchlist';

const STORAGE_KEY = 'stocks-watchlist';
const REFRESH_MS = 60_000;

const DEFAULT_LIST = ['AAPL', 'MSFT', 'NVDA'];

const RANGES = [
    { days: 30, label: 'חודש' },
    { days: 90, label: '3 חודשים' },
    { days: 365, label: 'שנה' }
];

function formatNumber(value, digits = 2) {
    if (!Number.isFinite(value)) return '—';
    return value.toLocaleString('he-IL', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function StockWatchlist() {
    const [symbols, setSymbols] = useState(DEFAULT_LIST);
    const [input, setInput] = useState('');
    const [quotes, setQuotes] = useState([]);
    const [failures, setFailures] = useState([]);
    const [error, setError] = useState(null);
    const [loadedAt, setLoadedAt] = useState(null);
    const [explanation, setExplanation] = useState(null);
    const [range, setRange] = useState(RANGES[0].days);

    const [account, setAccount] = useState(null);
    const [synced, setSynced] = useState(false);

    // Load the list once: from the account when signed in, otherwise from this browser.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            let user = null;
            try {
                const me = await fetch('/api/pilot/auth/me', { cache: 'no-store' }).then((r) => r.json());
                user = me.user ?? null;
            } catch {
                user = null;
            }
            let list = null;
            if (user) {
                try {
                    const res = await fetch('/api/stocks/watchlist', { cache: 'no-store' });
                    if (res.ok) list = (await res.json()).symbols;
                    else user = null; // not in the beta: keep the list in this browser
                } catch {
                    list = null;
                }
            } else {
                try {
                    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
                    if (Array.isArray(saved)) list = saved;
                } catch {
                    list = null;
                }
            }
            if (cancelled) return;
            setAccount(user);
            if (Array.isArray(list) && list.length) setSymbols(list.slice(0, MAX_WATCHLIST));
            setSynced(true);
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    // Save every change: to the account when signed in, otherwise to this browser.
    // Nothing is saved before the first load, so the default list cannot overwrite a saved one.
    useEffect(() => {
        if (!synced) return;
        if (account) {
            fetch('/api/stocks/watchlist', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ symbols })
            }).catch(() => {});
        } else {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols));
        }
    }, [symbols, synced, account]);

    useEffect(() => {
        if (symbols.length === 0) {
            setQuotes([]);
            setFailures([]);
            return undefined;
        }
        let cancelled = false;
        async function load() {
            try {
                const res = await fetch(`/api/stocks?symbols=${encodeURIComponent(symbols.join(','))}`, { cache: 'no-store' });
                const data = await res.json();
                if (cancelled) return;
                if (!res.ok) {
                    setError(data.error ?? 'טעינת הנתונים נכשלה.');
                    return;
                }
                setError(null);
                setQuotes(data.quotes);
                setFailures(data.failures);
                setLoadedAt(new Date(data.fetchedAt));
            } catch {
                if (!cancelled) setError('אין חיבור לשרת. ננסה שוב בעוד דקה.');
            }
        }
        load();
        const timer = setInterval(load, REFRESH_MS);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [symbols]);

    function addSymbols(event) {
        event.preventDefault();
        const added = parseSymbols(input);
        const merged = [...new Set([...symbols, ...added])].slice(0, MAX_WATCHLIST);
        setSymbols(merged);
        setInput('');
    }

    function remove(symbol) {
        setSymbols((current) => current.filter((s) => s !== symbol));
        if (explanation?.symbol === symbol) setExplanation(null);
    }

    async function explain(symbol) {
        setExplanation({ symbol, loading: true });
        try {
            const res = await fetch(`/api/stocks/explain?symbol=${encodeURIComponent(symbol)}`, { cache: 'no-store' });
            const data = await res.json();
            if (!res.ok) setExplanation({ symbol, error: data.error ?? 'ההסבר נכשל.' });
            else setExplanation({ symbol, ...data });
        } catch {
            setExplanation({ symbol, error: 'אין חיבור לשרת. נסה שוב.' });
        }
    }

    return (
        <section className="mt-6">
            <form onSubmit={addSymbols} className="flex gap-2">
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="טיקר, למשל NVDA"
                    dir="ltr"
                    className="flex-1 rounded border border-slate-300 px-3 py-2"
                    aria-label="טיקר למניה"
                />
                <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-white">
                    הוסף
                </button>
            </form>

            <div className="mt-4 flex gap-2 text-sm">
                {RANGES.map((r) => (
                    <button
                        key={r.days}
                        type="button"
                        onClick={() => setRange(r.days)}
                        className={`rounded px-3 py-1 ${range === r.days ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
                    >
                        {r.label}
                    </button>
                ))}
            </div>

            <p className="mt-3 text-xs text-slate-500">
                {account ? `הרשימה נשמרת בחשבון שלך (${account.name ?? account.email ?? ''}).` : (<>הרשימה נשמרת בדפדפן הזה בלבד. <a href="/pilot" className="underline">התחבר</a> כדי לשמור אותה בחשבון.</>)}
            </p>

            {error && <p className="mt-4 text-red-700">{error}</p>}

            <div className="mt-6 overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="text-right text-slate-600">
                        <tr>
                            <th className="py-2">מניה</th>
                            <th>מחיר</th>
                            <th>שינוי</th>
                            <th>טווח 52 שבועות</th>
                            <th>שינוי בתקופה</th>
                            <th>מגמה</th>
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        {quotes.map((q) => {
                            const up = (q.change ?? 0) >= 0;
                            return (
                                <tr key={q.symbol} className="border-t border-slate-200">
                                    <td className="py-3 font-medium" dir="ltr">
                                        {q.symbol}
                                        {q.currency && <span className="ms-2 text-xs text-slate-500">{q.currency}</span>}
                                    </td>
                                    <td>{formatNumber(q.price)}</td>
                                    <td className={up ? 'text-emerald-700' : 'text-red-700'} dir="ltr">
                                        {formatNumber(q.change)} ({formatNumber(q.changePct)}%)
                                    </td>
                                    <td dir="ltr">
                                        {formatNumber(q.low52)} – {formatNumber(q.high52)}
                                    </td>
                                    <td dir="ltr" className={rangeChange(q.history, range).change >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                                        {(() => {
                                            const r = rangeChange(q.history, range);
                                            return r.changePct == null ? '—' : `${formatNumber(r.changePct)}%`;
                                        })()}
                                    </td>
                                    <td className="w-40">
                                        <Sparkline values={q.sparkline} width={140} height={36} />
                                    </td>
                                    <td className="whitespace-nowrap">
                                        <button type="button" onClick={() => explain(q.symbol)} className="ms-3 text-blue-700 underline">
                                            הסבר
                                        </button>
                                        <button type="button" onClick={() => remove(q.symbol)} className="ms-3 text-slate-500 underline">
                                            הסר
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {failures.length > 0 && (
                <p className="mt-4 text-sm text-amber-800">
                    לא הצלחתי לטעון: {failures.map((f) => f.symbol).join(', ')}. בדוק שהטיקר נכון.
                </p>
            )}
            {explanation && (
                <div className="mt-6 rounded border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold" dir="ltr">
                            {explanation.symbol}
                        </h2>
                        <button type="button" onClick={() => setExplanation(null)} className="text-sm text-slate-500 underline">
                            סגור
                        </button>
                    </div>
                    {explanation.loading && <p className="mt-3 text-slate-600">מכין הסבר. זה יכול לקחת כמה רגעים...</p>}
                    {explanation.error && <p className="mt-3 text-red-700">{explanation.error}</p>}
                    {explanation.text && (
                        <>
                            <p className="mt-3 whitespace-pre-line leading-7">{explanation.text}</p>
                            {explanation.sources?.length > 0 && (
                                <ul className="mt-4 list-disc ps-5 text-sm">
                                    {explanation.sources.map((s) => (
                                        <li key={s.url}>
                                            <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-blue-700 underline">
                                                {s.title || s.url}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <p className="mt-4 text-xs text-slate-500">זהו הסבר ואינו ייעוץ השקעות. בדוק את המחיר מול הברוקר שלך.</p>
                        </>
                    )}
                </div>
            )}

            {loadedAt && <p className="mt-4 text-xs text-slate-500">עודכן: {loadedAt.toLocaleTimeString('he-IL')}</p>}
        </section>
    );
}
