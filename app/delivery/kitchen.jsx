'use client';

// The kitchen screen: the customer's ticket, the dish as it is being made, and the current step's buttons.
import { currentStep, DISHES, PERFECT, stepDone } from 'lib/delivery/kitchen';

// Spots spread evenly over a disc (golden angle), so toppings never pile up.
const spot = (i, n, radius) => {
    const a = i * 2.4;
    const r = radius * Math.sqrt((i + 0.5) / n);
    return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r];
};
const many = (list, per, radius, draw) => {
    const n = list.length * per;
    return Array.from({ length: n }, (_, i) => {
        const [x, y] = spot(i, n, radius);
        return (
            <g key={i} transform={`translate(${x} ${y}) rotate(${i * 67})`}>
                {draw(list[i % list.length])}
            </g>
        );
    });
};

const PIZZA_BITS = {
    tomato: (
        <>
            <circle r="9" fill="#dc2626" />
            <circle r="6" fill="#f87171" />
            {[0, 120, 240].map((a) => (
                <ellipse key={a} cx="0" cy="-3" rx="1.4" ry="2.4" fill="#fde68a" transform={`rotate(${a})`} />
            ))}
        </>
    ),
    olive: <circle r="4" fill="none" stroke="#111827" strokeWidth="3.5" />,
    mushroom: (
        <>
            <path d="M-8 0 A8 7 0 0 1 8 0 Z" fill="#e7d3b0" stroke="#8b6b45" />
            <rect x="-2.5" y="0" width="5" height="6" rx="2" fill="#e7d3b0" stroke="#8b6b45" />
        </>
    ),
    onion: <path d="M-8 3 A9 9 0 0 1 8 3" fill="none" stroke="#a855f7" strokeWidth="3" />,
    pepper: <path d="M-7 -3 Q0 7 7 -3" fill="none" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />,
    corn: (
        <>
            <circle cx="-3" r="3" fill="#facc15" />
            <circle cx="3" cy="2" r="3" fill="#fde047" />
        </>
    ),
    basil: <path d="M0 -8 Q8 0 0 8 Q-8 0 0 -8" fill="#15803d" />,
    tuna: <path d="M-7 -2 L2 -5 L7 2 L-3 5 Z" fill="#d6a37a" />
};

function Pizza({ k }) {
    const size = 40 + (k.taps / 4) * 48;
    const { sauce, cheese, toppings = [], finish } = k.made;
    const brown = Math.min(1, k.heat);
    return (
        <>
            <circle cx="100" cy="100" r={size} fill="#f3d9a4" stroke="#d9ab62" strokeWidth="7" />
            {sauce && <circle cx="100" cy="100" r="76" fill={{ tomato: '#c2361f', white: '#f6efdc', pesto: '#5c8a2b' }[sauce]} />}
            {cheese && cheese !== 'none' && many([0], cheese === 'extra' ? 60 : 30, 64, () => <ellipse rx="11" ry="8" fill="#fbe38a" opacity="0.9" />)}
            {toppings.length > 0 && many(toppings, 7, 64, (id) => PIZZA_BITS[id])}
            <circle cx="100" cy="100" r={size} fill="#6b2f0a" opacity={brown * brown * 0.55} />
            {finish &&
                (finish === '4' ? [0, 90] : finish === '6' ? [0, 60, 120] : [0, 45, 90, 135]).map((a) => (
                    <line key={a} x1="10" y1="100" x2="190" y2="100" stroke="#7c4a1d" strokeWidth="2" transform={`rotate(${a} 100 100)`} />
                ))}
        </>
    );
}

const LAYER = { lettuce: '#4ade80', tomato: '#ef4444', onion: '#c084fc', pickle: '#65a30d', cheese: '#fbbf24', egg: '#fef9c3' };
function Burger({ k }) {
    const { base, sauce, toppings = [] } = k.made;
    const bun = base === 'whole' ? '#b7813f' : base === 'brioche' ? '#f0a93b' : '#dd9a48';
    const meat = k.heat > 0.84 ? '#3b1d10' : k.heat > 0.55 ? '#6b3417' : k.heat > 0.2 ? '#9c4f35' : '#d0655f';
    let y = 148;
    return (
        <>
            <rect x="35" y="150" width="130" height="24" rx="11" fill={base ? bun : '#475569'} />
            <rect x="32" y={(y -= 24)} width="136" height="24" rx="12" fill={meat} />
            {sauce && <rect x="40" y={(y -= 7)} width="120" height="7" rx="3" fill={{ ketchup: '#dc2626', mayo: '#fef3c7', bbq: '#7c2d12' }[sauce]} />}
            {toppings.map((t) => (
                <rect key={t} x="34" y={(y -= 12)} width="132" height="11" rx="5" fill={LAYER[t]} />
            ))}
            <path d={`M35 ${y} A65 40 0 0 1 165 ${y} Z`} fill={base ? bun : '#475569'} />
            {base === 'sesame' && many([0], 14, 45, () => <ellipse rx="3" ry="2" fill="#fef3c7" transform={`translate(0 ${y - 122})`} />)}
        </>
    );
}

const FILL = { salmon: '#fb923c', tuna: '#e11d48', cucumber: '#4ade80', avocado: '#a3e635', carrot: '#f97316', shrimp: '#fbbf24' };
function Sushi({ k }) {
    const { toppings = [], finish, sauce } = k.made;
    const pieces = Number(finish || 0);
    const roll = (cx, cy, r) => (
        <g key={`${cx}-${cy}`} transform={`translate(${cx} ${cy})`}>
            <circle r={r} fill="#14351f" />
            <circle r={r * 0.82} fill="#f8fafc" />
            {toppings.map((t, i) => (
                <circle key={t} cx={Math.cos((i * 6.28) / toppings.length) * r * 0.3} cy={Math.sin((i * 6.28) / toppings.length) * r * 0.3} r={r * 0.27} fill={FILL[t]} />
            ))}
        </g>
    );
    return (
        <>
            {pieces ? (
                Array.from({ length: pieces }, (_, i) => roll(35 + (i % 4) * 43, 75 + Math.floor(i / 4) * 50, 20))
            ) : (
                <>
                    <rect x="30" y="30" width="140" height="140" rx="6" fill="#14351f" />
                    <rect x="38" y="38" width="124" height={(k.taps / 4) * 124} rx="6" fill="#f8fafc" />
                    {toppings.map((t, i) => (
                        <rect key={t} x="38" y={60 + i * 24} width="124" height="16" rx="7" fill={FILL[t]} />
                    ))}
                </>
            )}
            {sauce && <circle cx="174" cy="176" r="18" fill={{ soy: '#451a03', spicy: '#ea580c', teriyaki: '#92400e' }[sauce]} stroke="#e2e8f0" strokeWidth="4" />}
        </>
    );
}

const SCOOP = { vanilla: '#fef3c7', choco: '#78350f', strawberry: '#f9a8d4', pistachio: '#a7d879', mango: '#fbbf24' };
function IceCream({ k }) {
    const { base, toppings = [], sauce, finish } = k.made;
    const top = 112 - Math.max(0, toppings.length - 1) * 30;
    return (
        <>
            {base === 'cup' ? <path d="M55 115 L145 115 L132 190 L68 190 Z" fill="#38bdf8" /> : <path d="M62 115 L138 115 L100 196 Z" fill={base ? '#d9a35b' : '#475569'} />}
            {toppings.map((t, i) => (
                <circle key={t} cx={100 + (i % 2 ? 7 : -7)} cy={112 - i * 30} r="31" fill={SCOOP[t]} />
            ))}
            {sauce && sauce !== 'none' && toppings.length > 0 && (
                <path d={`M72 ${top - 12} Q100 ${top - 45} 128 ${top - 12} Q115 ${top} 108 ${top - 12} Q100 ${top + 8} 90 ${top - 12} Z`} fill={sauce === 'choco' ? '#451a03' : '#d97706'} />
            )}
            {finish === 'cherry' && <circle cx="100" cy={top - 36} r="10" fill="#dc2626" />}
            {finish === 'wafer' && <rect x="116" y={top - 55} width="14" height="46" rx="3" fill="#d9a35b" transform={`rotate(20 123 ${top - 30})`} />}
            {finish === 'sprinkles' && many(['#ef4444', '#3b82f6', '#22c55e'], 6, 24, (c) => <rect width="6" height="2.5" rx="1" fill={c} transform={`translate(0 ${top - 118})`} />)}
        </>
    );
}

const ART = { pizza: Pizza, burger: Burger, sushi: Sushi, icecream: IceCream };
const wanted = (step, want) =>
    []
        .concat(want)
        .map((id) => step.options.find((x) => x.id === id))
        .map((x) => `${x.icon} ${x.label}`)
        .join(' · ');

export default function Kitchen({ k, onTap, onChoose, onOven, onNext, onServe, onLeave }) {
    const dish = DISHES[k.dish];
    const step = currentStep(k);
    const Art = ART[k.dish];
    const done = stepDone(k);
    const burnt = k.heat >= 1;
    return (
        <div className="pointer-events-auto absolute inset-0 z-30 overflow-y-auto bg-slate-950/95 p-3 text-center">
            <div className="mx-auto max-w-md space-y-2">
                <div className="flex items-center justify-between">
                    <span className="text-lg font-bold">
                        {dish.icon} מטבח · {dish.name}
                    </span>
                    <button type="button" onClick={() => onLeave()} className="rounded-lg bg-slate-700 px-3 py-1 text-sm">
                        לצאת מהמטבח
                    </button>
                </div>
                <div className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-2 text-right text-sm text-slate-900">
                    <div className="font-bold">🧾 ההזמנה של {k.customer}:</div>
                    {dish.steps
                        .filter((s) => k.ticket[s.id] !== undefined)
                        .map((s) => (
                            <div key={s.id} className={step?.id === s.id ? 'rounded bg-amber-300 px-1 font-bold' : 'px-1'}>
                                {wanted(s, k.ticket[s.id])}
                            </div>
                        ))}
                </div>
                <svg viewBox="0 0 200 200" className={`mx-auto h-[26vh] w-full rounded-2xl bg-[#7a4a2b] ${k.baking ? 'bg-orange-700' : ''}`}>
                    <Art k={k} />
                </svg>

                {k.result ? (
                    <div className="space-y-2">
                        <div className="text-3xl">{'⭐'.repeat(k.result.stars)}</div>
                        <div className="text-sm">{k.result.mistakes.length ? `לא בדיוק: ${k.result.mistakes.join(', ')}` : `בדיוק כמו ש${k.customer} ביקש!`}</div>
                        <button type="button" onClick={() => onServe()} className="w-full rounded-xl bg-orange-500 p-3 font-bold text-slate-950">
                            {k.purpose === 'order' ? '📦 לארוז ולצאת למשלוח' : '🤝 להגיש ולקבל הזמנה חדשה'}
                        </button>
                    </div>
                ) : (
                    <div className="space-y-2">
                        <div className="font-bold">
                            שלב {k.step + 1} מתוך {dish.steps.length}: {step.title}
                        </div>
                        {step.type === 'tap' && (
                            <button type="button" onClick={() => onTap()} className="w-full rounded-2xl bg-amber-200 p-4 text-xl font-bold text-slate-900 active:scale-95">
                                {step.verb} ({k.taps}/{step.count})
                            </button>
                        )}
                        {step.options && (
                            <div className="grid grid-cols-3 gap-2">
                                {step.options.map((x) => {
                                    const on = [].concat(k.made[step.id] ?? []).includes(x.id);
                                    return (
                                        <button
                                            key={x.id}
                                            type="button"
                                            aria-pressed={on}
                                            onClick={() => onChoose(x.id)}
                                            className={`rounded-xl border-2 py-2 text-sm font-bold active:scale-95 ${on ? 'border-emerald-400 bg-emerald-900' : 'border-slate-600'}`}
                                        >
                                            <span className="block text-2xl">{x.icon}</span>
                                            {x.label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        {step.type === 'oven' && (
                            <>
                                <div className="relative h-5 overflow-hidden rounded-full bg-slate-700" dir="ltr">
                                    <div className="absolute inset-y-0 bg-emerald-500" style={{ left: `${PERFECT[0] * 100}%`, width: `${(PERFECT[1] - PERFECT[0]) * 100}%` }} />
                                    <div className="absolute inset-y-0 w-1.5 bg-white" style={{ left: `${Math.min(0.99, k.heat) * 100}%` }} />
                                </div>
                                <button type="button" onClick={() => onOven()} className={`w-full rounded-2xl p-3 text-lg font-bold ${burnt ? 'bg-slate-600' : 'bg-red-600'}`}>
                                    {burnt ? '🗑️ נשרף! לזרוק ולנסות שוב' : k.baking ? '🧤 להוציא עכשיו' : k.heat > 0 ? '🔥 להחזיר לתנור' : '🔥 להכניס לתנור'}
                                </button>
                            </>
                        )}
                        <button type="button" disabled={!done} onClick={() => onNext()} className="w-full rounded-xl bg-orange-500 p-3 font-bold text-slate-950 disabled:opacity-40">
                            {k.step === dish.steps.length - 1 ? 'סיימתי!' : 'לשלב הבא ←'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
