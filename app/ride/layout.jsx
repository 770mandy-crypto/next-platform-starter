export const metadata = {
    title: 'פדלים בניו יורק',
    description: 'טסים מעל מנהטן, נוחתים על האופניים ורוכבים ברחובות האמיתיים של ניו יורק, ישר בדפדפן.'
};

export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false };

export default function RideLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew fixed inset-0 overflow-hidden bg-slate-900 text-white">
            {children}
        </div>
    );
}
