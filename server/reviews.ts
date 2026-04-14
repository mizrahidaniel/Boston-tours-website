export type ReviewEligibilityReason =
  | "eligible"
  | "already_reviewed"
  | "booking_not_confirmed"
  | "booking_not_paid"
  | "tour_not_finished";

export function getReviewEligibility(input: {
  bookingStatus: string;
  paidAt?: Date | null;
  sessionEndsAtUtcMs?: number | null;
  hasExistingReview: boolean;
  now?: number;
}) {
  if (input.hasExistingReview) {
    return { canLeaveReview: false, reason: "already_reviewed" as const };
  }

  if (input.bookingStatus !== "confirmed") {
    return { canLeaveReview: false, reason: "booking_not_confirmed" as const };
  }

  if (!input.paidAt) {
    return { canLeaveReview: false, reason: "booking_not_paid" as const };
  }

  if (!input.sessionEndsAtUtcMs || input.sessionEndsAtUtcMs > (input.now ?? Date.now())) {
    return { canLeaveReview: false, reason: "tour_not_finished" as const };
  }

  return { canLeaveReview: true, reason: "eligible" as const };
}

export function getReviewEligibilityMessage(reason: ReviewEligibilityReason) {
  switch (reason) {
    case "already_reviewed":
      return "Ya has dejado una reseña para este tour.";
    case "booking_not_confirmed":
    case "booking_not_paid":
      return "Solo las reservas pagadas y confirmadas pueden dejar reseñas.";
    case "tour_not_finished":
      return "Podrás dejar tu reseña cuando la salida haya finalizado.";
    case "eligible":
      return "Ya puedes compartir tu experiencia.";
    default:
      return "No es posible dejar una reseña para esta reserva todavía.";
  }
}

export function formatRatingText(averageRating: number | null) {
  if (averageRating === null) {
    return "Sin reseñas";
  }

  return `${averageRating.toFixed(1).replace(".", ",")} / 5`;
}
