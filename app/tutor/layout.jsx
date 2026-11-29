export const metadata = {
    title: 'מורה אישי',
    description: 'מורה AI שמזהה איפה התקעתם, מסביר בדרך שמתאימה לכם, ומתרגל איתכם עד שליטה.'
};

export default function TutorLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew text-slate-100 bg-slate-950 min-h-[100dvh]">
            {children}
        </div>
    );
}
