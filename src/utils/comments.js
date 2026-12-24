// Replies and @mentions in comments, on the client.

const USERNAME_CHARACTER = /[A-Za-z0-9_.]/;
const time = (comment) => new Date(comment.createdAt).getTime() || 0;
const byTime = (a, b) => time(a) - time(b) || Number(a.id) - Number(b.id);

/**
 * Comments as threads: [{ comment, replies }], oldest first, each top
 * comment with its replies (oldest first) under it. A reply whose top
 * comment isn't loaded is shown as a top comment.
 */
export function groupCommentThreads(comments = []) {
    const ids = new Set(comments.map((comment) => String(comment.id)));
    const repliesByParent = new Map();
    const tops = [];

    [...comments].sort(byTime).forEach((comment) => {
        const parentId = comment.parentId == null ? null : String(comment.parentId);

        if (parentId && ids.has(parentId)) {
            if (!repliesByParent.has(parentId)) {
                repliesByParent.set(parentId, []);
            }
            repliesByParent.get(parentId).push(comment);
        } else {
            tops.push(comment);
        }
    });

    return tops.map((comment) => ({ comment, replies: repliesByParent.get(String(comment.id)) ?? [] }));
}

/** Where "@name" starting at `at` in `text` is a whole mention of `name`. */
function isWholeMention(text, at, name) {
    const before = at === 0 ? "" : text[at - 1];
    const after = text.slice(at + name.length + 1);

    return (before === "" || !USERNAME_CHARACTER.test(before))
        && (after === "" || !USERNAME_CHARACTER.test(after[0]) || /^\.(?![A-Za-z0-9_])/.test(after));
}

/**
 * A comment's text in pieces for showing it: [{ text }] and, for each
 * mention the server found, [{ text: "@lena2", username: "lena2" }], so
 * it can link to their profile. Only those mentions are linked; any other
 * "@word" stays plain text.
 */
export function splitMentions(content, mentions = []) {
    const text = String(content ?? "");
    const names = [...new Set(mentions.map((mention) => String(mention?.username ?? "")).filter(Boolean))]
        // Longest first, so "@lena2" isn't read as "@lena".
        .sort((a, b) => b.length - a.length);
    const parts = [];
    let plain = "";
    let index = 0;

    while (index < text.length) {
        const name = text[index] === "@"
            ? names.find((candidate) => text.slice(index + 1, index + 1 + candidate.length).toLowerCase() === candidate.toLowerCase()
                && isWholeMention(text, index, candidate))
            : null;

        if (name) {
            if (plain) {
                parts.push({ text: plain });
                plain = "";
            }
            parts.push({ text: text.slice(index, index + name.length + 1), username: name });
            index += name.length + 1;
        } else {
            plain += text[index];
            index += 1;
        }
    }

    if (plain) {
        parts.push({ text: plain });
    }

    return parts;
}

/**
 * The @mention being typed just before the cursor: { query, start }
 * (start is where the "@" is), or null when the cursor isn't right after
 * "@" and a partial name at the start of a word.
 */
export function getMentionQuery(text, caret = String(text ?? "").length) {
    const before = String(text ?? "").slice(0, caret);
    const match = /(^|[^A-Za-z0-9_.])@([A-Za-z0-9_.]{0,30})$/.exec(before);

    if (!match) {
        return null;
    }

    return { query: match[2], start: caret - match[2].length - 1 };
}

/**
 * The people to suggest for `query`: those whose username or name starts
 * with it (or a word of the name does), up to `limit`, as given.
 */
export function filterMentionCandidates(candidates = [], query = "", limit = 6) {
    const wanted = String(query).toLowerCase();

    return candidates
        .filter((person) => {
            if (!wanted) {
                return true;
            }

            const username = String(person.username ?? "").toLowerCase();
            const words = String(person.name ?? "").toLowerCase().split(/\s+/);

            return username.startsWith(wanted) || words.some((word) => word.startsWith(wanted));
        })
        .slice(0, limit);
}

/**
 * The text with the "@query" being typed (from `start` to `caret`)
 * replaced by "@username ", and where the cursor goes: { text, caret }.
 */
export function insertMention(text, start, caret, username) {
    const value = String(text ?? "");
    const mention = `@${username} `;
    const after = value.slice(caret).replace(/^ /, "");

    return { text: `${value.slice(0, start)}${mention}${after}`, caret: start + mention.length };
}

/** What a reply starts with: "@username ", or "" for your own comment. */
export function getReplyPrefill(comment, viewerId) {
    const username = comment?.user?.username;

    if (!username || String(comment.user.id) === String(viewerId) || /\s/.test(username)) {
        return "";
    }

    return `@${username} `;
}

/**
 * The reply a reply answers, to quote above it: null for a comment that
 * answers the top comment (or nothing), or when that reply is gone.
 */
export function getReplyQuote(comment, comments = []) {
    if (comment?.replyToId == null) {
        return null;
    }

    return comments.find((other) => String(other.id) === String(comment.replyToId)) ?? null;
}
