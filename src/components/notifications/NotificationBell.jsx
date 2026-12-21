import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiBell } from "react-icons/fi";

import NotificationList from "./NotificationList";
import { describeUnreadCount, formatBadgeCount } from "../../utils/notifications";

function BellIcon({ count }) {
    const badge = formatBadgeCount(count);

    return (
        <span className="relative inline-flex">
            <FiBell aria-hidden="true" className="text-xl" />
            {badge && (
                <span
                    aria-hidden="true"
                    className="
                        absolute
                        -right-2.5
                        -top-2
                        min-w-5
                        rounded-full
                        bg-pink-500
                        px-1.5
                        py-0.5
                        text-center
                        text-[10px]
                        font-semibold
                        leading-none
                        text-white
                        ring-2
                        ring-[#0B0B10]
                    "
                >
                    {badge}
                </span>
            )}
        </span>
    );
}

const BELL_CLASSES = `
    flex
    h-10
    w-10
    items-center
    justify-center
    rounded-full
    text-zinc-400
    transition
    hover:bg-white/5
    hover:text-white
    focus-visible:outline-2
    focus-visible:outline-purple-400
`;

// Phones: the bell opens the Notifications page.
export function NotificationBellLink({ count, onClick }) {
    return (
        <Link
            to="/notifications"
            onClick={onClick}
            aria-label={describeUnreadCount(count)}
            className={BELL_CLASSES}
        >
            <BellIcon count={count} />
        </Link>
    );
}

// Desktop: the bell opens a panel under it.
function NotificationBell({ count }) {
    const [open, setOpen] = useState(false);
    const panelId = useId();
    const headingId = useId();
    const containerRef = useRef(null);
    const buttonRef = useRef(null);
    const headingRef = useRef(null);
    useEffect(() => {
        if (!open) {
            return undefined;
        }

        headingRef.current?.focus();

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                setOpen(false);
                buttonRef.current?.focus();
            }
        };

        const handlePointerDown = (event) => {
            if (!containerRef.current?.contains(event.target)) {
                setOpen(false);
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        document.addEventListener("pointerdown", handlePointerDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.removeEventListener("pointerdown", handlePointerDown);
        };
    }, [open]);

    return (
        <div ref={containerRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-label={describeUnreadCount(count)}
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                className={`${BELL_CLASSES} ${open ? "bg-white/5 text-white" : ""}`}
            >
                <BellIcon count={count} />
            </button>

            {open && (
                <div
                    id={panelId}
                    role="dialog"
                    aria-labelledby={headingId}
                    className="
                        absolute
                        right-0
                        top-full
                        z-50
                        mt-3
                        flex
                        max-h-[min(32rem,calc(100vh-8rem))]
                        w-[26rem]
                        max-w-[calc(100vw-2rem)]
                        flex-col
                        rounded-3xl
                        border
                        border-white/10
                        bg-[#15151D]
                        shadow-2xl
                        shadow-black/50
                    "
                >
                    <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                        <h2
                            id={headingId}
                            ref={headingRef}
                            tabIndex={-1}
                            className="font-semibold text-white outline-none"
                        >
                            Notifications
                        </h2>
                        <Link
                            to="/notifications"
                            onClick={() => setOpen(false)}
                            className="text-sm text-purple-300 transition hover:text-purple-200"
                        >
                            See all
                        </Link>
                    </div>

                    <div className="quiet-scrollbar overflow-y-auto overscroll-contain p-2 [--surface:#15151D]">
                        <NotificationList onNavigate={() => setOpen(false)} />
                    </div>
                </div>
            )}
        </div>
    );
}

export default NotificationBell;
