import { useAuth } from "@/_core/hooks/useAuth";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Compass,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  MessageSquareText,
  Sparkles,
  Train,
  University,
} from "lucide-react";
import {
  BRAND_CONTACT_PHONE_DISPLAY,
  BRAND_CONTACT_WHATSAPP_LINK,
  BRAND_FACEBOOK_URL,
  BRAND_INSTAGRAM_URL,
} from "../../../shared/brand";

const CONTACT_EMAIL = "moisaza@gmail.com";
const MARIA_OLGA_PHOTO_URL = "/manus-storage/maria-olga-about_f520718a.jpg";

const BIO_PARAGRAPHS = [
  "María Olga Isaza es una guía turística apasionada y carismática que lleva más de 25 años viviendo en Boston, una ciudad que conoce con la familiaridad de quien la ha recorrido a pie, en el T, bajo la nieve y bajo el sol. Su profundo vínculo con la ciudad se refleja en cada tour, donde combina historia, cultura y ciencia con un estilo cercano, dinámico y lleno de humor.",
  "Especialista en recorridos por Boston, Cambridge y el campus del MIT, María Olga ofrece experiencias que van mucho más allá de los datos tradicionales. Sus tours están llenos de anécdotas divertidas, historias curiosas y detalles que solo alguien que ha vivido décadas en la ciudad puede compartir. Desde relatos sobre inventos improbables surgidos en los pasillos del MIT hasta episodios cotidianos e historias de fantasmas que muestran el carácter único de Boston, cada recorrido se convierte en una experiencia memorable.",
  "Su estilo es cálido, amigable y siempre adaptado al ritmo y los intereses del grupo. María Olga disfruta conectar con viajeros de todas partes del mundo, responder preguntas inesperadas y mostrar rincones que suelen pasar desapercibidos para el visitante casual.",
  "Quienes han recorrido Boston con ella coinciden en que no solo aprenden, sino que se ríen, se sorprenden y terminan sintiéndose parte de la ciudad. Con María Olga, Boston deja de ser un destino y se convierte en una historia viva.",
];

const PROFILE_PILLARS = [
  {
    icon: MapPin,
    title: "Boston vivido de verdad",
    description: "Más de 25 años recorriendo la ciudad en todas sus estaciones, barrios y ritmos cotidianos.",
  },
  {
    icon: University,
    title: "Boston, Cambridge y MIT",
    description: "Recorridos con historia, cultura y ciencia, conectados con anécdotas que no aparecen en una guía genérica.",
  },
  {
    icon: Train,
    title: "Tours cercanos y flexibles",
    description: "Cada grupo avanza con un ritmo amable, con espacio para preguntas, curiosidades y hallazgos inesperados.",
  },
];

export default function AboutPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#fbf2e6_0%,#fffdf9_30%,#f3f8fc_100%)] text-foreground">
      <PublicSiteHeader
        links={[
          { href: "/#tours", label: "Tours" },
          { href: "/#como-funciona", label: "Cómo funciona" },
          { href: "/#opiniones", label: "Opiniones" },
          { href: "/sobre-nosotros", label: "Sobre nosotros" },
          { href: "/cuenta", label: "Mi cuenta" },
        ]}
        adminHref={user?.role === "admin" ? "/admin" : null}
      />

      <main>
        <section className="relative overflow-hidden pb-14 pt-12 md:pb-20 md:pt-16">
          <div className="absolute inset-x-0 top-0 -z-10 h-[30rem] bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,0.16),transparent_40%),radial-gradient(circle_at_top_right,rgba(245,158,11,0.18),transparent_36%),linear-gradient(180deg,rgba(255,255,255,0.94),rgba(255,255,255,0))]" />
          <div className="container grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
            <div>
              <span className="inline-flex rounded-full bg-white/85 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-700 shadow-sm ring-1 ring-black/5">
                About us
              </span>
              <h1 className="mt-6 max-w-4xl text-4xl font-semibold tracking-tight text-slate-950 md:text-6xl">
                Conoce a María Olga, la voz cercana detrás de Boston Urban Tours.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 md:text-xl">
                Boston Urban Tours nace de una forma muy personal de mostrar la ciudad: con historia, humor, contexto local y una guía que conoce Boston como quien la vive todos los días.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button asChild size="lg" className="rounded-full px-7">
                  <a href={`mailto:${CONTACT_EMAIL}`}>
                    Escribir a María Olga
                    <Mail className="ml-2 h-4 w-4" />
                  </a>
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-full bg-white/75 px-7">
                  <a href={BRAND_CONTACT_WHATSAPP_LINK} target="_blank" rel="noreferrer">
                    WhatsApp {BRAND_CONTACT_PHONE_DISPLAY}
                  </a>
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-full bg-white/75 px-7">
                  <a href="/">
                    Ver tours disponibles
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>

            <aside className="rounded-[2rem] border border-white/70 bg-white/95 p-6 shadow-[0_28px_80px_rgba(15,23,42,0.12)]">
              <div className="overflow-hidden rounded-[1.6rem] border border-black/5 bg-slate-100 shadow-sm">
                <img
                  src={MARIA_OLGA_PHOTO_URL}
                  alt="María Olga en Boston"
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
              </div>
              <p className="mt-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-500">María Olga en Boston</p>
              <div className="mt-5 flex items-center gap-2 text-sm font-medium text-slate-800">
                <MessageSquareText className="h-4 w-4 text-sky-600" />
                Contacto
              </div>
              <h2 className="mt-4 text-2xl font-semibold text-slate-950">María Olga Isaza</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Guía turística en español especializada en Boston, Cambridge y MIT, con una manera cálida y memorable de acompañar a viajeros de todo el mundo.
              </p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-6 flex items-center justify-between rounded-[1.4rem] border border-sky-100 bg-sky-50 px-4 py-4 text-sm font-medium text-sky-900 transition hover:border-sky-200 hover:bg-sky-100"
              >
                <span className="truncate">{CONTACT_EMAIL}</span>
                <Mail className="ml-3 h-4 w-4 shrink-0" />
              </a>
              <div className="mt-4 grid gap-3">
                <a
                  href={BRAND_CONTACT_WHATSAPP_LINK}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-[1.2rem] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 transition hover:border-emerald-300 hover:bg-emerald-100"
                >
                  <span>WhatsApp · {BRAND_CONTACT_PHONE_DISPLAY}</span>
                  <MessageSquareText className="ml-3 h-4 w-4 shrink-0" />
                </a>
                <div className="grid gap-3 sm:grid-cols-2">
                  <a
                    href={BRAND_FACEBOOK_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-[1.2rem] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Facebook className="h-4 w-4" /> Facebook
                  </a>
                  <a
                    href={BRAND_INSTAGRAM_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-[1.2rem] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Instagram className="h-4 w-4" /> Instagram
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section className="container py-8 md:py-14">
          <div className="grid gap-6 rounded-[2.2rem] border border-black/5 bg-white/90 p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)] md:p-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-5">
              <div>
                <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
                  Una historia viva
                </span>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
                  Una guía que transforma Boston en una experiencia cercana, curiosa y memorable.
                </h2>
              </div>
              <div className="space-y-4 text-base leading-8 text-slate-600">
                {BIO_PARAGRAPHS.map(paragraph => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </div>

            <div className="grid gap-4">
              {PROFILE_PILLARS.map(item => (
                <article key={item.title} className="rounded-[1.6rem] bg-slate-50 p-5">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                    <item.icon className="h-4 w-4 text-sky-600" />
                    {item.title}
                  </div>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="container py-8 md:py-14">
          <div className="grid gap-6 lg:grid-cols-3">
            <article className="rounded-[1.8rem] border border-black/5 bg-white p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Compass className="h-4 w-4 text-sky-600" />
                Qué hace diferente cada tour
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Cada recorrido mezcla historia, cultura y ciencia con relatos curiosos, humor y contexto local para que Boston se entienda como una ciudad viva.
              </p>
            </article>
            <article className="rounded-[1.8rem] border border-black/5 bg-white p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Cómo acompaña al grupo
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                María Olga adapta el ritmo del recorrido, responde preguntas inesperadas y convierte rincones discretos en momentos que el viajero recuerda.
              </p>
            </article>
            <article className="rounded-[1.8rem] border border-black/5 bg-white p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Mail className="h-4 w-4 text-sky-600" />
                Contacto
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Para consultas sobre tours, grupos, fechas especiales o detalles prácticos, puedes escribir a <span className="font-medium text-slate-900">{CONTACT_EMAIL}</span>.
              </p>
            </article>
          </div>
        </section>

        <section className="container pb-14 pt-4 md:pb-20 md:pt-8">
          <div className="rounded-[2.2rem] bg-slate-950 px-6 py-10 text-white shadow-[0_30px_90px_rgba(15,23,42,0.2)] md:px-10">
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
                  Siguiente paso
                </span>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight">¿Quieres explorar tours o escribir directamente para organizar tu visita?</h2>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 md:text-base md:leading-8">
                  Puedes volver a la portada para reservar online o contactar a María Olga si quieres resolver dudas, coordinar un grupo o pedir una experiencia especial.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                <Button asChild size="lg" className="rounded-full px-7">
                  <a href="/">Explorar tours</a>
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-full border-white/20 bg-white/10 px-7 text-white hover:bg-white/15 hover:text-white">
                  <a href={`mailto:${CONTACT_EMAIL}`}>Contactar por email</a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
