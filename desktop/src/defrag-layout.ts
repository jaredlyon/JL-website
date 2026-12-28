export function activityLevel(count: number): number {
  return count === 0 ? 0 : count < 10 ? 1 : count < 30 ? 2 : count < 100 ? 3 : 4;
}

export function shuffledDays(count: number): number[] {
  const days = Array.from({ length: count }, (_, day) => day);
  let seed = 98;
  for (let i = count - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = Math.floor(seed / 0x100000000 * (i + 1));
    [days[i], days[j]] = [days[j], days[i]];
  }
  return days;
}

export function orderSteps(shuffled: readonly number[]): Array<readonly [number, number]> {
  const days = shuffled.slice();
  const at = new Array<number>(days.length);
  days.forEach((day, i) => { at[day] = i; });
  const swaps: Array<readonly [number, number]> = [];
  for (let i = 0; i < days.length; i++) {
    const j = at[i];
    if (i === j) continue;
    swaps.push([i, j]);
    at[days[i]] = j;
    [days[i], days[j]] = [days[j], days[i]];
  }
  return swaps;
}

export function contributionStats(counts: readonly number[]) {
  let total = 0;
  let busiestDay = 0;
  let longestStreak = 0;
  let currentStreak = 0;
  counts.forEach((count, day) => {
    total += count;
    if (count > counts[busiestDay]) busiestDay = day;
    currentStreak = count > 0 ? currentStreak + 1 : 0;
    longestStreak = Math.max(longestStreak, currentStreak);
  });
  return { total, busiestDay, longestStreak, currentStreak };
}
