// Shared shell for the /legal routes: motion and focus styles in one place.
// Motion is short and eased, and it is turned off for users who ask for
// reduced motion.

const LEGAL_MOTION_CSS = `
@keyframes lg-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes lg-dot { 0%, 80%, 100% { opacity: 0.25; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }
@keyframes lg-sheen { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.lg-rise { animation: lg-rise 0.55s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
.lg-stagger > * { animation: lg-rise 0.6s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
.lg-stagger > *:nth-child(2) { animation-delay: 0.08s; }
.lg-stagger > *:nth-child(3) { animation-delay: 0.16s; }
.lg-stagger > *:nth-child(4) { animation-delay: 0.24s; }
.lg-stagger > *:nth-child(5) { animation-delay: 0.32s; }

.lg-btn { transition: transform 0.2s ease, box-shadow 0.25s ease, filter 0.2s ease, background-color 0.2s ease; }
.lg-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 10px 28px rgba(212, 166, 74, 0.22); filter: brightness(1.04); }
.lg-btn:active:not(:disabled) { transform: translateY(0) scale(0.98); }
.lg-btn:disabled { opacity: 0.5; cursor: default; }

.lg-card { transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease; }
.lg-card:hover { transform: translateY(-3px); border-color: #d4a64a; box-shadow: 0 14px 34px rgba(0, 0, 0, 0.4); }

.lg-input, .lg-form input { transition: border-color 0.2s ease, box-shadow 0.2s ease; }
.lg-input:focus, .lg-form input:focus { outline: none; border-color: #d4a64a; box-shadow: 0 0 0 3px rgba(212, 166, 74, 0.18); }

.lg-typing { display: inline-flex; gap: 5px; padding: 4px 2px; }
.lg-typing span { width: 7px; height: 7px; border-radius: 50%; background: #d4a64a; animation: lg-dot 1.2s infinite ease-in-out; }
.lg-typing span:nth-child(2) { animation-delay: 0.15s; }
.lg-typing span:nth-child(3) { animation-delay: 0.3s; }

.lg-sheen { background: linear-gradient(90deg, #d4a64a 0%, #f4dca0 50%, #d4a64a 100%); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: lg-sheen 6s linear infinite; }

:focus-visible { outline: 2px solid #d4a64a; outline-offset: 3px; border-radius: 6px; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
`;

export default function LegalLayout({ children }) {
    return (
        <>
            <style dangerouslySetInnerHTML={{ __html: LEGAL_MOTION_CSS }} />
            {children}
        </>
    );
}
