// Pages that take the whole phone screen for one task (making or editing
// an Echo) leave out the tab bar, so their own buttons sit at the bottom.
const FOCUS_PAGES = [/^\/create\/?$/, /^\/memory\/[^/]+\/edit\/?$/];

/** Whether the phone tab bar shows on this path. */
export function showsTabBar(pathname = "") {
    return !FOCUS_PAGES.some((pattern) => pattern.test(pathname));
}
