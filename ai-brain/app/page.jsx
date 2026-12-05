import Link from 'next/link';

const pillars = [
  ['01', 'AI Chat', 'שיחה עם זיכרון והבנת הקשר'],
  ['02', 'Deep Research', 'מחקר באינטרנט, השוואת מקורות וסיכומים'],
  ['03', 'AI Planner', 'הפיכת מטרה למשימות ותוכנית עבודה'],
  ['04', 'AI Agent', 'ביצוע משימות באמצעות כלים מאושרים'],
  ['05', 'Workspace', 'שמירת פרויקטים, קבצים ותוצאות'],
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-16 px-6 py-20">
      <header className="flex flex-col gap-6">
        <span className="text-sm tracking-widest text-emerald-400">PROJECT 001 · GLOBAL AI STARTUP</span>
        <h1 className="text-5xl font-bold leading-tight md:text-6xl">AI BRAIN</h1>
        <p className="max-w-2xl text-xl text-zinc-300">
          לא עוד צ׳אטבוט. מערכת שמקבלת מטרה, מבינה מה צריך לעשות, חוקרת, מתכננת ומבצעת — ומחכה
          לאישור שלך לפני כל פעולה חיצונית.
        </p>
        <div>
          <Link
            href="/chat"
            className="inline-block rounded-xl bg-emerald-500 px-6 py-3 font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            התחל עם מטרה
          </Link>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-5">
        {pillars.map(([n, title, text]) => (
          <div key={n} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="text-xs text-zinc-500">{n}</div>
            <h2 className="mt-2 font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-zinc-400">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
