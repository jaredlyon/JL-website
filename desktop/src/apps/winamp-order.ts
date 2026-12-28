export function nextTrack(count: number, current: number, seen: ReadonlySet<number> | null, repeat: boolean, roll: number): number | null {
  if (!seen) return current + 1 < count ? current + 1 : repeat ? 0 : null;
  const restart = seen.size === count;
  if (restart && !repeat) return null;

  let pick = Math.floor(roll * (restart ? Math.max(1, count - 1) : count - seen.size));
  for (let index = 0; index < count; index++) {
    if (restart ? count > 1 && index === current : seen.has(index)) continue;
    if (pick-- === 0) return index;
  }
  return null;
}
