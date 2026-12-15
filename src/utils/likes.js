// Who liked an Echo (issue #50): the API's likers in the app's shape, and
// the "Liked by ..." line under an Echo.

/** A liker from the API ({ id, name, username, avatar_url, liked_at }). */
export function mapLikerFromApi(liker) {
    return {
        id: liker.id,
        name: liker.name,
        username: liker.username,
        avatarUrl: liker.avatar_url ?? null,
        likedAt: liker.liked_at ?? null
    };
}

/** The like count, the viewer's like and the preview from a like or unlike. */
export function mapLikeSummaryFromApi(summary) {
    return {
        likes: Number(summary?.like_count ?? 0),
        likedByCurrentUser: Boolean(summary?.liked_by_current_user),
        recentLikers: (summary?.recent_likers ?? []).map(mapLikerFromApi)
    };
}

const isViewer = (liker, viewerId) =>
    viewerId !== null && viewerId !== undefined && String(liker.id) === String(viewerId);

/**
 * The parts of "Liked by ...", so names can be emphasised: an array of
 * { text, strong }. The newest liker is named ("you" for the viewer); with
 * two likers both are; with more, the rest are counted.
 * Returns [] when nobody has liked it.
 */
export function describeLikedBy(recentLikers = [], likeCount = 0, viewerId = null) {
    const count = Math.max(Number(likeCount) || 0, recentLikers.length);

    if (count === 0 || recentLikers.length === 0) {
        return [];
    }

    const nameOf = (liker) => (isViewer(liker, viewerId) ? "you" : liker.name);
    const parts = [{ text: "Liked by ", strong: false }, { text: nameOf(recentLikers[0]), strong: true }];

    if (count === 2 && recentLikers[1]) {
        parts.push({ text: " and ", strong: false }, { text: nameOf(recentLikers[1]), strong: true });
    } else if (count >= 2) {
        const others = count - 1;
        parts.push({ text: " and ", strong: false }, { text: `${others} ${others === 1 ? "other" : "others"}`, strong: true });
    }

    return parts;
}

/** "Liked by ..." as plain text, for labels. */
export function formatLikedBy(recentLikers, likeCount, viewerId) {
    return describeLikedBy(recentLikers, likeCount, viewerId).map((part) => part.text).join("");
}
