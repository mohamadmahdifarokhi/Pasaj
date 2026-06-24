/**
 * scrollProgress.ts — scroll-to-floor mapping with hysteresis.
 *
 * Pure functions with no side effects; safe to unit-test and property-test.
 * Requirements: 1.3
 */

/**
 * Map a normalized scroll progress value to a floor index, with optional
 * hysteresis to prevent flickering when progress oscillates near a boundary.
 *
 * @param progress     Normalized scroll position in [0, 1].
 * @param floorCount   Total number of floors (must be ≥ 1).
 * @param currentFloor Current active floor index (used for hysteresis). Pass
 *                     `undefined` / -1 to skip hysteresis on the first call.
 * @param deadband     Fraction of a floor-segment that the progress must
 *                     cross past the boundary before switching floors.
 *                     Default 0.05 (5% of one floor's scroll band).
 * @returns Floor index in [0, floorCount - 1].
 */
export function progressToFloor(
  progress: number,
  floorCount: number,
  currentFloor?: number,
  deadband = 0.05,
): number {
  if (floorCount <= 0) return 0;

  // Clamp progress to [0, 1]
  const p = Math.max(0, Math.min(1, progress));

  // Raw floor (without hysteresis)
  const raw = Math.min(floorCount - 1, Math.floor(p * floorCount));

  // If no current floor provided, just return raw
  if (currentFloor === undefined || currentFloor < 0) {
    return raw;
  }

  // Width of one floor's progress segment
  const segmentWidth = 1 / floorCount;

  // Lower and upper boundary of the current floor segment
  const lowerBound = currentFloor * segmentWidth;
  const upperBound = lowerBound + segmentWidth;

  // Apply hysteresis: only advance to next floor once progress exceeds
  // the boundary by at least `deadband * segmentWidth`
  const hysteresisUp   = upperBound  + deadband * segmentWidth;
  const hysteresisDown = lowerBound  - deadband * segmentWidth;

  if (p >= hysteresisUp) {
    return Math.min(floorCount - 1, currentFloor + 1);
  }
  if (p < hysteresisDown) {
    return Math.max(0, currentFloor - 1);
  }

  // Within deadband — stay on current floor
  return Math.max(0, Math.min(floorCount - 1, currentFloor));
}
