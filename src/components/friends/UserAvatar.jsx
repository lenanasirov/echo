const SIZES = {
    tab: "h-7 w-7 text-sm",
    xs: "h-9 w-9 text-base",
    sm: "h-10 w-10 text-lg",
    md: "h-12 w-12 text-xl",
    lg: "h-28 w-28 text-5xl"
};

// Avatars are emoji in Echo; fall back to the name's first letter.
function UserAvatar({ user, size = "md" }) {
    const fallback = user?.name?.trim()?.[0]?.toUpperCase() ?? "?";

    return (
        <div
            aria-hidden="true"
            className={`
                flex
                shrink-0
                items-center
                justify-center
                rounded-full
                bg-linear-to-br
                from-purple-500
                to-pink-500
                font-semibold
                text-white
                ${SIZES[size] ?? SIZES.md}
            `}
        >
            {user?.avatar || fallback}
        </div>
    );
}

export default UserAvatar;
