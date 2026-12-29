export const metadata = {
    title: 'הקמפוס של רופין',
    description: 'עולם תלת־ממדי פתוח שמסתובבים בו ברגל, בקמפוס רופין בעמק חפר.'
};

export default function RuppinLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew min-h-[100dvh] bg-sky-300 text-white">
            {children}
        </div>
    );
}
