'use client';

import { useEffect, useState } from 'react';

const GRADE_NAMES = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ז׳', 'ח׳', 'ט׳', 'י׳', 'י״א', 'י״ב'];
const SUBJECTS = [['math', 'מתמטיקה'], ['hebrew', 'עברית'], ['english', 'אנגלית'], ['science', 'מדעים']];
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

export default function TutorPage() {
    const [data, setData] = useState(null);
    const [grade, setGrade] = useState(null);
    const [subject, setSubject] = useState(null);
    const [curriculum, setCurriculum] = useState(null);
    const [lessonId, setLessonId] = useState(null);
    const [topic, setTopic] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => { api('/api/tutor').then(setData).catch((e) => setError(e.message)); }, []);
    useEffect(() => {
        if (!grade || !subject) return;
        setCurriculum(null);
        api(`/api/tutor?grade=${grade}&subject=${subject}`).then(setCurriculum).catch((e) => setError(e.message));
    }, [grade, subject]);

    async function generate(event) {
        event.preventDefault();
        setBusy(true); setError(null);
        try {
            const d = await api('/api/tutor', { action: 'generate', grade, subject, topic });
            setLessonId(d.id);
        } catch (e) { setError(e.message); } finally { setBusy(false); }
    }

    const crumbs = [
        grade && <button key="g" type="button" onClick={() => { setGrade(null); setSubject(null); setLessonId(null); }} className="underline">כיתה {GRADE_NAMES[grade - 1]}</button>,
        subject && <button key="s" type="button" onClick={() => { setSubject(null); setLessonId(null); }} className="underline">{SUBJECTS.find(([id]) => id === subject)[1]}</button>
    ].filter(Boolean);

    return (
        <main className="mx-auto max-w-3xl px-4 py-10 space-y-6">
            <header>
                <h1 className="text-2xl font-bold">המורה האישי</h1>
                <nav className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-400">
                    <button type="button" onClick={() => { setGrade(null); setSubject(null); setLessonId(null); }} className="underline">כל הכיתות</button>
                    {crumbs.map((c, i) => <span key={i} className="flex items-center gap-2">/ {c}</span>)}
                </nav>
            </header>

            {error && <p role="alert" className="rounded-lg bg-rose-500/15 text-rose-300 px-4 py-2 text-sm">{error}</p>}

            {!grade && data && (
                <section className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {data.grades.map((g) => (
                        <button key={g.grade} type="button" onClick={() => setGrade(g.grade)}
                            className="rounded-xl border border-slate-700 p-4 text-center hover:border-sky-500">
                            <span className="block text-2xl font-bold">{GRADE_NAMES[g.grade - 1]}</span>
                            <span className="block text-xs text-slate-400 mt-1">{g.lessons ? `${g.lessons} שיעורים` : 'ליצירה עם AI'}</span>
                        </button>
                    ))}
                </section>
            )}

            {grade && !subject && (
                <section className="grid gap-3 sm:grid-cols-2">
                    {SUBJECTS.map(([id, label]) => (
                        <button key={id} type="button" onClick={() => setSubject(id)} className="rounded-xl border border-slate-700 p-5 text-start hover:border-sky-500">
                            <span className="text-lg font-semibold">{label}</span>
                        </button>
                    ))}
                </section>
            )}

            {grade && subject && !lessonId && (
                <section className="space-y-6">
                    {!curriculum && <p className="text-slate-400">טוען...</p>}
                    {curriculum?.units.map((u) => (
                        <div key={u.id} className="space-y-2">
                            <h2 className="font-semibold">{u.title}</h2>
                            <ul className="grid gap-2">
                                {u.lessons.map((l) => (
                                    <li key={l.id}>
                                        <button type="button" onClick={() => setLessonId(l.id)} className="w-full flex items-center justify-between rounded-lg border border-slate-800 p-3 text-start hover:border-sky-500">
                                            <span>{l.title}</span><Pill status={l.status} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                    {curriculum?.generated.length > 0 && (
                        <div className="space-y-2">
                            <h2 className="font-semibold">נוצר עם AI</h2>
                            <ul className="grid gap-2">
                                {curriculum.generated.map((l) => (
                                    <li key={l.id}>
                                        <button type="button" onClick={() => setLessonId(l.id)} className="w-full flex items-center justify-between rounded-lg border border-slate-800 p-3 text-start hover:border-sky-500">
                                            <span>{l.title}</span><Pill status={l.status} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {curriculum && (
                        <form onSubmit={generate} className="rounded-xl border border-dashed border-slate-600 p-4 space-y-3">
                            <p className="font-semibold">צרו שיעור חדש עם AI</p>
                            <p className="text-sm text-slate-400">כתבו נושא. המערכת תכין שיעור, שקפים ומבחן, ותבדוק שכל טעות מוגדרת לפני שהשיעור נשמר.</p>
                            <div className="flex gap-2">
                                <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="למשל: חיבור עם העברה עד 100" maxLength={120}
                                    className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2" />
                                <button type="submit" disabled={busy || topic.trim().length < 3} className="rounded-lg bg-sky-600 px-4 py-2 font-medium disabled:opacity-40">
                                    {busy ? 'יוצר...' : 'צרו'}
                                </button>
                            </div>
                        </form>
                    )}
                </section>
            )}

            {lessonId && (
                <LessonPage lessonId={lessonId} teacherAllowed={Boolean(data?.teacher)} onBack={() => setLessonId(null)} />
            )}
        </main>
    );
}
