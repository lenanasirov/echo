import { useEffect, useState } from "react";
import { FiCheck } from "react-icons/fi";
import { RiShareForwardLine } from "react-icons/ri";

// For pages without the clipboard API (no https) or without focus.
function copyWithSelection(text) {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();

    try {
        return document.execCommand("copy");
    } finally {
        field.remove();
    }
}

/**
 * Shares a link to the user's profile: the phone's share sheet where
 * there is one, otherwise the link is copied and the button says so.
 */
function ShareProfileButton({ user }) {
    const [message, setMessage] = useState("");

    useEffect(() => {
        if (!message) {
            return undefined;
        }

        const timer = setTimeout(() => setMessage(""), 2500);
        return () => clearTimeout(timer);
    }, [message]);

    const handleShare = async () => {
        const url = `${window.location.origin}/u/${encodeURIComponent(user.username)}`;

        if (navigator.share) {
            try {
                await navigator.share({ title: `${user.name} on Echo`, url });
                return;
            } catch (error) {
                // Closing the share sheet is not an error.
                if (error?.name === "AbortError") {
                    return;
                }
            }
        }

        try {
            await navigator.clipboard.writeText(url);
            setMessage("Link copied");
        } catch {
            setMessage(copyWithSelection(url) ? "Link copied" : "Couldn't copy the link");
        }
    };

    const copied = message === "Link copied";

    return (
        <div className="relative">
            <button
                type="button"
                onClick={handleShare}
                aria-label="Share profile"
                title="Share profile"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/30 text-zinc-300 backdrop-blur transition hover:border-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
            >
                {copied ? (
                    <FiCheck size={17} className="text-green-400" aria-hidden="true" />
                ) : (
                    <RiShareForwardLine size={18} aria-hidden="true" />
                )}
            </button>

            <span
                role="status"
                className={`pointer-events-none absolute left-1/2 top-full z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-[#1C1C26] px-3 py-1 text-xs text-zinc-200 shadow-lg transition ${message ? "opacity-100" : "opacity-0"}`}
            >
                {message}
            </span>
        </div>
    );
}

export default ShareProfileButton;
