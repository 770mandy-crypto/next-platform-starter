export const metadata = {
    title: 'נחש תלת-ממדי',
    description: 'נחש בתוך קובייה תלת-ממדית שאוסף ממתקים לפי הסדר שמופיע למעלה.'
};

export default function Snake3DLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew min-h-[100dvh] bg-slate-950 text-white">
            {children}
        </div>
    );
}
