import { useAuth } from "@/_core/hooks/useAuth";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import ReviewStars from "@/components/ReviewStars";
import { applyHomeSeo } from "@/lib/homeSeo";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  CreditCard,
  Facebook,
  Instagram,
  Loader2,
  MapPin,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import {
  BRAND_CONTACT_PHONE_DISPLAY,
  BRAND_CONTACT_WHATSAPP_LINK,
  BRAND_FACEBOOK_URL,
  BRAND_INSTAGRAM_URL,
} from "../../../shared/brand";

const CONTACT_EMAIL = "moisaza@gmail.com";
const MARIA_OLGA_PHOTO_URL = "/manus-storage/maria-olga-about_f520718a.jpg";

function formatPrice(cents: number, currency: string) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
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

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (!hours) return `${remaining} min`;
  if (!remaining) return `${hours} h`;
  return `${hours} h ${remaining} min`;
}

function getTourSchedule(slug: string, durationMinutes: number) {
  return TOUR_SCHEDULES[slug] ?? {
    timeLabel: "Consulta el horario disponible",
    durationLabel: formatDuration(durationMinutes),
  };
}

function buildReserveHref(slug: string) {
  return `/tour/${slug}?intent=reserve#reserva`;
}

function buildDetailsHref(slug: string) {
  return `/tour/${slug}#detalles`;
}

export default function Home() {
  const { user } = useAuth();
  const toursQuery = trpc.tours.list.useQuery();
  const reviewsQuery = trpc.reviews.featured.useQuery();
  const tours = toursQuery.data ?? [];
  const featuredTours = tours.slice(0, 2);
  const featuredReviews = reviewsQuery.data ?? [];

  useEffect(() => {
    applyHomeSeo();
  }, []);

  if (toursQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fbf2e6_0%,#fffdf9_26%,#f3f8fc_100%)] text-foreground">
      <PublicSiteHeader
        links={[
          { href: "#tours", label: "Tours" },
          { href: "#como-funciona", label: "Cómo funciona" },
          { href: "#opiniones", label: "Opiniones" },
          { href: "/sobre-nosotros", label: "Sobre nosotros" },
          { href: "/cuenta", label: "Mi cuenta" },
        ]}
        adminHref={user?.role === "admin" ? "/admin" : null}
      />

      <main>
        <section id="tours" className="relative overflow-hidden pb-16 pt-12 md:pb-24 md:pt-18">
          <div className="absolute inset-x-0 top-0 -z-10 h-[34rem] bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,0.18),transparent_40%),radial-gradient(circle_at_top_right,rgba(245,158,11,0.2),transparent_36%),linear-gradient(180deg,rgba(255,255,255,0.95),rgba(255,255,255,0))]" />
          <div className="container">
            <div className="mx-auto max-w-5xl text-center">
              <span className="inline-flex rounded-full bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700 shadow-sm ring-1 ring-black/5">
                Recorridos guiados a pie en español por Boston
              </span>
              <h1 className="mt-6 text-center text-5xl font-semibold tracking-tight text-slate-950 md:text-7xl">
                Descubre Boston a pie con recorridos pensados para viajeros hispanohablantes.
              </h1>
            </div>

            <div className="mx-auto mt-10 grid max-w-6xl gap-6 xl:grid-cols-2">
              {featuredTours.map(tour => {
                const schedule = getTourSchedule(tour.slug, tour.durationMinutes);

                return (
                <article key={tour.id} className="grid gap-4 overflow-hidden rounded-[2rem] border border-black/5 bg-white p-4 shadow-[0_22px_70px_rgba(15,23,42,0.08)] md:grid-cols-[0.9fr_1.1fr] md:gap-6 md:p-5">
                  <img
                    src={tour.heroImageUrl}
                    alt={tour.name}
                    className="h-64 w-full rounded-[1.5rem] object-cover sm:h-72 md:h-full md:min-h-72"
                  />
                  <div className="relative z-10 flex flex-col justify-between gap-5 rounded-[1.5rem] bg-white p-1 sm:p-2 md:rounded-none md:bg-transparent md:p-0">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-700">
                          {tour.slug === "visita-guiada-mit" ? "Campus e innovación" : "Historia y ciudad"}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-amber-800">
                          <Star className="h-3.5 w-3.5 fill-current" /> {tour.reviewCount > 0 ? `${tour.ratingText} · ${tour.reviewCount}` : "Sin reseñas"}
                        </span>
                      </div>
                      <h2 className="mt-4 text-[1.9rem] font-semibold leading-tight text-slate-950 sm:text-3xl">{tour.name}</h2>
                      <p className="mt-4 text-[0.98rem] leading-7 text-slate-600 sm:text-base sm:leading-8">{tour.shortDescription}</p>
                    </div>
                    <ul className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                      {tour.highlights.slice(0, 4).map((item: string) => (
                        <li key={item} className="rounded-2xl bg-slate-50 px-4 py-3">{item}</li>
                      ))}
                    </ul>
                    <div className="border-t border-slate-100 pt-4">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="grid gap-3 text-sm text-slate-600 sm:flex-1">
                          <div className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-sky-600" /> {schedule.timeLabel} · {schedule.durationLabel}</div>
                          <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-sky-600" /> {tour.meetingPoint}</div>
                          <div className="flex items-center gap-2"><Users className="h-4 w-4 text-sky-600" /> Desde {formatPrice(tour.basePriceCents, tour.currency)} por persona</div>
                        </div>
                        <div className="grid w-full gap-3 sm:w-auto sm:min-w-[240px]">
                          <Button asChild className="w-full rounded-full px-6">
                            <a href={buildReserveHref(tour.slug)}>Reservar <ArrowRight className="ml-2 h-4 w-4" /></a>
                          </Button>
                          <Button asChild variant="outline" className="w-full rounded-full px-6 bg-white">
                            <a href={buildDetailsHref(tour.slug)}>Más info</a>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="container py-8 md:py-14">
          <div className="grid gap-6 rounded-[2.4rem] border border-black/5 bg-white/95 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] md:p-8 lg:grid-cols-[0.92fr_1.08fr] lg:items-center">
            <div className="overflow-hidden rounded-[1.8rem] border border-black/5 bg-slate-100 shadow-sm">
              <img
                src={MARIA_OLGA_PHOTO_URL}
                alt="María Olga en Boston"
                className="aspect-[4/3] w-full object-cover"
                loading="lazy"
              />
            </div>
            <div>
              <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
                Conoce a María Olga
              </span>
              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">
                La guía que convierte Boston, Cambridge y MIT en una experiencia cercana y memorable.
              </h2>
              <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">
                María Olga Isaza lleva más de 25 años viviendo en Boston y comparte la ciudad con historia, humor, contexto local y una mirada muy humana, adaptando cada recorrido al ritmo y las curiosidades del grupo.
              </p>
              <p className="mt-4 max-w-3xl text-base leading-8 text-slate-600">
                Si quieres conocer mejor su trayectoria o prefieres escribirle directamente antes de reservar, puedes visitar la página completa sobre ella o contactarla en <span className="font-medium text-slate-900">{CONTACT_EMAIL}</span>.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button asChild className="rounded-full px-7">
                  <a href="/sobre-nosotros">Conocer a María Olga <ArrowRight className="ml-2 h-4 w-4" /></a>
                </Button>
                <Button asChild variant="outline" className="rounded-full bg-white px-7">
                  <a href={`mailto:${CONTACT_EMAIL}`}>Escribir a María Olga</a>
                </Button>
                <Button asChild variant="outline" className="rounded-full bg-white px-7">
                  <a href={BRAND_CONTACT_WHATSAPP_LINK} target="_blank" rel="noreferrer">WhatsApp {BRAND_CONTACT_PHONE_DISPLAY}</a>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section id="como-funciona" className="container py-8 md:py-14">
          <div className="rounded-[2.4rem] bg-slate-950 px-6 py-10 text-white shadow-[0_30px_90px_rgba(15,23,42,0.2)] md:px-10">
            <div className="grid gap-6 lg:grid-cols-4">
              <div>
                <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
                  Cómo funciona
                </span>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight">Un flujo simple, claro y listo para crecer.</h2>
              </div>
              <div className="rounded-[1.6rem] bg-white/5 p-5">
                <div className="flex items-center gap-2 text-sm font-medium text-white"><Sparkles className="h-4 w-4" /> 1. Elige tu camino</div>
                <p className="mt-3 text-sm leading-7 text-white/70">Puedes entrar por “Reservar” para ir directo al calendario o abrir “Más info” si prefieres ver fotos, itinerario y detalles antes.</p>
              </div>
              <div className="rounded-[1.6rem] bg-white/5 p-5">
                <div className="flex items-center gap-2 text-sm font-medium text-white"><CalendarDays className="h-4 w-4" /> 2. Elige fecha</div>
                <p className="mt-3 text-sm leading-7 text-white/70">Cada tour muestra un calendario con salidas programadas y disponibilidad en tiempo real para grupos de hasta 25 personas por reserva.</p>
              </div>
              <div className="rounded-[1.6rem] bg-white/5 p-5">
                <div className="flex items-center gap-2 text-sm font-medium text-white"><CreditCard className="h-4 w-4" /> 3. Reserva</div>
                <p className="mt-3 text-sm leading-7 text-white/70">Completa tu pago seguro, recibe la confirmación y gestiona cambios desde tu cuenta.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="opiniones" className="container py-8 md:py-14">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
                Opiniones verificadas
              </span>
              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">Comentarios reales de viajeros que ya hicieron el tour</h2>
            </div>
            <p className="max-w-2xl text-slate-600">
              Estas reseñas solo pueden publicarlas usuarios con una reserva pagada cuya salida ya haya terminado, de modo que la experiencia pública refleje opiniones verificadas.
            </p>
          </div>

          {reviewsQuery.isLoading ? (
            <div className="mt-8 flex min-h-32 items-center justify-center rounded-[2rem] border border-black/5 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
              <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
            </div>
          ) : featuredReviews.length === 0 ? (
            <div className="mt-8 rounded-[2rem] border border-dashed border-black/10 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
              <h3 className="text-2xl font-semibold text-slate-950">Todavía no hay reseñas verificadas publicadas</h3>
              <p className="mt-3 text-slate-600">
                Cuando los primeros viajeros completen su salida podrán valorar el tour desde su cuenta y sus comentarios aparecerán aquí automáticamente.
              </p>
            </div>
          ) : (
            <div className="mt-8 grid gap-6 lg:grid-cols-3">
              {featuredReviews.map(review => (
                <blockquote key={review.id} className="rounded-[2rem] border border-black/5 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
                  <ReviewStars rating={review.rating} size="sm" />
                  <p className="mt-5 text-lg leading-8 text-slate-700">“{review.comment}”</p>
                  <footer className="mt-6 space-y-1 text-sm text-slate-500">
                    <div className="font-medium text-slate-700">{review.authorName}</div>
                    <a href={`/tour/${review.tourSlug}`} className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-800">
                      {review.tourName}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </footer>
                </blockquote>
              ))}
            </div>
          )}
        </section>

        <section className="container pb-16 pt-8 md:pb-24">
          <div className="rounded-[2.4rem] border border-black/5 bg-white px-6 py-10 shadow-[0_24px_80px_rgba(15,23,42,0.08)] md:px-10">
            <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700">
                  Listo para reservar
                </span>
                <h2 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">Planifica tu visita a Boston con una experiencia cuidada de principio a fin.</h2>
                <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">
                  Reserva online, accede a tu cuenta para gestionar cambios y sigue a Boston Urban Tours en redes para novedades, fotos y próximas experiencias.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href={BRAND_FACEBOOK_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Facebook className="h-4 w-4" /> Facebook
                  </a>
                  <a
                    href={BRAND_INSTAGRAM_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Instagram className="h-4 w-4" /> Instagram
                  </a>
                </div>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                <Button asChild size="lg" className="rounded-full px-7">
                  <a href={featuredTours[0] ? buildReserveHref(featuredTours[0].slug) : "/"}>Abrir calendario</a>
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-full px-7">
                  <a href="/cuenta">Entrar en mi cuenta</a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
