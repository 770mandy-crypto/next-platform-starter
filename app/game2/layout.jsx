export const metadata = {
    title: 'תופסים כוכבים',
    description: 'משחק ארקייד קצר: תפסי כוכבים שנופלים, הימנעי מפצצות ושברי שיא.'
};

export default function CatchLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew min-h-[100dvh] bg-slate-950 text-white">
            {children}
        </div>
    );
}
