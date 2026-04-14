export function getAvailableSpots(maxAttendees: number, bookedAttendees: number) {
  return Math.max(0, maxAttendees - bookedAttendees);
}

export function hasEnoughCapacity(
  maxAttendees: number,
  bookedAttendees: number,
  attendeeCount: number,
) {
  return getAvailableSpots(maxAttendees, bookedAttendees) >= attendeeCount;
}

export function isBookingOpen(
  sessionStartsAtUtcMs: number,
  bookingCutoffHours: number,
  nowUtcMs = Date.now(),
) {
  return sessionStartsAtUtcMs - nowUtcMs >= bookingCutoffHours * 60 * 60 * 1000;
}

export function isEligibleForFreeCancellation(
  sessionStartsAtUtcMs: number,
  freeCancellationHours: number,
  nowUtcMs = Date.now(),
) {
  return sessionStartsAtUtcMs - nowUtcMs > freeCancellationHours * 60 * 60 * 1000;
}
