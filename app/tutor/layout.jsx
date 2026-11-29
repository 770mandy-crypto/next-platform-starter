export const metadata = {
    title: 'מורה אישי',
    description: 'מורה AI שמזהה איפה התקעתם, מסביר בדרך שמתאימה לכם, ומתרגל איתכם עד שליטה.',
    manifest: '/tutor-manifest.webmanifest',
    appleWebApp: { capable: true, title: 'המורה האישי', statusBarStyle: 'black-translucent' },
    icons: { icon: '/tutor-icon.svg', apple: '/tutor-icon.svg' }
};

export default function TutorLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew text-slate-100 bg-slate-950 min-h-[100dvh]">
            {children}
        </div>
    );
}
