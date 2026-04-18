import { useAuth } from "@/_core/hooks/useAuth";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { Button } from "@/components/ui/button";
import { ArrowRight, Compass, Mail, MapPin, MessageSquareText, Sparkles } from "lucide-react";

const CONTACT_EMAIL = "moisaza@gmail.com";
const MARIA_OLGA_PHOTO_URL = "/manus-storage/maria-olga-about_f520718a.jpg";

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
                Conoce a Maria Olga y el enfoque de Boston Urban Tours.
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 md:text-xl">
                Esta página reúne la información de contacto actualmente disponible y presenta la intención del proyecto: ofrecer recorridos en español, con comunicación clara y una experiencia de reserva sencilla para viajeros hispanohablantes que visitan Boston.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="rounded-full px-7">
                  <a href={`mailto:${CONTACT_EMAIL}`}>
                    Escribir a Maria Olga
                    <Mail className="ml-2 h-4 w-4" />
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
                  alt="Maria Olga en Boston"
                  className="aspect-[4/3] w-full object-cover"
                  loading="lazy"
                />
              </div>
              <p className="mt-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-500">Maria Olga en Boston</p>
              <div className="mt-5 flex items-center gap-2 text-sm font-medium text-slate-800">
                <MessageSquareText className="h-4 w-4 text-sky-600" />
                Contacto actual
              </div>
              <h2 className="mt-4 text-2xl font-semibold text-slate-950">Maria Olga</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Maria Olga está disponible para responder consultas generales, orientar a los viajeros antes de reservar y acompañar la experiencia de Boston Urban Tours con atención cercana en español.
              </p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-6 flex items-center justify-between rounded-[1.4rem] border border-sky-100 bg-sky-50 px-4 py-4 text-sm font-medium text-sky-900 transition hover:border-sky-200 hover:bg-sky-100"
              >
                <span className="truncate">{CONTACT_EMAIL}</span>
                <Mail className="ml-3 h-4 w-4 shrink-0" />
              </a>
              <div className="mt-6 grid gap-3 text-sm text-slate-600">
                <div className="rounded-[1.4rem] bg-slate-50 p-4">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    <Sparkles className="h-4 w-4 text-amber-500" />
                    Atención en español
                  </div>
                  <p className="mt-2 leading-6">La comunicación del proyecto está pensada para viajeros hispanohablantes antes, durante y después de la reserva.</p>
                </div>
                <div className="rounded-[1.4rem] bg-slate-50 p-4">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    <MapPin className="h-4 w-4 text-sky-600" />
                    Experiencias en Boston
                  </div>
                  <p className="mt-2 leading-6">La propuesta actual se centra en recorridos guiados por el MIT y por el Boston histórico con reserva online.</p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section className="container py-8 md:py-14">
          <div className="grid gap-6 lg:grid-cols-3">
            <article className="rounded-[1.8rem] border border-black/5 bg-white p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Compass className="h-4 w-4 text-sky-600" />
                Qué buscamos ofrecer
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Recorridos fáciles de entender, con información práctica, puntos de encuentro claros y una compra online que evite fricciones innecesarias.
              </p>
            </article>
            <article className="rounded-[1.8rem] border border-black/5 bg-white p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Cómo acompañamos al viajero
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Desde la elección del tour hasta la gestión de reservas y recordatorios, la experiencia está diseñada para que la información importante llegue con claridad.
              </p>
            </article>
            <article className="rounded-[1.8rem] border border-black/5 bg-white p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                <Mail className="h-4 w-4 text-sky-600" />
                Contacto
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                Para consultas sobre tours, reservas y detalles prácticos, puedes escribir a <span className="font-medium text-slate-900">{CONTACT_EMAIL}</span>.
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
                <h2 className="mt-4 text-3xl font-semibold tracking-tight">¿Quieres conocer primero los tours o escribir directamente?</h2>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 md:text-base md:leading-8">
                  Puedes volver a la portada para explorar las salidas disponibles o escribir directamente a Maria Olga si quieres resolver una duda antes de reservar.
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
