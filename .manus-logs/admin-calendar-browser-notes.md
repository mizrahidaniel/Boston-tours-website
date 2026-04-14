## 2026-04-13 admin calendar preview check

- The `/admin` preview now renders the new calendar-centered dashboard successfully while logged in as an admin.
- The calendar highlights operating days and the agenda lists 82 visible upcoming departures in chronological order.
- Selecting the MIT departure on Wednesday, 15 April updates the selected day summary to `2 salidas · 3 viajeros` and shows `Reservas del día: 3`.
- The selected MIT agenda card displays `3 viajeros · 3 reservas activas · 3/18 plazas`, confirming the attendee-count summary is wired into the admin agenda.
- The detail panel is present directly below the calendar/agenda section, indicating the reservation-contact workflow is reachable from the selected departure card.

Further inspection of the selected MIT departure confirms that the detail panel renders individual reservation cards in the live admin UI. Each card shows the booking reference, reservation-contact name, email address, group size, total amount, payment state, and an operations-notes block, which matches the agreed scope of contact-plus-party-size-and-notes rather than per-traveler records.
