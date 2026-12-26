export const metadata = {
    title: 'ווילי אקספרס',
    description: 'משחק משלוחים על אופנוע: אוספים הזמנות, עושים ווילי ומתחמקים מהמשטרה. עובד במחשב ובטלפון.'
};

export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false };

export default function DeliveryLayout({ children }) {
    return (
        <div dir="rtl" lang="he" className="font-hebrew bg-slate-950 text-white">
            {children}
        </div>
    );
}
