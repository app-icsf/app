// Una insignia como la recibe la app.
import type { withBadge } from "./badge-rules";
import { absoluteUrl } from "./mobile-auth";

type Row = { name: string; description: string | null; tier: number; goal: number; unlocks: { unlockedAt: Date }[] };

export function mobileBadge(origin: string, item: ReturnType<typeof withBadge<Row>>) {
  const unlocked = item.unlocks.length > 0;
  return {
    name: item.name,
    emoji: item.emoji,
    image: item.image ? absoluteUrl(origin, item.image) : null,
    how: item.description,
    description: item.description,
    done: item.done,
    tier: item.tier,
    goal: item.goal,
    count: item.count,
    hint: unlocked ? null : item.hint,
    unlocked,
    unlockedAt: item.unlocks[0]?.unlockedAt.toISOString() ?? null,
  };
}
