import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";

/**
 * A centered confirmation dialog. Escape and the backdrop cancel, and
 * focus starts on the safe choice.
 */
function ConfirmDialog({
    open,
    title,
    description,
    confirmLabel,
    pendingLabel,
    cancelLabel = "Cancel",
    isPending = false,
    tone = "danger",
    onConfirm,
    onCancel
}) {
    const titleId = useId();
    const descriptionId = useId();
    const cancelRef = useRef(null);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        cancelRef.current?.focus();

        const onKeyDown = (event) => {
            if (event.key === "Escape" && !isPending) {
                onCancel();
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [open, isPending, onCancel]);

    const confirmClass = tone === "danger"
        ? "bg-red-500 hover:bg-red-600"
        : "bg-linear-to-r from-purple-500 to-pink-500 hover:opacity-90";

    return createPortal(
        <AnimatePresence>
            {open && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-5 backdrop-blur-sm"
                    onClick={() => !isPending && onCancel()}
                >
                    <motion.div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby={titleId}
                        aria-describedby={description ? descriptionId : undefined}
                        initial={{ opacity: 0, scale: 0.96, y: 8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 8 }}
                        transition={{ duration: 0.15 }}
                        onClick={(event) => event.stopPropagation()}
                        className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#15151D] p-6 text-center shadow-2xl shadow-black/40"
                    >
                        <h2 id={titleId} className="text-lg font-semibold text-white">
                            {title}
                        </h2>

                        {description && (
                            <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-zinc-400">
                                {description}
                            </p>
                        )}

                        <div className="mt-6 grid grid-cols-2 gap-3">
                            <button
                                ref={cancelRef}
                                type="button"
                                onClick={onCancel}
                                disabled={isPending}
                                className="rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {cancelLabel}
                            </button>

                            <button
                                type="button"
                                onClick={onConfirm}
                                disabled={isPending}
                                className={`rounded-full px-4 py-2.5 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${confirmClass}`}
                            >
                                {isPending ? pendingLabel ?? confirmLabel : confirmLabel}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}

export default ConfirmDialog;
