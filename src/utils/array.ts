/**
 * Array manipulation utilities with full generic type support.
 */

/**
 * Splits an array into chunks of a specified size.
 * @param items - The array to chunk
 * @param size - The size of each chunk
 * @returns An array of arrays, each of the specified size
 */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  if (size <= 0) throw new RangeError("Chunk size must be positive");
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

/**
 * Returns unique elements from an array, optionally using a key function.
 * @param items - The array to deduplicate
 * @param keyFn - Optional function to extract a comparison key
 * @returns An array with duplicates removed
 */
export function unique<T>(items: readonly T[], keyFn?: (item: T) => string | number): T[] {
  if (!keyFn) {
    return [...new Set(items)];
  }
  const seen = new Set<string | number>();
  const result: T[] = [];
  for (const item of items) {
    const key = keyFn(item);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

/**
 * Groups array elements by a key extracted from each element.
 * @param items - The array to group
 * @param keyFn - Function that extracts the grouping key
 * @returns A record mapping keys to arrays of elements
 */
export function groupBy<T, K extends string | number>(
  items: readonly T[],
  keyFn: (item: T) => K
): Record<K, T[]> {
  const result = {} as Record<K, T[]>;
  for (const item of items) {
    const key = keyFn(item);
    if (!result[key]) {
      result[key] = [];
    }
    result[key].push(item);
  }
  return result;
}

/**
 * Flattens a nested array structure to a specified depth.
 * @param items - The nested array
 * @param depth - Maximum depth to flatten
 * @returns The flattened array
 */
export function flattenDeep<T>(items: readonly unknown[], depth: number = Infinity): T[] {
  const result: T[] = [];
  function recurse(arr: readonly unknown[], currentDepth: number): void {
    for (const item of arr) {
      if (Array.isArray(item) && currentDepth < depth) {
        recurse(item as readonly unknown[], currentDepth + 1);
      } else {
        result.push(item as T);
      }
    }
  }
  recurse(items, 0);
  return result;
}

/**
 * Creates a sliding window over an array.
 * @param items - The source array
 * @param windowSize - Size of each window
 * @returns An array of windows
 */
export function slidingWindow<T>(items: readonly T[], windowSize: number): T[][] {
  if (windowSize <= 0) throw new RangeError("Window size must be positive");
  if (windowSize > items.length) return [];
  const result: T[][] = [];
  for (let i = 0; i <= items.length - windowSize; i++) {
    result.push(items.slice(i, i + windowSize));
  }
  return result;
}

/**
 * Partitions an array into two arrays based on a predicate.
 * @param items - The array to partition
 * @param predicate - Function that determines the partition
 * @returns A tuple of [matching, nonMatching]
 */
export function partition<T>(
  items: readonly T[],
  predicate: (item: T) => boolean
): [T[], T[]] {
  const matching: T[] = [];
  const nonMatching: T[] = [];
  for (const item of items) {
    if (predicate(item)) {
      matching.push(item);
    } else {
      nonMatching.push(item);
    }
  }
  return [matching, nonMatching];
}

/**
 * Zips two arrays together into an array of tuples.
 * @param first - The first array
 * @param second - The second array
 * @returns An array of pairs
 */
export function zip<A, B>(first: readonly A[], second: readonly B[]): [A, B][] {
  const length = Math.min(first.length, second.length);
  const result: [A, B][] = [];
  for (let i = 0; i < length; i++) {
    result.push([first[i], second[i]]);
  }
  return result;
}
