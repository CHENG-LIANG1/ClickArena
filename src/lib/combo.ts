export type ComboTier = 0 | 1 | 2 | 3 | 4;

export function getComboTier(count: number): ComboTier {
  if (count < 2) return 0;
  if (count < 5) return 1;
  if (count < 12) return 2;
  if (count < 25) return 3;
  return 4;
}

export function keepFrozenOrder<T extends { id: string }>(items: T[], frozenIds: string[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const frozen = frozenIds.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
  const knownIds = new Set(frozenIds);
  return [...frozen, ...items.filter((item) => !knownIds.has(item.id))];
}
