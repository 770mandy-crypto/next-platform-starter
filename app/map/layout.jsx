export const metadata = {
    title: 'ארץ ישראל - עולם פתוח',
    description: 'מפת ארץ ישראל בתלת ממד עם בניינים, הרים וצילומי לוויין. הולכים, נוהגים וטסים בכל הארץ.'
};

export default function MapLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew h-[100dvh] overflow-hidden bg-slate-950 text-white">
            {children}
        </div>
    );
}
