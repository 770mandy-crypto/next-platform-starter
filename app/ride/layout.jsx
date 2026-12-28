export const metadata = {
    title: 'פדלים בניו יורק',
    description: 'אופניים או קורקינט ברחובות האמיתיים של ניו יורק, מוושינגטון סקוור עד טיימס סקוור, ישר בדפדפן.'
};

export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false };

export default function RideLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew fixed inset-0 overflow-hidden bg-slate-900 text-white">
            {children}
        </div>
    );
}
