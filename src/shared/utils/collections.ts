/**
 * Returns a new array with items shuffled using Fisher-Yates.
 */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Groups items into a Map keyed by `getKey(item)`, preserving item order.
 */
export function groupBy<T, K>(
  items: readonly T[],
  getKey: (item: T) => K
): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = getKey(item);
    const bucket = groups.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      groups.set(key, [item]);
    }
  }
  return groups;
}

/**
 * Indexes items into a Map keyed by `getKey(item)`.
 */
export function indexBy<T, K>(
  items: readonly T[],
  getKey: (item: T) => K
): Map<K, T> {
  const map = new Map<K, T>();
  for (const item of items) {
    map.set(getKey(item), item);
  }
  return map;
}

/**
 * Counts occurrences of each key returned by `getKey(item)`.
 */
export function countBy<T, K>(
  items: readonly T[],
  getKey: (item: T) => K
): Map<K, number> {
  const counts = new Map<K, number>();
  for (const item of items) {
    const key = getKey(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
