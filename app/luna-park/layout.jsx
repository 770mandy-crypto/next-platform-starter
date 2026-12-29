export const metadata = {
    title: 'לונה פארק',
    description: 'לונה פארק בתלת-ממד: רכבות הרים ומתקנים, עבודה בפארק ומשחק עם חברים.'
};

export default function LunaParkLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew min-h-[100dvh] bg-sky-900 text-white">
            {children}
        </div>
    );
}
