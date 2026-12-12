import { StockWatchlist } from 'components/stocks/watchlist';

export const metadata = {
    title: 'רשימת מעקב מניות'
};

export default function StocksPage() {
    return (
        <main dir="rtl" className="mx-auto max-w-4xl px-4 py-10">
            <h1 className="text-2xl font-bold">רשימת מעקב מניות</h1>
            <p className="mt-2 text-sm text-slate-600">
                הוסף טיקרים (למשל AAPL, TEVA.TA) וראה מחיר, שינוי יומי וטווח שנתי. הנתונים מתעדכנים כל דקה ועשויים להתעכב.
                המידע הוא לצורך מעקב בלבד ואינו ייעוץ השקעות.
            </p>
            <StockWatchlist />
        </main>
    );
}
