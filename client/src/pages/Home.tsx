import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Compass,
  CreditCard,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";

function formatPrice(cents: number, currency: string) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (!hours) return `${remaining} min`;
  if (!remaining) return `${hours} h`;
  return `${hours} h ${remaining} min`;
}

const testimonials = [
  {
    quote:
      "Una forma muy amena de descubrir Boston en español. La organización y el ritmo del recorrido hacen que todo resulte cómodo e interesante.",
    author: "Viajeros hispanohablantes",
  },
  {
    quote:
      "Perfecto para quienes quieren entender la historia local sin perderse los lugares emblemáticos ni los detalles prácticos del día.",
    author: "Reseñas inspiradas en la experiencia de Civitatis",
  },
  {
    quote:
      "La visita al MIT tiene un equilibrio excelente entre contexto universitario, innovación y curiosidades del campus.",
    author: "Amantes de la ciencia y la arquitectura",
  },
];

export default function Home() {
  const { user } = useAuth();
  const toursQuery = trpc.tours.list.useQuery();
  const tours = toursQuery.data ?? [];
  const featuredTours = tours.slice(0, 2);

  if (toursQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fbf2e6_0%,#fffdf9_26%,#f3f8fc_100%)] text-foreground">
      <header className="sticky top-0 z-40 border-b border-black/5 bg-white/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between gap-4">
          <div>
            <a href="/" className="text-sm font-semibold tracking-[0.28em] text-slate-700">TOURS EN BOSTON</a>
          </div>
          <nav className="hidden items-center gap-6 md:flex">
            <a href="#tours" className="text-sm text-muted-foreground hover:text-foreground">Tours</a>
            <a href="#como-funciona" className="text-sm text-muted-foreground hover:text-foreground">Cómo funciona</a>
            <a href="#opiniones" className="text-sm text-muted-foreground hover:text-foreground">Opiniones</a>
            <a href="/cuenta" className="text-sm text-muted-foreground hover:text-foreground">Mi cuenta</a>
            {user?.role === "admin" ? <a href="/admin" className="text-sm text-muted-foreground hover:text-foreground">Admin</a> : null}
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden pb-16 pt-12 md:pb-24 md:pt-18">
          <div className="absolute inset-x-0 top-0 -z-10 h-[34rem] bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,0.18),transparent_40%),radial-gradient(circle_at_top_right,rgba(245,158,11,0.2),transparent_36%),linear-gradient(180deg,rgba(255,255,255,0.95),rgba(255,255,255,0))]" />
          <div className="container grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <span className="inline-flex rounded-full bg-white/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700 shadow-sm ring-1 ring-black/5">
                Tours guiados en español por Boston
              </span>
              <h1 className="mt-6 max-w-4xl text-5xl font-semibold tracking-tight text-slate-950 md:text-7xl">
                Descubre Boston con recorridos pensados para viajeros hispanohablantes.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 md:text-xl">
                Reserva en línea el tour guiado del MIT o la visita esencial por Boston. Consulta fechas disponibles, paga de forma segura y gestiona tus reservas desde tu cuenta.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="rounded-full px-7">
                  <a href="#tours">Explorar tours</a>
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-full px-7 bg-white/70">
                  <a href="/cuenta">Gestionar mi reserva</a>
                </Button>
              </div>
              <div className="mt-10 grid gap-4 sm:grid-cols-3">
                <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-5 shadow-[0_18px_48px_rgba(15,23,42,0.08)]">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-800"><Compass className="h-4 w-4" /> Dos tours iniciales</div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">MIT y Boston histórico, con estructura lista para añadir nuevas rutas.</p>
                </div>
                <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-5 shadow-[0_18px_48px_rgba(15,23,42,0.08)]">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-800"><CreditCard className="h-4 w-4" /> Pago seguro</div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">La reserva se confirma tras el pago, con control de cupos en tiempo real.</p>
                </div>
                <div className="rounded-[1.5rem] border border-white/70 bg-white/90 p-5 shadow-[0_18px_48px_rgba(15,23,42,0.08)]">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-800"><ShieldCheck className="h-4 w-4" /> Política clara</div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">Reembolso completo si cancelas con más de 24 horas de antelación.</p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {featuredTours.map((tour, index) => (
                <article
                  key={tour.id}
                  className={`overflow-hidden rounded-[2rem] border border-white/70 bg-white/95 shadow-[0_28px_80px_rgba(15,23,42,0.14)] ${index === 0 ? "xl:translate-y-6" : ""}`}
                >
                  <img src={tour.heroImageUrl} alt={tour.name} className="h-60 w-full object-cover" />
                  <div className="space-y-4 p-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
                        {tour.ratingText} · {tour.reviewCount} opiniones
                      </span>
                    </div>
                    <div>
                      <h2 className="text-2xl font-semibold text-slate-950">{tour.name}</h2>
                      <p className="mt-3 text-sm leading-7 text-slate-600">{tour.shortDescription}</p>
                    </div>
                    <div className="grid gap-3 text-sm text-slate-600">
                      <div className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-sky-600" /> {formatDuration(tour.durationMinutes)}</div>
                      <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-sky-600" /> {tour.meetingPoint}</div>
                      <div className="flex items-center gap-2"><Users className="h-4 w-4 text-sky-600" /> Desde {formatPrice(tour.basePriceCents, tour.currency)} por persona</div>
                    </div>
                    <Button asChild className="w-full rounded-full">
                      <a href={`/tour/${tour.slug}`}>Ver fechas y reservar</a>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="tours" className="container py-8 md:py-14">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <span className="inline-flex rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-800">
                Experiencias destacadas
              </span>
              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">Dos maneras de vivir Boston en español</h2>
            </div>
            <p className="max-w-2xl text-slate-600">
              El catálogo se ha diseñado para crecer con nuevos recorridos. Cada ficha de tour incluye descripción, calendario, precio, capacidad y gestión completa de reservas.
            </p>
          </div>

          <div className="mt-8 grid gap-6 xl:grid-cols-2">
            {featuredTours.map(tour => (
              <article key={tour.id} className="grid gap-6 overflow-hidden rounded-[2rem] border border-black/5 bg-white p-5 shadow-[0_22px_70px_rgba(15,23,42,0.08)] md:grid-cols-[0.9fr_1.1fr]">
                <img src={tour.heroImageUrl} alt={tour.name} className="h-full min-h-72 w-full rounded-[1.5rem] object-cover" />
                <div className="flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-700">
                        {tour.slug === "visita-guiada-mit" ? "Campus e innovación" : "Historia y ciudad"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-current" /> {tour.ratingText}
                      </span>
                    </div>
                    <h3 className="mt-4 text-3xl font-semibold text-slate-950">{tour.name}</h3>
                    <p className="mt-4 text-base leading-8 text-slate-600">{tour.fullDescription}</p>
                  </div>
                  <ul className="grid gap-3 text-sm text-slate-600">
                    {tour.highlights.slice(0, 4).map((item: string) => (
                      <li key={item} className="rounded-2xl bg-slate-50 px-4 py-3">{item}</li>
                    ))}
                  </ul>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm uppercase tracking-[0.16em] text-slate-400">Precio base</p>
                      <p className="mt-1 text-2xl font-semibold text-slate-950">{formatPrice(tour.basePriceCents, tour.currency)}</p>
                    </div>
                    <Button asChild className="rounded-full px-6">
                      <a href={`/tour/${tour.slug}`}>Abrir calendario <ArrowRight className="ml-2 h-4 w-4" /></a>
                    </Button>
                  </div>
                </div>
              </article>
            ))}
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
                <div className="flex items-center gap-2 text-sm font-medium text-white"><Sparkles className="h-4 w-4" /> 1. Explora</div>
                <p className="mt-3 text-sm leading-7 text-white/70">Consulta tours, puntos de interés, duración, imágenes y detalles clave sin necesidad de registrarte.</p>
              </div>
              <div className="rounded-[1.6rem] bg-white/5 p-5">
                <div className="flex items-center gap-2 text-sm font-medium text-white"><CalendarDays className="h-4 w-4" /> 2. Elige fecha</div>
                <p className="mt-3 text-sm leading-7 text-white/70">Cada tour muestra un calendario con salidas programadas y disponibilidad en tiempo real.</p>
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
                Inspirado en las valoraciones de los tours originales
              </span>
              <h2 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">Comentarios que refuerzan la experiencia</h2>
            </div>
            <p className="max-w-2xl text-slate-600">
              El tono del sitio y la información útil se apoyan en el enfoque de las fichas de Civitatis: recorridos bien explicados, contenidos claros y una experiencia de reserva confiable.
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {testimonials.map(item => (
              <blockquote key={item.quote} className="rounded-[2rem] border border-black/5 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
                <div className="flex items-center gap-1 text-amber-500">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-5 text-lg leading-8 text-slate-700">“{item.quote}”</p>
                <footer className="mt-6 text-sm font-medium text-slate-500">{item.author}</footer>
              </blockquote>
            ))}
          </div>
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
                  Navega libremente, crea tu cuenta solo cuando quieras reservar y accede después a cancelaciones, reembolsos y seguimiento de reservas desde una sola plataforma.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                <Button asChild size="lg" className="rounded-full px-7">
                  <a href={featuredTours[0] ? `/tour/${featuredTours[0].slug}` : "/"}>Reservar ahora</a>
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
