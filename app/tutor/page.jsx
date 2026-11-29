'use client';

import { useEffect, useRef, useState } from 'react';

const GRADE_NAMES = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ז׳', 'ח׳', 'ט׳', 'י׳', 'י״א', 'י״ב'];
const STATUS = {
    new: ['חדש', 'bg-slate-700 text-slate-200'],
    learning: ['בתרגול', 'bg-amber-500/15 text-amber-300'],
    mastered: ['שלוט', 'bg-emerald-500/15 text-emerald-300']
};
const TEST_LABEL = { pre: 'מבחן פתיחה', post: 'מבחן סיום', delayed: 'מבחן מעקב' };

async function api(path, body) {
    const response = await fetch(path, {
        method: body ? 'POST' : 'GET',
        headers: body ? { 'content-type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `שגיאה ${response.status}`);
    return data;
}

function Pill({ status }) {
    const [label, style] = STATUS[status] ?? STATUS.new;
    return <span className={`rounded-full px-2 py-0.5 text-xs ${style}`}>{label}</span>;
}

// Slides for the lesson: one at a time, with the teaching text under them.
function LessonView({ lesson, onNext }) {
    const [index, setIndex] = useState(0);
    const slide = lesson.slides[index];
    return (
        <div className="space-y-4">
            <div className="rounded-xl border border-slate-700 bg-slate-900 p-6 min-h-[220px] flex flex-col">
                <p className="text-xs text-slate-400">שקף {index + 1} מתוך {lesson.slides.length}</p>
                <h3 className="mt-2 text-xl font-bold">{slide.title}</h3>
                <ul className="mt-4 space-y-2 list-disc ps-5 text-lg">
                    {slide.bullets.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
                <div className="mt-auto pt-6 flex justify-between">
                    <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)} className="text-sm underline disabled:opacity-30">הקודם</button>
                    <div className="flex gap-1.5">
                        {lesson.slides.map((_, i) => (
                            <span key={i} className={`h-1.5 w-6 rounded-full ${i === index ? 'bg-sky-400' : 'bg-slate-700'}`} />
                        ))}
                    </div>
                    <button type="button" disabled={index === lesson.slides.length - 1} onClick={() => setIndex(index + 1)} className="text-sm underline disabled:opacity-30">הבא</button>
                </div>
            </div>
            <details className="rounded-xl border border-slate-800 p-4" open>
                <summary className="cursor-pointer font-semibold">הסבר מילולי</summary>
                <div className="mt-3 space-y-3 leading-relaxed">
                    {lesson.teaching.map((p, i) => <p key={i}>{p}</p>)}
                </div>
            </details>
            <button type="button" onClick={onNext} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium">עברו לתרגול</button>
        </div>
    );
}

// Practice: the adaptive loop. Wrong answers get an explanation and the next item.
function Practice({ lesson, teacher, answerKey }) {
    const [session, setSession] = useState(null);
    const [item, setItem] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const [upcoming, setUpcoming] = useState(null);
    const [hint, setHint] = useState(null);
    const [mastered, setMastered] = useState(lesson.status === 'mastered');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    async function begin() {
        setBusy(true); setError(null);
        try {
            const d = await api('/api/tutor', { action: 'start', conceptId: lesson.id });
            setSession(d.sessionId); setItem(d.step.item); setFeedback(null); setUpcoming(null); setHint(null);
        } catch (e) { setError(e.message); } finally { setBusy(false); }
    }

    async function choose(choiceIndex) {
        setBusy(true); setError(null);
        try {
            const d = await api('/api/tutor', { action: 'answer', sessionId: session, choiceIndex });
            setFeedback(d.feedback); setHint(null); setMastered(d.mastered);
            setUpcoming(d.step?.item ?? null);
        } catch (e) { setError(e.message); } finally { setBusy(false); }
    }

    async function askHint() {
        try { setHint((await api('/api/tutor', { action: 'hint', sessionId: session })).hint); } catch (e) { setError(e.message); }
    }

    if (mastered) {
        return <p className="rounded-xl bg-emerald-500/10 p-6 text-emerald-300 text-lg">שלטתם בשיעור הזה. עכשיו אפשר לעבור למבחן.</p>;
    }
    if (!session) {
        return (
            <div className="space-y-3">
                <p className="text-slate-300">תענו נכון שלוש פעמים ברצף בלי רמז, בשני מפגשים נפרדים, כדי לשלוט בנושא.</p>
                <button type="button" disabled={busy} onClick={begin} className="rounded-lg bg-sky-600 px-4 py-2 font-medium disabled:opacity-50">התחילו תרגול</button>
                {error && <p role="alert" className="text-rose-300 text-sm">{error}</p>}
            </div>
        );
    }

    const keyItem = teacher && answerKey?.practice.find((p) => p.id === item?.id);
    return (
        <div className="space-y-4">
            {item && (
                <>
                    <p className="text-lg font-medium">{item.prompt}</p>
                    {!feedback && (
                        <div className="grid gap-2">
                            {item.choices.map((text, i) => (
                                <button key={i} type="button" disabled={busy} onClick={() => choose(i)}
                                    className="rounded-lg border border-slate-700 px-4 py-2 text-start hover:border-sky-500 disabled:opacity-50">
                                    {text}
                                    {keyItem && <span className="block text-xs text-slate-400">{keyItem.choices[i].correct ? '✓ נכונה' : `טעות: ${keyItem.choices[i].misconception}`}</span>}
                                </button>
                            ))}
                        </div>
                    )}
                    {!feedback && (hint ? <p className="text-sm text-amber-300">רמז: {hint}</p> : <button type="button" onClick={askHint} className="text-sm underline text-slate-400">צריך רמז</button>)}
                </>
            )}
            {feedback && (
                <div className="space-y-3">
                    <p className={feedback.correct ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>
                        {feedback.correct ? 'נכון!' : `לא בדיוק. התשובה הנכונה: ${feedback.correctText}`}
                    </p>
                    {feedback.explanation && <p className="rounded-lg bg-slate-900 p-4 leading-relaxed">{feedback.explanation}</p>}
                    {upcoming && (
                        <button type="button" onClick={() => { setItem(upcoming); setFeedback(null); setUpcoming(null); }} className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium">
                            לשאלה הבאה
                        </button>
                    )}
                </div>
            )}
            {error && <p role="alert" className="text-rose-300 text-sm">{error}</p>}
        </div>
    );
}

// Measurement: the server decides which test is due (pre, post, or delayed).
function Test({ lesson, teacher, answerKey }) {
    const [kind, setKind] = useState(lesson.testKind);
    const [items, setItems] = useState(null);
    const [answers, setAnswers] = useState({});
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);

    async function load() {
        setError(null);
        try {
            const d = await api('/api/tutor', { action: 'test-items', conceptId: lesson.id });
            setKind(d.kind); setItems(d.items); setAnswers({}); setResult(null);
        } catch (e) { setError(e.message); }
    }

    async function submit() {
        setError(null);
        try {
            const payload = Object.entries(answers).map(([itemId, choiceIndex]) => ({ itemId, choiceIndex }));
            const d = await api('/api/tutor', { action: 'test-submit', conceptId: lesson.id, kind, answers: payload });
            setResult(d); setItems(null); setKind(d.nextKind);
        } catch (e) { setError(e.message); }
    }

    if (!kind && !items) {
        return <p className="text-slate-300">כל המבחנים לשיעור הזה הושלמו.</p>;
    }
    if (result) {
        return (
            <div className="space-y-3">
                <p className="text-lg">הציון ב{TEST_LABEL[kind] ?? 'מבחן'}: <span className="font-bold">{Math.round(result.score * 100)}%</span></p>
                {result.nextKind ? <p className="text-sm text-slate-400">המבחן הבא: {TEST_LABEL[result.nextKind]}</p> : <p className="text-sm text-slate-400">כל המבחנים הושלמו.</p>}
            </div>
        );
    }
    if (!items) {
        return (
            <div className="space-y-3">
                <p>המבחן הבא: <span className="font-semibold">{TEST_LABEL[kind]}</span>. השאלות לא תורגלו בשיעור, והן מודדות מה נשאר אצלכם.</p>
                <button type="button" onClick={load} className="rounded-lg bg-sky-600 px-4 py-2 font-medium">התחילו מבחן</button>
                {error && <p role="alert" className="text-rose-300 text-sm">{error}</p>}
            </div>
        );
    }
    const keyItems = teacher && answerKey ? answerKey.test : null;
    return (
        <div className="space-y-5">
            {items.map((q, qi) => (
                <fieldset key={q.id} className="space-y-2">
                    <legend className="font-medium">{qi + 1}. {q.prompt}</legend>
                    {q.choices.map((text, ci) => (
                        <label key={ci} className="flex items-center gap-2">
                            <input type="radio" name={q.id} checked={answers[q.id] === ci} onChange={() => setAnswers({ ...answers, [q.id]: ci })} />
                            <span>{text}</span>
                            {keyItems && <span className="text-xs text-slate-400">{keyItems[qi].choices[ci].correct ? '✓' : `טעות: ${keyItems[qi].choices[ci].misconception}`}</span>}
                        </label>
                    ))}
                </fieldset>
            ))}
            <button type="button" disabled={Object.keys(answers).length < items.length} onClick={submit}
                className="rounded-lg bg-sky-600 px-4 py-2 font-medium disabled:opacity-40">שלחו</button>
            {error && <p role="alert" className="text-rose-300 text-sm">{error}</p>}
        </div>
    );
}

function LessonPage({ lessonId, onBack, teacherAllowed }) {
    const [lesson, setLesson] = useState(null);
    const [tab, setTab] = useState('lesson');
    const [teacherMode, setTeacherMode] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        setLesson(null);
        api(`/api/tutor?lesson=${encodeURIComponent(lessonId)}${teacherMode ? '&teacher=1' : ''}`)
            .then(setLesson).catch((e) => setError(e.message));
    }, [lessonId, teacherMode]);

    if (error) return <p role="alert" className="text-rose-300">{error}</p>;
    if (!lesson) return <p className="text-slate-400">טוען שיעור...</p>;

    const tabs = [['lesson', 'שיעור'], ['practice', 'תרגול'], ['test', 'מבחן']];
    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={onBack} className="text-sm underline text-slate-400">חזרה לשיעורים</button>
                {teacherAllowed && (
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={teacherMode} onChange={(e) => setTeacherMode(e.target.checked)} />
                        מצב מורה (תשובות וטעויות)
                    </label>
                )}
            </div>
            <div>
                <h2 className="text-2xl font-bold">{lesson.title}</h2>
                <div className="mt-2"><Pill status={lesson.status} /></div>
            </div>
            <nav className="flex gap-2 border-b border-slate-800">
                {tabs.map(([id, label]) => (
                    <button key={id} type="button" onClick={() => setTab(id)}
                        className={`px-4 py-2 text-sm ${tab === id ? 'border-b-2 border-sky-400 text-sky-300' : 'text-slate-400'}`}>{label}</button>
                ))}
            </nav>
            {tab === 'lesson' && <LessonView lesson={lesson} onNext={() => setTab('practice')} />}
            {tab === 'practice' && <Practice lesson={lesson} teacher={teacherMode} answerKey={lesson.answerKey} />}
            {tab === 'test' && <Test lesson={lesson} teacher={teacherMode} answerKey={lesson.answerKey} />}
        </div>
    );
}


// Keyframes for the page. Kept here so the page is self-contained.
const MOTION = `
@keyframes tutor-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes tutor-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes tutor-pop { 0% { transform: scale(.92); opacity: 0; } 60% { transform: scale(1.03); } 100% { transform: scale(1); opacity: 1; } }
@keyframes tutor-shake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
@keyframes tutor-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(52,211,153,.0); } 50% { box-shadow: 0 0 0 6px rgba(52,211,153,.18); } }
.tutor-rise { animation: tutor-rise .45s ease-out both; }
.tutor-fade { animation: tutor-fade .35s ease-out both; }
.tutor-pop { animation: tutor-pop .35s ease-out both; }
.tutor-shake { animation: tutor-shake .35s ease-in-out; }
.tutor-glow { animation: tutor-glow 2.4s ease-in-out infinite; }
.tutor-choice { transition: transform .15s ease, border-color .2s ease, background-color .2s ease; }
.tutor-choice:hover:not(:disabled) { transform: translateY(-1px); }
.tutor-choice:active:not(:disabled) { transform: scale(.985); }
.tutor-bar { transition: width .9s cubic-bezier(.22,.8,.3,1); }
@media (prefers-reduced-motion: reduce) { .tutor-rise, .tutor-fade, .tutor-pop, .tutor-shake, .tutor-glow { animation: none; } .tutor-bar, .tutor-choice { transition: none; } }
`;

function Onboarding({ presets, aiEnabled, initial, onSaved }) {
    const [grade, setGrade] = useState(initial?.grade ?? null);
    const [chosen, setChosen] = useState(initial?.subjects?.map((s) => s.label) ?? []);
    const [custom, setCustom] = useState('');
    const [notes, setNotes] = useState(initial?.notes ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const toggle = (label) => setChosen((c) => (c.includes(label) ? c.filter((x) => x !== label) : c.length < 6 ? [...c, label] : c));
    const addCustom = () => {
        const text = custom.trim();
        if (!text) return;
        if (!chosen.includes(text) && chosen.length < 6) setChosen([...chosen, text]);
        setCustom('');
    };

    async function build() {
        setBusy(true); setError(null);
        try {
            const d = await api('/api/tutor', { action: 'plan', grade, subjects: chosen, notes });
            onSaved(d);
        } catch (e) { setError(e.message); } finally { setBusy(false); }
    }

    return (
        <section className="tutor-rise space-y-8">
            <div>
                <h2 className="text-xl font-bold">באיזו כיתה אתם?</h2>
                <div className="mt-3 grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {GRADE_NAMES.map((name, i) => (
                        <button key={i} type="button" onClick={() => setGrade(i + 1)}
                            className={`tutor-choice rounded-lg border px-2 py-3 font-semibold ${grade === i + 1 ? 'border-sky-400 bg-sky-500/15 text-sky-200' : 'border-slate-700 hover:border-sky-500'}`}>
                            {name}
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-3">
                <h2 className="text-xl font-bold">מה לומדים? (עד 6)</h2>
                <div className="flex flex-wrap gap-2">
                    {presets.map((p) => {
                        const on = chosen.includes(p.label);
                        return (
                            <button key={p.id} type="button" onClick={() => toggle(p.label)} aria-pressed={on}
                                className={`tutor-choice rounded-full border px-4 py-1.5 text-sm ${on ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200 tutor-pop' : 'border-slate-700 hover:border-sky-500'}`}>
                                {on ? '✓ ' : ''}{p.label}
                            </button>
                        );
                    })}
                    {chosen.filter((l) => !presets.some((p) => p.label === l)).map((l) => (
                        <button key={l} type="button" onClick={() => toggle(l)} className="tutor-pop rounded-full border border-emerald-400 bg-emerald-500/15 px-4 py-1.5 text-sm text-emerald-200">
                            ✓ {l} ✕
                        </button>
                    ))}
                </div>
                <form onSubmit={(e) => { e.preventDefault(); addCustom(); }} className="flex gap-2">
                    <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={40} placeholder="מקצוע אחר, למשל: פרקי אבות"
                        className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2" />
                    <button type="submit" disabled={!custom.trim() || chosen.length >= 6} className="rounded-lg border border-slate-600 px-4 py-2 text-sm disabled:opacity-40">הוספה</button>
                </form>
            </div>

            <div className="space-y-3">
                <h2 className="text-xl font-bold">ספרו לי על החומר שלכם <span className="text-sm font-normal text-slate-400">(לא חובה)</span></h2>
                <p className="text-sm text-slate-400">שיעורי בית, ספר שאתם קוראים, מה המורה אמר השבוע. המורה הפרטי ילמד את זה וישתמש בזה בשיחה.</p>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={4}
                    placeholder="למשל: לומד את מסכת ברכות, פרק ראשון. יש מבחן בשברים ביום חמישי."
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 leading-relaxed" />
            </div>

            <div className="space-y-2">
                <button type="button" disabled={busy || !grade || chosen.length === 0} onClick={build}
                    className="tutor-choice rounded-lg bg-sky-600 px-6 py-3 font-semibold disabled:opacity-40">
                    {busy ? 'בונה את המסלול שלכם...' : 'בנו לי מסלול'}
                </button>
                {!aiEnabled && <p className="text-xs text-slate-400">בלי חיבור ל-AI יוצגו רק השיעורים שכבר נכתבו לכיתה ולמקצוע.</p>}
                {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            </div>
        </section>
    );
}

function SubjectCard({ subject, index, onOpen }) {
    const pct = Math.round(subject.progress * 100);
    return (
        <article className="tutor-rise rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4" style={{ animationDelay: `${index * 90}ms` }}>
            <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold">{subject.label}</h3>
                <span className="text-sm text-slate-400">{subject.mastered} / {subject.total} שיעורים שלטתם בהם</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div className="tutor-bar h-full rounded-full bg-gradient-to-l from-emerald-400 to-sky-500" style={{ width: `${Math.max(pct, 2)}%` }} />
            </div>
            {subject.needsAi && (
                <p className="rounded-lg bg-amber-500/10 text-amber-200 px-3 py-2 text-sm">
                    עדיין אין שיעורים מוכנים למקצוע הזה לכיתה הזו. כדי שהמערכת תתכנן אותו, צריך להפעיל יצירה עם AI.
                </p>
            )}
            {subject.planError && <p className="rounded-lg bg-rose-500/10 text-rose-200 px-3 py-2 text-sm">{subject.planError}</p>}
            {subject.units.map((unit) => (
                <div key={unit.id} className="space-y-2">
                    <h4 className="text-sm font-semibold text-slate-300">{unit.title}</h4>
                    <ul className="grid gap-2">
                        {unit.lessons.map((lesson, li) => (
                            <li key={`${unit.id}-${li}`}>
                                <button type="button" onClick={() => onOpen(subject.id, unit.id, li)}
                                    className="tutor-choice w-full flex items-center justify-between rounded-lg border border-slate-800 px-3 py-2.5 text-start hover:border-sky-500 hover:-translate-y-px">
                                    <span>{lesson.title ?? lesson.topic}</span>
                                    <span className="flex items-center gap-2">
                                        {lesson.kind === 'ai' && !lesson.ready && <span className="text-xs text-slate-400">ייכתב כשנפתח</span>}
                                        <Pill status={lesson.status} />
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </article>
    );
}

// Private chat with the AI teacher. The teacher knows the student's grade,
// subjects, and notes, and it leads with questions rather than answers.
function Chat({ aiEnabled }) {
    const [messages, setMessages] = useState(null);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const endRef = useRef(null);

    useEffect(() => {
        api('/api/tutor?chat=1').then((d) => setMessages(d.messages)).catch((e) => setError(e.message));
    }, []);
    useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

    async function send(event) {
        event.preventDefault();
        const message = text.trim();
        if (!message || busy) return;
        setBusy(true); setError(null);
        setMessages((m) => [...(m ?? []), { role: 'user', content: message, at: new Date().toISOString(), pending: true }]);
        setText('');
        try {
            const d = await api('/api/tutor', { action: 'chat', message });
            setMessages(d.messages);
        } catch (e) {
            setError(e.message);
            setMessages((m) => m.filter((x) => !x.pending));
            setText(message);
        } finally { setBusy(false); }
    }

    return (
        <section className="tutor-rise flex flex-col gap-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 min-h-[320px] max-h-[60vh] overflow-y-auto space-y-3">
                {messages === null && !error && <p className="text-slate-400">טוען את השיחה...</p>}
                {messages?.length === 0 && (
                    <p className="text-slate-400 leading-relaxed">
                        שלום! אני המורה הפרטי שלכם. שאלו אותי על כל דבר מהחומר שלכם, או ספרו לי מה קשה. אני לא אתן את התשובה מיד, אבל אעזור לכם להגיע אליה.
                    </p>
                )}
                {messages?.map((m, i) => (
                    <div key={i} className={`tutor-pop flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
                        <p className={`max-w-[85%] rounded-2xl px-4 py-2.5 leading-relaxed whitespace-pre-wrap ${m.role === 'user' ? 'bg-sky-600/30 text-sky-50' : 'bg-slate-800 text-slate-100'} ${m.pending ? 'opacity-60' : ''}`}>
                            {m.content}
                        </p>
                    </div>
                ))}
                {busy && (
                    <div className="flex justify-end">
                        <p className="rounded-2xl bg-slate-800 px-4 py-2.5 text-slate-400 animate-pulse">המורה חושב...</p>
                    </div>
                )}
                <div ref={endRef} />
            </div>
            {!aiEnabled && <p className="text-xs text-amber-300">הצ׳אט דורש הגדרת מפתח AI בשרת.</p>}
            <form onSubmit={send} className="flex gap-2">
                <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="שאלו את המורה..."
                    className="flex-1 rounded-full bg-slate-900 border border-slate-700 px-4 py-2.5 focus:border-sky-500 outline-none" />
                <button type="submit" disabled={busy || !text.trim()} className="tutor-choice rounded-full bg-sky-600 px-5 py-2.5 font-medium disabled:opacity-40">שליחה</button>
            </form>
            {error && <p role="alert" className="tutor-shake text-sm text-rose-300">{error}</p>}
        </section>
    );
}

export default function TutorPage() {
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [editing, setEditing] = useState(false);
    const [lessonId, setLessonId] = useState(null);
    const [opening, setOpening] = useState(false);
    const [view, setView] = useState('track');

    const load = () => api('/api/tutor').then(setData).catch((e) => setError(e.message));
    useEffect(() => { load(); }, []);

    async function openLesson(subjectId, unitId, index) {
        setOpening(true); setError(null);
        try {
            const d = await api('/api/tutor', { action: 'open-track-lesson', subjectId, unitId, index });
            setLessonId(d.id);
        } catch (e) { setError(e.message); } finally { setOpening(false); }
    }

    const track = data?.track;
    const showOnboarding = data && (!track || editing);

    return (
        <main className="mx-auto max-w-3xl px-4 py-10 space-y-6">
            <style>{MOTION}</style>
            <header className="tutor-fade">
                <h1 className="text-2xl font-bold">המורה האישי</h1>
                {track && !lessonId && (
                    <p className="mt-1 text-slate-400">המסלול שלכם לכיתה {GRADE_NAMES[track.grade - 1]}. לוחצים על שיעור כדי להתחיל.</p>
                )}
            </header>

            {error && <p role="alert" className="tutor-shake rounded-lg bg-rose-500/15 text-rose-300 px-4 py-2 text-sm">{error}</p>}
            {!data && !error && <p className="text-slate-400">טוען...</p>}

            {showOnboarding && (
                <Onboarding presets={data.presets} aiEnabled={data.aiEnabled} initial={track}
                    onSaved={(d) => { setData({ ...data, track: d }); setEditing(false); }} />
            )}

            {track && !editing && !lessonId && (
                <>
                    <nav className="flex items-center gap-2 border-b border-slate-800">
                        {[['track', 'המסלול שלי'], ['chat', 'שיחה עם המורה']].map(([id, label]) => (
                            <button key={id} type="button" onClick={() => setView(id)}
                                className={`px-4 py-2 text-sm ${view === id ? 'border-b-2 border-sky-400 text-sky-300' : 'text-slate-400'}`}>{label}</button>
                        ))}
                        <button type="button" onClick={() => setEditing(true)} className="ms-auto text-sm underline text-slate-400">שינוי כיתה או מקצועות</button>
                    </nav>
                    {view === 'track' && (
                        <>
                            {opening && <p className="text-sm text-sky-300 tutor-fade">פותח שיעור...</p>}
                            <div className="space-y-4">
                                {track.subjects.map((s, i) => <SubjectCard key={s.id} subject={s} index={i} onOpen={openLesson} />)}
                            </div>
                        </>
                    )}
                    {view === 'chat' && <Chat aiEnabled={Boolean(data?.aiEnabled)} />}
                </>
            )}

            {lessonId && (
                <LessonPage lessonId={lessonId} teacherAllowed={Boolean(data?.teacher)} onBack={() => { setLessonId(null); load(); }} />
            )}
        </main>
    );
}
