export const metadata = {
    title: 'ווילי אקספרס',
    description: 'עיר פתוחה בתלת ממד: משלוחים ומשימות, אופנועים ומכוניות, אוטובוסים ומשטרה. עובד במחשב ובטלפון.'
};

export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false };

export default function DeliveryLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew bg-slate-950 text-white">
            {children}
        </div>
    );
}
