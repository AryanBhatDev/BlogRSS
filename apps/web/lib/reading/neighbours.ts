import type { PostSummary } from "@repo/api-types";

type Place = Pick<PostSummary, "id" | "sortAt">;

/** Whether a comes after b in a river: newest first, then highest id (GET /posts). */
function isAfter(a: Place, b: Place) {
  const gap = Date.parse(a.sortAt) - Date.parse(b.sortAt);
  return gap === 0 ? a.id < b.id : gap < 0;
}

/**
 * The posts either side of one in a river. A post that isn't in the river
 * any more (read, then Unread was reloaded) is placed by its time.
 * `needsMore`: the next post is on a page that isn't loaded yet.
 */
export function neighbours<T extends Place>(river: T[], here: Place, hasMore: boolean) {
  const at = river.findIndex((p) => p.id === here.id);
  const after = at >= 0 ? at + 1 : river.findIndex((p) => isAfter(p, here));
  const beyond = after === -1; // Older than everything loaded.
  const next = beyond ? null : (river[after] ?? null);
  const before = beyond ? river.length - 1 : (at >= 0 ? at : after) - 1;
  return {
    previous: beyond && hasMore ? null : (river[before] ?? null),
    next,
    needsMore: next === null && hasMore,
  };
}
