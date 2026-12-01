export const metadata = {
    title: 'נחש הממתקים',
    description: 'נחש שאוסף ממתקים לפי הסדר שמופיע למעלה. ממתק בצבע לא נכון מקצר את הנחש.'
};

export default function SnakeLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew min-h-[100dvh] bg-slate-950 text-white">
            {children}
        </div>
    );
}
