// Replies and @mentions in comments: pure rules, so they can be tested
// without a database. memoryService.js applies them.

import { NOTIFICATION_TYPE, sameId } from "./notificationRules.js";

// Characters a username may have, also where a mention ends: "@lena2,"
// mentions lena2.
const USERNAME_CHARACTER = /[A-Za-z0-9_.]/;

/**
 * The users mentioned in `content`: each of `users` ({ id, username })
 * whose "@username" appears in it, matched without regard to case, as a
 * whole name ("@lena" doesn't mention lena2). A dot right after a name
 * ends a sentence, so "@lena." mentions lena. Each user once, in the order
 * of `users`.
 */
export function findMentionedUsers(content, users = []) {
    const text = String(content ?? "");
    const lower = text.toLowerCase();

    return users.filter((user) => {
        const name = String(user?.username ?? "").toLowerCase();

        if (!name || /\s/.test(name)) {
            return false;
        }

        let from = 0;

        while (from <= lower.length) {
            const at = lower.indexOf(`@${name}`, from);

            if (at === -1) {
                return false;
            }

            const before = at === 0 ? "" : text[at - 1];
            const after = text.slice(at + name.length + 1);
            // A name can't start in the middle of a word or an email
            // address, and must end where the username does.
            const startsClean = before === "" || !USERNAME_CHARACTER.test(before);
            const endsClean = after === "" || !USERNAME_CHARACTER.test(after[0]) || /^\.(?![A-Za-z0-9_])/.test(after);

            if (startsClean && endsClean) {
                return true;
            }

            from = at + 1;
        }

        return false;
    });
}

/**
 * The comment a reply is saved under: the top comment of `parent`'s
 * thread (replies are one level deep), or null for a comment on the Echo.
 * `parent` is the row of the comment being answered, or undefined when it
 * doesn't exist; it must be on the same Echo, or the reply is refused.
 */
export function resolveReplyParent(parentId, parent, memoryId) {
    if (parentId === undefined || parentId === null || parentId === "") {
        return null;
    }

    if (!parent || !sameId(parent.memory_id, memoryId)) {
        const error = new Error("The comment you're replying to doesn't exist.");
        error.status = 404;
        error.code = "comment_not_found";
        throw error;
    }

    return parent.parent_id ?? parent.id;
}

/**
 * The reply a new comment answers, to quote it: the parent itself when the
 * parent is a reply, otherwise null (answering the top comment needs no
 * quote, since the reply sits right under it).
 */
export function resolveReplyTarget(parent) {
    if (!parent || parent.parent_id === null || parent.parent_id === undefined) {
        return null;
    }

    return parent.id;
}

/** Reads a parentId from a request: null, or a positive whole number. */
export function parseParentId(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const text = String(value);

    if (!/^[1-9][0-9]{0,18}$/.test(text)) {
        const error = new Error("Invalid comment to reply to.");
        error.status = 400;
        error.code = "invalid_parent_id";
        throw error;
    }

    return text;
}

/**
 * Who a new comment tells, and how: [{ userId, type }]. Each person once,
 * a reply first, then a mention, then "commented on your Echo":
 *
 * - the author of the comment it replies to (`repliedToId`): comment_reply;
 * - each mentioned user (`mentionedIds`): comment_mention;
 * - the Echo's owner (`ownerId`): memory_comment.
 *
 * Never the commenter, and only people who may fully see the Echo
 * (`canSee(userId)`), so nobody is told about one they can't open.
 */
export function planCommentNotifications({
    commenterId,
    ownerId,
    repliedToId = null,
    mentionedIds = [],
    canSee = () => true
}) {
    const plan = [];
    const told = new Set([String(commenterId)]);

    const tell = (userId, type) => {
        if (userId === null || userId === undefined || told.has(String(userId)) || !canSee(userId)) {
            return;
        }

        told.add(String(userId));
        plan.push({ userId, type });
    };

    tell(repliedToId, NOTIFICATION_TYPE.COMMENT_REPLY);
    mentionedIds.forEach((userId) => tell(userId, NOTIFICATION_TYPE.COMMENT_MENTION));
    tell(ownerId, NOTIFICATION_TYPE.MEMORY_COMMENT);

    return plan;
}

/**
 * After an edit, who is newly mentioned and should be told: mentioned now
 * (`mentionedIds`), not already told about this comment (`toldIds`), not
 * the commenter, and able to see the Echo.
 */
export function planEditedMentions({ commenterId, mentionedIds = [], toldIds = [], canSee = () => true }) {
    const told = new Set([String(commenterId), ...toldIds.map(String)]);

    return mentionedIds
        .filter((userId) => !told.has(String(userId)) && canSee(userId))
        .map((userId) => ({ userId, type: NOTIFICATION_TYPE.COMMENT_MENTION }));
}
