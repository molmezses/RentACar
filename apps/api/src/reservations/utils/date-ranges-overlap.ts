export function dateRangesOverlap(
  firstStart: Date,
  firstEnd: Date,
  secondStart: Date,
  secondEnd: Date,
): boolean {
  return (
    firstStart < secondEnd &&
    firstEnd > secondStart
  );
}
