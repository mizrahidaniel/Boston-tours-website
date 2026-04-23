import { loadStripe } from "@stripe/stripe-js";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { Button } from "@/components/ui/button";
import { clearEmbeddedCheckoutSession, readEmbeddedCheckoutSession } from "@/lib/accountUi";
import { ArrowLeft, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type EmbeddedCheckoutPageProps = {
  bookingReference: string;
};

const PUBLIC_LINKS = [
  { href: "/#tours", label: "Tours" },
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/#opiniones", label: "Opiniones" },
  { href: "/cuenta", label: "Mi cuenta" },
];

type PageStatus = "loading" | "ready" | "missing" | "error";

export default function EmbeddedCheckoutPage({ bookingReference }: EmbeddedCheckoutPageProps) {
  const checkoutContainerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<PageStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tourSlug, setTourSlug] = useState<string | null>(null);

  useEffect(() => {
    const storedSession = readEmbeddedCheckoutSession(bookingReference, window.sessionStorage);
    if (!storedSession) {
      setStatus("missing");
      setErrorMessage("La sesión segura de pago ya no está disponible. Vuelve al tour y genera una nueva reserva para continuar.");
      return;
    }

    const activeSession = storedSession;
    setTourSlug(activeSession.tourSlug);

    const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
    if (!publishableKey) {
      setStatus("error");
      setErrorMessage("Falta la clave pública de Stripe para mostrar el pago embebido.");
      return;
    }

    let isCancelled = false;
    let embeddedCheckout: { destroy(): void } | null = null;

    async function mountCheckout() {
      try {
        setStatus("loading");
        setErrorMessage(null);

        const stripe = await loadStripe(publishableKey);
        if (!stripe) {
          throw new Error("Stripe no pudo inicializarse en este navegador.");
        }

        const nextEmbeddedCheckout = await stripe.createEmbeddedCheckoutPage({
          fetchClientSecret: async () => activeSession.clientSecret,
          onComplete: () => {
            clearEmbeddedCheckoutSession(bookingReference, window.sessionStorage);
            window.location.assign(`/cuenta?checkout=success&booking=${encodeURIComponent(bookingReference)}`);
          },
        });

        if (isCancelled) {
          nextEmbeddedCheckout.destroy();
          return;
        }

        embeddedCheckout = nextEmbeddedCheckout;
        if (!checkoutContainerRef.current) {
          throw new Error("No se encontró el contenedor del pago seguro.");
        }

        nextEmbeddedCheckout.mount(checkoutContainerRef.current);
        setStatus("ready");
      } catch (error) {
        setStatus("error");
        setErrorMessage(error instanceof Error ? error.message : "No se pudo cargar el pago seguro.");
      }
    }

    void mountCheckout();

    return () => {
      isCancelled = true;
      embeddedCheckout?.destroy();
    };
  }, [bookingReference]);

  const returnHref = tourSlug ? `/tour/${tourSlug}` : "/cuenta";

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.12),_transparent_42%),linear-gradient(180deg,_#fffaf3_0%,_#ffffff_100%)] text-slate-950">
      <PublicSiteHeader links={PUBLIC_LINKS} adminHref="/admin" />
      <main className="container py-10 md:py-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(280px,360px)_1fr] lg:items-start">
          <section className="rounded-[28px] border border-black/5 bg-white/90 p-7 shadow-[0_24px_80px_-40px_rgba(15,23,42,0.35)]">
            <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700">
              Pago seguro con Stripe
            </span>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">Completa tu reserva</h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Finaliza el pago dentro de esta misma página. Tu referencia de reserva es <strong>{bookingReference}</strong> y, al terminar, volverás automáticamente a tu cuenta para ver la confirmación.
            </p>

            <div className="mt-6 rounded-3xl bg-slate-50 p-5 text-sm text-slate-600">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600" />
                <div className="space-y-2">
                  <p>
                    El formulario está protegido por Stripe. Boston Urban Tours no almacena datos de tarjeta en el sitio.
                  </p>
                  <p>
                    En algunos casos Stripe puede mostrar la opción <strong>Link</strong> o pedir un código de verificación si el cliente ya usa esa función. Sigue siendo parte del mismo checkout seguro.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-3 text-sm text-slate-600">
              <p>Si necesitas salir, puedes volver al tour y generar una nueva sesión de pago cuando quieras.</p>
              <Button asChild variant="outline" className="w-full justify-center rounded-full bg-white">
                <a href={returnHref}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Volver a la reserva
                </a>
              </Button>
            </div>
          </section>

          <section className="rounded-[32px] border border-black/5 bg-white/95 p-4 shadow-[0_30px_100px_-50px_rgba(15,23,42,0.35)] sm:p-6">
            {status === "loading" ? (
              <div className="flex min-h-[720px] flex-col items-center justify-center gap-4 rounded-[24px] border border-dashed border-slate-200 bg-slate-50/80 text-center text-slate-600">
                <Loader2 className="h-8 w-8 animate-spin text-sky-700" />
                <div>
                  <p className="font-medium text-slate-900">Preparando el pago seguro</p>
                  <p className="mt-2 text-sm">Conectando tu sesión de reserva con Stripe.</p>
                </div>
              </div>
            ) : null}

            {status === "missing" || status === "error" ? (
              <div className="flex min-h-[720px] flex-col items-center justify-center gap-4 rounded-[24px] border border-amber-200 bg-amber-50/80 px-6 text-center text-amber-900">
                <TriangleAlert className="h-8 w-8" />
                <div className="max-w-lg space-y-2">
                  <p className="text-lg font-semibold">No pudimos abrir el pago embebido</p>
                  <p className="text-sm leading-7 text-amber-900/80">{errorMessage}</p>
                </div>
                <Button asChild className="rounded-full">
                  <a href={returnHref}>Volver y generar otra sesión</a>
                </Button>
              </div>
            ) : null}

            <div
              ref={checkoutContainerRef}
              className={status === "ready" || status === "loading" ? "min-h-[720px]" : "hidden"}
            />
          </section>
        </div>
      </main>
    </div>
  );
}
