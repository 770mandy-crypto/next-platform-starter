import './hunt.css';

export const metadata = {
    title: 'ציד — מחבואים עם מפה חיה',
    description: 'משחק מחבואים לחברים: חדר עם קוד, קישור לטלפון, וכל שתי דקות סריקה של 30 שניות שבה כולם רואים את כולם על המפה.'
};

export const viewport = {
    colorScheme: 'only dark',
    themeColor: '#0b0b10',
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1, // a map you pinch should not zoom the page under it
    viewportFit: 'cover'
};

export default function HuntLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="hunt-root">
            {children}
        </div>
    );
}
