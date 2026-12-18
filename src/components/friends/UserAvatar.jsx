import { useState } from "react";

const SIZES = {
    mini: "h-6 w-6 text-[10px]",
    tab: "h-7 w-7 text-sm",
    xs: "h-9 w-9 text-base",
    sm: "h-10 w-10 text-lg",
    md: "h-12 w-12 text-xl",
    lg: "h-28 w-28 text-5xl",
    xl: "h-36 w-36 text-6xl",
    // Fills its parent, as the label of the profile record.
    label: "h-full w-full text-5xl sm:text-6xl"
};

/**
 * A user's profile photo, or the first letter of their name when they
 * have none (or it fails to load). Decorative: the user's name is always
 * shown next to it.
 */
function UserAvatar({ user, size = "md", className = "", style }) {
    const [failedUrl, setFailedUrl] = useState(null);
    const photoUrl = user?.avatarUrl && user.avatarUrl !== failedUrl
        ? user.avatarUrl
        : null;
    const fallback = user?.name?.trim()?.[0]?.toUpperCase() ?? "?";

    return (
        <div
            aria-hidden="true"
            style={style}
            className={`
                flex
                shrink-0
                items-center
                justify-center
                overflow-hidden
                rounded-full
                bg-linear-to-br
                from-purple-500
                to-pink-500
                font-semibold
                text-white
                ${SIZES[size] ?? SIZES.md}
                ${className}
            `}
        >
            {photoUrl ? (
                <img
                    src={photoUrl}
                    alt=""
                    draggable="false"
                    onError={() => setFailedUrl(photoUrl)}
                    className="h-full w-full object-cover"
                />
            ) : (
                fallback
            )}
        </div>
    );
}

export default UserAvatar;
