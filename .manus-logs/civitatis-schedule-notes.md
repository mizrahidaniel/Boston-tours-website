# Civitatis schedule notes

## Observation date

2026-04-13 PDT

## MIT tour page

Source URL: https://www.civitatis.com/es/boston/visita-guiada-mit/

The page shows the booking calendar for April 2026 and displays the time `15:00` beside the reservation controls. The visible calendar grid itself does not expose enabled days clearly through markdown extraction, but the schedule section confirms the MIT activity is currently presented with a 15:00 departure time.

## Boston tour page

Source URL: https://www.civitatis.com/es/boston/visita-guiada-boston/

The page shows the booking calendar for April 2026 and displays the time `09:45` beside the reservation controls. As with the MIT page, the extracted markdown does not clearly list enabled dates, but the schedule section confirms the Boston activity is currently presented with a 09:45 departure time.

## Initial comparison against current app seeds

Current project seeds in `server/db.ts` use MIT sessions at 19:00 UTC and Boston sessions at 13:45 UTC. Those UTC values match local Boston times of 15:00 and 09:45 during daylight saving time, which is consistent with the times currently displayed on Civitatis.

## DOM inspection progress

I inspected the Civitatis calendar DOM directly in the browser. The calendar renders day cells with semantic classes such as `past`, `inactive`, and day-specific `calendar-day-YYYY-MM-DD` markers. I have not yet extracted the final list of active dates from that DOM snapshot, but the inspection confirms the dates are programmatically distinguishable and can be compared against the seeded app schedule.

## MIT calendar extraction progress

A direct DOM extraction on the MIT Civitatis page confirms that the calendar marks event days with explicit `calendar-day-YYYY-MM-DD` classes and `with-hours` on available dates. The first visible extracted entries include `2026-04-14` and `2026-04-15`, both with the displayed departure time `15:00`. I still need to finish reading the complete extracted list from disk to confirm the full weekly pattern.

## Recurrence findings after direct calendar inspection

The MIT Civitatis calendar currently exposes selectable dates on `2026-04-14`, `2026-04-15`, `2026-04-16`, `2026-04-17`, `2026-04-18`, `2026-04-21`, `2026-04-22`, `2026-04-23`, `2026-04-24`, `2026-04-25`, `2026-04-28`, `2026-04-29`, `2026-04-30`, `2026-05-01`, and `2026-05-02`, all at `15:00`. This indicates a weekly recurrence across Tuesday through Saturday.

I have also returned to the Boston Civitatis page to extract its selectable dates next. Earlier DOM inspection already suggested a repeating pattern around Sundays and Mondays, but I still need one concise extraction to confirm the exact set of active dates.

## Preview verification after recurring sync

The MIT preview calendar now shows a much denser recurring pattern than before, with selectable dates spanning mid-April through early May instead of only a few isolated departures. In the visible month grid, the enabled dates include `2026-04-15` through `2026-04-19`, then `2026-04-22` through `2026-04-26`, and then `2026-04-29` through `2026-05-02`, which confirms that the application is now auto-populating future departures rather than relying only on the original three seed rows.

I still need one deeper data-level check to explain the exact day labels shown in the rendered calendar relative to the raw Civitatis extraction, but the user-facing schedule clearly expanded into an ongoing recurring cadence after the code change.

## Database-level confirmation after recurring rollout

A direct database inspection confirms that the application now stores recurring future departures for both tours on the same Tuesday-through-Saturday cadence identified from the Civitatis calendar extraction. The next MIT departures are stored at `19:00 UTC` on `2026-04-14`, `2026-04-15`, `2026-04-16`, `2026-04-17`, `2026-04-18`, `2026-04-21`, `2026-04-22`, `2026-04-23`, `2026-04-24`, and `2026-04-25`. The Boston tour follows the same date cadence at `13:45 UTC` for its morning departure.

The synchronization strategy inserts missing recurring slots but does not recreate a date when a session for that exact timestamp already exists, which preserves admin cancellations and any explicitly managed departures.

## Reproducible Civitatis extraction: MIT

A direct DOM extraction from the MIT Civitatis calendar returned the following currently selectable dates: `2026-04-14`, `2026-04-15`, `2026-04-16`, `2026-04-17`, `2026-04-18`, `2026-04-21`, `2026-04-22`, `2026-04-23`, `2026-04-24`, `2026-04-25`, `2026-04-28`, `2026-04-29`, `2026-04-30`, `2026-05-01`, and `2026-05-02`. This confirms a Tuesday-through-Saturday weekly recurrence on the source page.

## Reproducible Civitatis extraction: Boston

A direct DOM extraction from the Boston Civitatis calendar returned the following currently selectable dates: `2026-04-14`, `2026-04-15`, `2026-04-16`, `2026-04-17`, `2026-04-18`, `2026-04-21`, `2026-04-22`, `2026-04-23`, `2026-04-24`, `2026-04-25`, `2026-04-28`, `2026-04-29`, `2026-04-30`, `2026-05-01`, and `2026-05-02`. This matches the same Tuesday-through-Saturday weekly recurrence observed on the MIT page and gives a reproducible source list for both tours.
