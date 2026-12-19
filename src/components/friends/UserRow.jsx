import { Link } from "react-router-dom";

import UserAvatar from "./UserAvatar";

/**
 * One user in a list: avatar, name, @username and an optional detail,
 * linking to the profile. Actions sit on the right on larger screens and
 * below the user, full width, on small ones; `inline` keeps a small action
 * (such as a menu button) on the right on every screen.
 */
function UserRow({ user, detail, inline = false, children }) {
    return (
        <li
            className={`
                flex
                rounded-2xl
                border
                border-white/10
                bg-[#15151D]
                transition
                hover:border-white/20
                ${inline
                    ? "items-center gap-3 p-3 sm:gap-6 sm:p-4"
                    : "flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6"}
            `}
        >
            <Link
                to={`/u/${encodeURIComponent(user.username)}`}
                className="group flex min-w-0 flex-1 items-center gap-3"
            >
                <UserAvatar user={user} />

                <div className="min-w-0">
                    <p className="truncate font-semibold leading-tight text-white transition group-hover:text-purple-300">
                        {user.name}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-zinc-400">
                        @{user.username}
                    </p>
                    {detail && (
                        <p className="mt-0.5 truncate text-xs text-zinc-500">
                            {detail}
                        </p>
                    )}
                </div>
            </Link>

            {children}
        </li>
    );
}

export function UserRowSkeleton() {
    return (
        <li
            aria-hidden="true"
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#15151D] p-4"
        >
            <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-white/10" />
            <div className="flex-1 space-y-2">
                <div className="h-3.5 w-32 animate-pulse rounded-full bg-white/10" />
                <div className="h-3 w-20 animate-pulse rounded-full bg-white/5" />
            </div>
        </li>
    );
}

export default UserRow;
