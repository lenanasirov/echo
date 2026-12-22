import { Link } from "react-router-dom";

import UserAvatar from "./UserAvatar";

/**
 * A list of users as one card, its rows split by thin lines. Menus opened
 * from a row may reach past the card, so it doesn't clip them.
 */
export function UserList({ className = "", children, ...props }) {
    return (
        <ul
            {...props}
            className={`divide-y divide-white/5 rounded-2xl border border-white/10 bg-[#15151D] ${className}`}
        >
            {children}
        </ul>
    );
}

/**
 * One user in a UserList: avatar, name, and "@username · detail" on one
 * line, linking to the profile. Actions sit on the right on larger
 * screens and below the user, full width, on small ones; `inline` keeps
 * small actions (such as a status and a menu button) on the right on
 * every screen.
 */
function UserRow({ user, detail, inline = false, children }) {
    return (
        <li
            className={`
                flex
                px-3
                py-3
                sm:px-4
                ${inline
                    ? "items-center gap-3"
                    : "flex-col gap-3 sm:flex-row sm:items-center sm:gap-6"}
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
                        {detail && (
                            <span className="text-zinc-500"> · {detail}</span>
                        )}
                    </p>
                </div>
            </Link>

            {children}
        </li>
    );
}

export function UserRowSkeleton() {
    return (
        <li aria-hidden="true" className="flex items-center gap-3 px-3 py-3 sm:px-4">
            <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-white/10" />
            <div className="flex-1 space-y-2">
                <div className="h-3.5 w-32 animate-pulse rounded-full bg-white/10" />
                <div className="h-3 w-20 animate-pulse rounded-full bg-white/5" />
            </div>
        </li>
    );
}

export default UserRow;
