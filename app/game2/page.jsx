import { CatchStars } from './catch-stars';

export default function CatchPage() {
    return (
        <main className="mx-auto flex min-h-[100dvh] max-w-lg flex-col items-center justify-center gap-4 p-4">
            <h1 className="text-2xl font-bold">תופסים כוכבים</h1>
            <CatchStars />
            <a href="/" className="text-sm text-slate-400 underline underline-offset-4 hover:text-white">
                חזרה לדף הבית
            </a>
        </main>
    );
}
