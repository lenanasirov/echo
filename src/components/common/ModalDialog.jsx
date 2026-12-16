import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { FiX } from "react-icons/fi";

const FOCUSABLE = "button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex='-1'])";

/**
 * A centred dialog over the page. Escape, the close button and the
 * backdrop close it (not while `busy`); Tab stays inside it. Focus starts
 * on its first control, and the opener should take it back on close.
 */
function ModalDialog({ title, description, busy = false, onClose, children }) {
    const titleId = useId();
    const descriptionId = useId();
    const panelRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const busyRef = useRef(busy);

    useEffect(() => {
        onCloseRef.current = onClose;
        busyRef.current = busy;
    });

    useEffect(() => {
        const panel = panelRef.current;
        panel?.querySelector(FOCUSABLE)?.focus();

        const onKeyDown = (event) => {
            if (event.key === "Escape" && !busyRef.current) {
                event.preventDefault();
                onCloseRef.current();
                return;
            }

            if (event.key !== "Tab" || !panel) {
                return;
            }

            const focusable = [...panel.querySelectorAll(FOCUSABLE)];

            if (focusable.length === 0) {
                return;
            }

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            } else if (!panel.contains(document.activeElement)) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, []);

    return createPortal(
        <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 px-4 py-6 backdrop-blur-sm"
            onClick={(event) => {
                // Inside a card, a click would otherwise open the Echo.
                event.stopPropagation();

                if (!busy) {
                    onClose();
                }
            }}
        >
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
                onClick={(event) => event.stopPropagation()}
                className="relative my-auto w-full max-w-sm rounded-3xl border border-white/10 bg-[#15151D] p-5 text-center shadow-2xl shadow-black/40 sm:p-6"
            >
                <button
                    type="button"
                    onClick={onClose}
                    disabled={busy}
                    aria-label="Close"
                    className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/50 disabled:opacity-40"
                >
                    <FiX aria-hidden="true" />
                </button>

                <h2 id={titleId} className="px-8 text-lg font-semibold text-white">
                    {title}
                </h2>

                {description && (
                    <p id={descriptionId} className="mt-1 text-sm text-zinc-400">
                        {description}
                    </p>
                )}

                {children}
            </div>
        </div>,
        document.body
    );
}

export default ModalDialog;
