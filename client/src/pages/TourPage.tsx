import { useAuth } from "@/_core/hooks/useAuth";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import ReviewStars from "@/components/ReviewStars";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { buildEmbeddedCheckoutPath, persistEmbeddedCheckoutSession } from "@/lib/accountUi";
import { applyTourSeo } from "@/lib/homeSeo";
import { shouldAutoScrollToReservation, syncReservationHash } from "@/lib/reservationResume";
import { getLoginUrl } from "@/const";
import { ArrowLeft, CalendarDays, Clock3, Loader2, MapPin, Minus, Plus, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  BABY_BOOKING_DESCRIPTION,
  BOOKING_AGE_SUMMARY,
  calculateBookingTotalCents,
  CHILD_BOOKING_DESCRIPTION,
  formatBookingPartyLabel,
  getTotalAttendees,
  MAX_BOOKING_ATTENDEES,
  MIN_PARTICIPANTS_NOTICE,
  normalizeBookingParty,
} from "../../../shared/booking";

function clampPartyCount(value: number, maxAllowed = MAX_BOOKING_ATTENDEES) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(maxAllowed, Math.trunc(value)));
}

function clampBookingParty(
  party: { adults: number; kids: number; babies: number },
  maxAllowed = MAX_BOOKING_ATTENDEES,
) {
  const normalized = normalizeBookingParty(party, 1);
  if (getTotalAttendees(normalized) <= maxAllowed) {
    return normalized;
  }

  const next = { ...normalized };
  let overflow = getTotalAttendees(next) - maxAllowed;

  for (const key of ["babies", "kids", "adults"] as const) {
    if (overflow <= 0) break;
    const minimum = key === "adults" ? 1 : 0;
    const reducible = Math.max(0, next[key] - minimum);
    const reduction = Math.min(reducible, overflow);
    next[key] -= reduction;
    overflow -= reduction;
  }

  return next;
}

function toDateKey(timestamp: number) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(timestamp));
}

function formatPrice(cents: number, currency: string) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

function formatDateTime(timestamp: number) {
  return new Date(timestamp).toLocaleString("es-ES", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/New_York",
  });
}

const TOUR_SCHEDULES: Record<string, { timeLabel: string; durationLabel: string }> = {
  "visita-guiada-boston": {
    timeLabel: "9:45–12:30",
    durationLabel: "2 h 45 min",
  },
  "visita-guiada-mit": {
    timeLabel: "3:00–4:30",
    durationLabel: "1 h 30 min",
  },
};

function getTourSchedule(slug: string, durationMinutes: number) {
  return TOUR_SCHEDULES[slug] ?? {
    timeLabel: "Consulta el horario disponible",
    durationLabel: `${Math.floor(durationMinutes / 60)} h ${durationMinutes % 60} min`.replace(/^0 h /, ""),
  };
}

function getReservationIntent() {
  const searchParams = new URLSearchParams(window.location.search);
  const rawSessionId = Number(searchParams.get("session"));
  const rawAttendeeCount = Number(searchParams.get("attendees"));
  const rawAdults = Number(searchParams.get("adults"));
  const rawKids = Number(searchParams.get("kids"));
  const rawBabies = Number(searchParams.get("babies"));
  const hasPartyBreakdown = ["adults", "kids", "babies"].some(key => searchParams.has(key));
  const fallbackAttendeeCount = Number.isInteger(rawAttendeeCount) && rawAttendeeCount > 0
    ? Math.min(rawAttendeeCount, MAX_BOOKING_ATTENDEES)
    : 1;

  return {
    shouldResumeReservation: searchParams.get("intent") === "reserve",
    sessionId: Number.isInteger(rawSessionId) && rawSessionId > 0 ? rawSessionId : null,
    party: hasPartyBreakdown
      ? clampBookingParty({
          adults: clampPartyCount(rawAdults),
          kids: clampPartyCount(rawKids),
          babies: clampPartyCount(rawBabies),
        }, MAX_BOOKING_ATTENDEES)
      : clampBookingParty({ adults: fallbackAttendeeCount, kids: 0, babies: 0 }, MAX_BOOKING_ATTENDEES),
  };
}

function buildReservationReturnPath(params: {
  slug: string;
  sessionId: number | null;
  party: { adults: number; kids: number; babies: number };
}) {
  const searchParams = new URLSearchParams(window.location.search);
  const normalizedParty = normalizeBookingParty(params.party, 1);
  searchParams.set("intent", "reserve");

  if (params.sessionId) {
    searchParams.set("session", String(params.sessionId));
  }

  searchParams.set("adults", String(normalizedParty.adults));

  if (normalizedParty.kids > 0) {
    searchParams.set("kids", String(normalizedParty.kids));
  } else {
    searchParams.delete("kids");
  }

  if (normalizedParty.babies > 0) {
    searchParams.set("babies", String(normalizedParty.babies));
  } else {
    searchParams.delete("babies");
  }

  searchParams.delete("attendees");

  const query = searchParams.toString();
  return `/tour/${params.slug}${query ? `?${query}` : ""}#reserva`;
}

const SHARED_PRACTICAL_INFO = {
  included: ["Guía en español"],
  reservation: ["Confirmación inmediata", "Reserva hasta 3 horas antes si quedan plazas", "Bono electrónico para llevar en el móvil"],
  accessibility: "Solo algunas zonas son accesibles. Es necesario un acompañante y conviene indicarlo durante la reserva.",
  pets: "No se admiten mascotas.",
  minimumParticipants: MIN_PARTICIPANTS_NOTICE,
  operator: "Boston Urban Tours",
};

export default function TourPage({ slug }: { slug: string }) {
  const { user, isAuthenticated } = useAuth();
  const { data: tour, isLoading } = trpc.tours.bySlug.useQuery({ slug });
  const createCheckout = trpc.bookings.createCheckout.useMutation();

  useEffect(() => {
    if (!tour) {
      return;
    }

    applyTourSeo({
      slug: tour.slug,
      name: tour.name,
      shortDescription: tour.shortDescription,
      fullDescription: tour.fullDescription,
      meetingPoint: tour.meetingPoint,
      heroImageUrl: tour.heroImageUrl,
    });
  }, [tour]);

  const reservationIntent = useMemo(() => getReservationIntent(), []);
  const reservationSectionRef = useRef<HTMLElement | null>(null);
  const hasAutoScrolledToReservation = useRef(false);
  const hasAutoScrolledToDetails = useRef(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(reservationIntent.sessionId);
  const [bookingParty, setBookingParty] = useState(reservationIntent.party);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [attendeeNotes, setAttendeeNotes] = useState("");

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, Array<any>>();
    tour?.sessions.forEach(session => {
      const key = toDateKey(session.startsAtUtcMs);
      const current = map.get(key) ?? [];
      current.push(session);
      map.set(key, current);
    });
    return map;
  }, [tour]);

  const selectedSessions = useMemo(() => {
    if (!selectedDate) return [];
    return sessionsByDate.get(toDateKey(selectedDate.getTime())) ?? [];
  }, [selectedDate, sessionsByDate]);

  const selectedSession = useMemo(
    () => selectedSessions.find(session => session.id === selectedSessionId) ?? selectedSessions[0],
    [selectedSessionId, selectedSessions],
  );
  const maxSelectableAttendees = Math.max(
    1,
    Math.min(MAX_BOOKING_ATTENDEES, selectedSession?.availableSpots ?? MAX_BOOKING_ATTENDEES),
  );

  const normalizedParty = useMemo(
    () => clampBookingParty(bookingParty, maxSelectableAttendees),
    [bookingParty, maxSelectableAttendees],
  );
  const totalAttendees = getTotalAttendees(normalizedParty);

  useEffect(() => {
    setBookingParty(currentParty => clampBookingParty(currentParty, maxSelectableAttendees));
  }, [maxSelectableAttendees]);

  const updatePartyCount = (key: "adults" | "kids" | "babies", nextValue: number) => {
    setBookingParty(currentParty =>
      clampBookingParty(
        {
          ...currentParty,
          [key]: clampPartyCount(nextValue, MAX_BOOKING_ATTENDEES),
        },
        maxSelectableAttendees,
      ),
    );
  };

  useEffect(() => {
    setCustomerName(user?.name ?? "");
    setCustomerEmail(user?.email ?? "");
    setCustomerPhone(user?.phone ?? "");
  }, [user?.email, user?.name, user?.phone]);

  useEffect(() => {
    if (!tour || !reservationIntent.shouldResumeReservation || !reservationIntent.sessionId) {
      return;
    }

    const preservedSession = tour.sessions.find(session => session.id === reservationIntent.sessionId);

    if (!preservedSession) {
      return;
    }

    setSelectedDate(currentDate => currentDate ?? new Date(preservedSession.startsAtUtcMs));
    setSelectedSessionId(currentSessionId => currentSessionId ?? preservedSession.id);
  }, [reservationIntent.sessionId, reservationIntent.shouldResumeReservation, tour]);

  useEffect(() => {
    if (!shouldAutoScrollToReservation({
      shouldResumeReservation: reservationIntent.shouldResumeReservation,
      hasAutoScrolled: hasAutoScrolledToReservation.current,
      requestedSessionId: reservationIntent.sessionId,
      selectedSessionId,
    })) {
      return;
    }

    const reservationSection = reservationSectionRef.current ?? document.getElementById("reserva");

    if (!reservationSection) {
      return;
    }

    hasAutoScrolledToReservation.current = true;

    const timer = window.setTimeout(() => {
      reservationSection.scrollIntoView({ behavior: "smooth", block: "start" });
      syncReservationHash();
    }, 120);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isAuthenticated, reservationIntent.sessionId, reservationIntent.shouldResumeReservation, selectedSessionId, tour?.id]);

  useEffect(() => {
    if (!tour || reservationIntent.shouldResumeReservation || hasAutoScrolledToDetails.current || window.location.hash !== "#detalles") {
      return;
    }

    const detailsSection = document.getElementById("detalles");

    if (!detailsSection) {
      return;
    }

    hasAutoScrolledToDetails.current = true;

    const timer = window.setTimeout(() => {
      detailsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);

    return () => {
      window.clearTimeout(timer);
    };
  }, [reservationIntent.shouldResumeReservation, tour?.id]);

  if (isLoading || !tour) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  const availableDateKeys = new Set(tour.sessions.map(session => toDateKey(session.startsAtUtcMs)));
  const publishedReviews = tour.reviews ?? [];
  const hasVerifiedReviews = (tour.reviewCount ?? 0) > 0 && publishedReviews.length > 0;
  const disabledDays = (date: Date) => !availableDateKeys.has(toDateKey(date.getTime()));
  const unitPrice = selectedSession?.priceOverrideCents ?? tour.basePriceCents;
  const childUnitPrice = Math.round(unitPrice * 0.5);
  const totalPrice = calculateBookingTotalCents(unitPrice, normalizedParty);
  const attendeeSummary = formatBookingPartyLabel(normalizedParty);
  const tourSchedule = getTourSchedule(tour.slug, tour.durationMinutes);

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f7efe4_0%,#fffdf9_45%,#f4f7fb_100%)] text-foreground">
      <PublicSiteHeader
        links={[
          { href: "/", label: "Inicio" },
          { href: "/cuenta", label: "Mi cuenta" },
        ]}
        adminHref={user?.role === "admin" ? "/admin" : null}
      />

      <main className="container py-8 md:py-12">
        <a href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Volver a la portada
        </a>

        <section className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:gap-8">
          <div id="detalles" className="space-y-6">
            <div className="overflow-hidden rounded-[2rem] border border-white/70 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.12)]">
              <img src={tour.heroImageUrl} alt={tour.name} className="h-[260px] w-full object-cover sm:h-[320px] md:h-[460px]" />
            </div>

            <div className="grid gap-4 rounded-[2rem] border border-black/5 bg-white/90 p-5 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-6 md:p-8">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
                  {tour.reviewCount > 0 ? `${tour.ratingText} · ${tour.reviewCount} reseñas verificadas` : "Aún sin reseñas verificadas"}
                </span>
                <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-800">
                  Guía en español
                </span>
              </div>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl md:text-5xl">{tour.name}</h1>
              <p className="max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">{tour.fullDescription}</p>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button asChild className="rounded-full px-6">
                  <a href="#reserva">Reservar</a>
                </Button>
                <Button asChild variant="outline" className="rounded-full bg-white px-6">
                  <a href="#detalles">Más info</a>
                </Button>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 md:gap-4">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900"><CalendarDays className="h-4 w-4" /> Horario</div>
                  <p className="mt-2 text-sm text-slate-600">{tourSchedule.timeLabel}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900"><Clock3 className="h-4 w-4" /> Duración</div>
                  <p className="mt-2 text-sm text-slate-600">{tourSchedule.durationLabel}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900"><MapPin className="h-4 w-4" /> Punto de encuentro</div>
                  <p className="mt-2 text-sm text-slate-600">{tour.meetingPoint}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900"><Users className="h-4 w-4" /> Precio</div>
                  <p className="mt-2 text-sm text-slate-600">Desde {formatPrice(tour.basePriceCents, tour.currency)} por persona</p>
                </div>
              </div>
            </div>

            <section className="grid gap-4 md:grid-cols-2">
              <div className="rounded-[2rem] border border-black/5 bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-6 md:p-8">
                <h2 className="text-2xl font-semibold text-slate-950">Lo más destacado</h2>
                <ul className="mt-4 space-y-3 text-slate-600">
                  {tour.highlights.map((item: string) => (
                    <li key={item} className="rounded-2xl bg-slate-50 px-4 py-3">{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[2rem] border border-black/5 bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-6 md:p-8">
                <h2 className="text-2xl font-semibold text-slate-950">Itinerario completo</h2>
                <ol className="mt-4 space-y-3 text-slate-600">
                  {tour.itinerary.map((item: string, index: number) => (
                    <li key={`${item}-${index}`} className="flex gap-3 rounded-2xl bg-slate-50 px-4 py-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs text-white">{index + 1}</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            <section className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="rounded-[2rem] border border-black/5 bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-6 md:p-8">
                <h2 className="text-2xl font-semibold text-slate-950">Información práctica</h2>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Incluido</p>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                      {SHARED_PRACTICAL_INFO.included.map(item => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Reserva</p>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                      <li>Horario habitual: {tourSchedule.timeLabel}</li>
                      {SHARED_PRACTICAL_INFO.reservation.map(item => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Accesibilidad</p>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{SHARED_PRACTICAL_INFO.accessibility}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Mascotas</p>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{SHARED_PRACTICAL_INFO.pets}</p>
                  </div>
                </div>
              </div>
              <div className="rounded-[2rem] border border-black/5 bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-6 md:p-8">
                <h2 className="text-2xl font-semibold text-slate-950">Condiciones de la visita</h2>
                <div className="mt-6 space-y-3">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Punto de encuentro</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{tour.meetingPoint}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Punto final</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{tour.endingPoint}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Participación mínima</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{SHARED_PRACTICAL_INFO.minimumParticipants}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Operación local</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">Operado por {SHARED_PRACTICAL_INFO.operator}.</p>
                  </div>
                  <div className="rounded-2xl bg-slate-950 p-4 text-white">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/70">Cancelación</p>
                    <p className="mt-2 text-sm leading-6 text-white/80">Cancelación gratuita con reembolso completo hasta {tour.freeCancellationHours} horas antes del inicio. Después de ese plazo, no corresponde reembolso.</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-[2rem] border border-black/5 bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-6 md:p-8">
              <h2 className="text-2xl font-semibold text-slate-950">Galería</h2>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {tour.gallery.map((image: string) => (
                  <img key={image} src={image} alt={tour.name} className="h-52 w-full rounded-[1.5rem] object-cover sm:h-56" />
                ))}
              </div>
            </section>

            <section className="rounded-[2rem] border border-black/5 bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-6 md:p-8">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-700">Opiniones verificadas</p>
                  <h2 className="mt-3 text-2xl font-semibold text-slate-950">Reseñas de viajeros que ya realizaron este tour</h2>
                </div>
                <p className="max-w-2xl text-sm leading-7 text-slate-600">
                  Solo pueden publicar una reseña los usuarios con una reserva pagada y cuya salida ya haya finalizado.
                </p>
              </div>

              {hasVerifiedReviews ? (
                <div className="mt-6 grid gap-6 lg:grid-cols-[0.34fr_0.66fr]">
                  <div className="rounded-[1.75rem] bg-slate-950 p-6 text-white">
                    <p className="text-sm uppercase tracking-[0.18em] text-white/70">Valoración media</p>
                    <p className="mt-3 text-4xl font-semibold">{tour.averageRating?.toFixed(1).replace(".", ",")}</p>
                    <div className="mt-3">
                      <ReviewStars rating={Math.round(tour.averageRating ?? 0)} />
                    </div>
                    <p className="mt-4 text-sm leading-6 text-white/70">Basada en {tour.reviewCount} reseñas verificadas.</p>
                  </div>

                  <div className="grid gap-4">
                    {publishedReviews.map((review: any) => (
                      <blockquote key={review.id} className="rounded-[1.75rem] bg-slate-50 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <ReviewStars rating={review.rating} size="sm" />
                          <span className="text-sm text-slate-400">
                            {new Date(review.createdAt).toLocaleDateString("es-ES", { dateStyle: "medium" })}
                          </span>
                        </div>
                        <p className="mt-4 text-base leading-7 text-slate-700">“{review.comment}”</p>
                        <footer className="mt-4 text-sm font-medium text-slate-500">{review.authorName}</footer>
                      </blockquote>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-[1.75rem] border border-dashed border-black/10 bg-slate-50 p-6 text-center">
                  <h3 className="text-xl font-semibold text-slate-950">Este tour aún no tiene reseñas verificadas</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">
                    {isAuthenticated
                      ? "Cuando completes tu salida podrás dejar tu opinión desde tu cuenta y aparecerá aquí automáticamente."
                      : "Cuando los primeros viajeros completen la experiencia, sus reseñas verificadas aparecerán aquí. Si ya tienes una reserva, podrás valorar el tour desde tu cuenta al terminar la salida."}
                  </p>
                  <a
                    href="/cuenta"
                    className="mt-5 inline-flex rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-900 transition hover:border-slate-300 hover:bg-slate-100"
                  >
                    Ir a mi cuenta
                  </a>
                </div>
              )}
            </section>
          </div>

          <aside ref={reservationSectionRef} id="reserva" className="order-first h-fit scroll-mt-24 rounded-[2rem] border border-black/5 bg-white p-5 shadow-[0_30px_80px_rgba(15,23,42,0.12)] sm:p-6 lg:order-none lg:sticky lg:top-6">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
              <CalendarDays className="h-4 w-4" /> Reserva tu fecha
            </div>
            <h2 className="mt-2 text-2xl font-semibold text-slate-950">Selecciona una salida</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Consulta disponibilidad real, selecciona asistentes y prepara una reserva con confirmación inmediata y pago seguro.
            </p>

            <div className="mt-6 rounded-[1.5rem] border bg-slate-50 p-3">
              <Calendar mode="single" selected={selectedDate} onSelect={date => {
                setSelectedDate(date);
                setSelectedSessionId(null);
              }} disabled={disabledDays} className="mx-auto" />
            </div>

            <div className="mt-6 space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500">Horarios disponibles</h3>
              {selectedSessions.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Selecciona un día habilitado en el calendario.</p>
              ) : (
                selectedSessions.map(session => {
                  const isSelected = (selectedSession?.id ?? session.id) === session.id;
                  const soldOut = session.availableSpots <= 0 || session.status === "sold_out";
                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => setSelectedSessionId(session.id)}
                      className={`w-full rounded-2xl border px-4 py-3 text-left transition ${isSelected ? "border-slate-950 bg-slate-950 text-white" : "border-black/8 bg-slate-50 text-slate-700 hover:bg-slate-100"}`}
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                        <div>
                          <div className="font-medium">{formatDateTime(session.startsAtUtcMs)}</div>
                          <div className={`text-sm ${isSelected ? "text-white/80" : "text-slate-500"}`}>
                            {tourSchedule.timeLabel} · {soldOut ? "Sin plazas" : `${session.availableSpots} plazas disponibles`}
                          </div>
                        </div>
                        <div className="text-sm font-semibold">{formatPrice(session.priceOverrideCents ?? tour.basePriceCents, tour.currency)}</div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-6 space-y-4 rounded-[1.5rem] bg-slate-50 p-4">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <label className="text-sm font-medium text-slate-700">Composición del grupo</label>
                  <p className="text-xs text-slate-500">Máximo {maxSelectableAttendees} asistentes</p>
                </div>
                <div className="mt-3 space-y-3">
                  {[
                    {
                      key: "adults" as const,
                      label: "Adultos",
                      description: `${formatPrice(unitPrice, tour.currency)} por persona`,
                      value: normalizedParty.adults,
                    },
                    {
                      key: "kids" as const,
                      label: "Niños",
                      description: `${formatPrice(childUnitPrice, tour.currency)} por persona · ${CHILD_BOOKING_DESCRIPTION}`,
                      value: normalizedParty.kids,
                    },
                    {
                      key: "babies" as const,
                      label: "Bebés",
                      description: BABY_BOOKING_DESCRIPTION,
                      value: normalizedParty.babies,
                    },
                  ].map(row => (
                    <div key={row.key} className="flex items-center justify-between gap-3 rounded-[1.25rem] border bg-white p-3 shadow-sm">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{row.label}</p>
                        <p className="text-xs text-slate-500">{row.description}</p>
                      </div>
                      <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 p-1">
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10 w-10 shrink-0 rounded-full bg-white"
                          onClick={() => updatePartyCount(row.key, row.value - 1)}
                          disabled={row.key === "adults" ? (row.value <= 1 && totalAttendees <= 1) : row.value <= 0}
                          aria-label={`Reducir ${row.label.toLowerCase()}`}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <input
                          type="number"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          min={0}
                          max={maxSelectableAttendees}
                          value={row.value}
                          onChange={event => updatePartyCount(row.key, Number(event.target.value) || 0)}
                          className="w-14 border-0 bg-transparent text-center text-xl font-semibold text-slate-950 [appearance:textfield] focus:outline-none focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          aria-label={row.label}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="h-10 w-10 shrink-0 rounded-full bg-white"
                          onClick={() => updatePartyCount(row.key, row.value + 1)}
                          disabled={totalAttendees >= maxSelectableAttendees}
                          aria-label={`Aumentar ${row.label.toLowerCase()}`}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                  <p className="mt-3 text-xs leading-5 text-slate-500">
                  {selectedSession
                    ? `Grupo actual: ${attendeeSummary}. Puedes reservar hasta ${maxSelectableAttendees} asistentes para esta salida.`
                    : `Prepara tu grupo antes de elegir horario. Admitimos hasta ${MAX_BOOKING_ATTENDEES} asistentes por reserva online.`}
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Bebés de 5 años o menos entran gratis y la tarifa infantil se aplica de 5 a 17 años.
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Si necesitas un recorrido privado, un tour de día completo o un cobro especial, también podemos prepararlo desde administración con un enlace de pago independiente.
                </p>

              </div>
              <div>
                <label htmlFor="customerName" className="text-sm font-medium text-slate-700">Nombre para la reserva</label>
                <input
                  id="customerName"
                  value={customerName}
                  onChange={event => setCustomerName(event.target.value)}
                  placeholder={user?.name ?? "Nombre y apellidos"}
                  className="mt-2 w-full rounded-2xl border bg-white px-4 py-3"
                />
              </div>
              <div>
                <label htmlFor="customerEmail" className="text-sm font-medium text-slate-700">Correo de contacto</label>
                <input
                  id="customerEmail"
                  type="email"
                  value={customerEmail}
                  onChange={event => setCustomerEmail(event.target.value)}
                  placeholder={user?.email ?? "correo@ejemplo.com"}
                  className="mt-2 w-full rounded-2xl border bg-white px-4 py-3"
                />
              </div>
              <div>
                <label htmlFor="customerPhone" className="text-sm font-medium text-slate-700">Teléfono de contacto</label>
                <input
                  id="customerPhone"
                  type="tel"
                  value={customerPhone}
                  onChange={event => setCustomerPhone(event.target.value)}
                  placeholder={user?.phone ?? "+1 617 555 0123"}
                  className="mt-2 w-full rounded-2xl border bg-white px-4 py-3"
                  required
                />
              </div>
              <div>
                <label htmlFor="attendeeNotes" className="text-sm font-medium text-slate-700">Notas opcionales</label>
                <textarea
                  id="attendeeNotes"
                  value={attendeeNotes}
                  onChange={event => setAttendeeNotes(event.target.value)}
                  rows={3}
                  className="mt-2 w-full rounded-2xl border bg-white px-4 py-3"
                  placeholder="Ej.: viajo con niños, necesidades de accesibilidad, etc."
                />
              </div>
            </div>

            <div className="mt-6 rounded-[1.5rem] bg-slate-950 p-5 text-white">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-white/70">Total estimado</span>
                <span className="text-2xl font-semibold">{formatPrice(totalPrice, tour.currency)}</span>
              </div>
              <div className="mt-4 space-y-2 text-sm text-white/75">
                <p>{attendeeSummary}</p>
                <p>{BOOKING_AGE_SUMMARY}</p>
                <p>{MIN_PARTICIPANTS_NOTICE} Además, la cancelación gratuita con reembolso completo está disponible hasta {tour.freeCancellationHours} horas antes del inicio.</p>
              </div>
              {!isAuthenticated ? (
                <Button
                  className="mt-5 w-full"
                  onClick={() => {
                    const returnPath = buildReservationReturnPath({
                      slug,
                      sessionId: selectedSession?.id ?? selectedSessionId,
                      party: normalizedParty,
                    });
                    window.location.href = getLoginUrl(returnPath);
                  }}
                >
                  Inicia sesión para reservar
                </Button>
              ) : (
                <Button
                  className="mt-5 w-full"
                  disabled={!selectedSession || selectedSession.availableSpots <= 0 || createCheckout.isPending}
                  onClick={async () => {
                    if (!selectedSession) {
                      toast.error("Selecciona una fecha y horario antes de continuar.");
                      return;
                    }

                    if (!customerPhone.trim()) {
                      toast.error("Añade un teléfono de contacto antes de continuar.");
                      return;
                    }

                    try {
                      const data = await createCheckout.mutateAsync({
                        sessionId: selectedSession.id,
                        attendeeCount: totalAttendees,
                        adults: normalizedParty.adults,
                        kids: normalizedParty.kids,
                        babies: normalizedParty.babies,
                        customerName: customerName || undefined,
                        customerEmail: customerEmail || undefined,
                        customerPhone: customerPhone || undefined,
                        attendeeNotes: attendeeNotes || undefined,
                      });

                      if (!data.clientSecret) {
                        toast.error("No se recibió la sesión de pago segura.");
                        return;
                      }

                      persistEmbeddedCheckoutSession(
                        {
                          bookingReference: data.bookingReference,
                          checkoutSessionId: data.checkoutSessionId,
                          clientSecret: data.clientSecret,
                          tourSlug: data.tourSlug,
                        },
                        window.sessionStorage,
                      );

                      toast.success("Cargando el pago seguro en la misma página.");
                      window.location.assign(buildEmbeddedCheckoutPath(data.bookingReference));
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "No se pudo iniciar el pago.");
                    }
                  }}
                >
                  {createCheckout.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Pagar y reservar"}
                </Button>
              )}
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}
