import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { canSaveContactProfile, getCheckoutState } from "@/lib/accountUi";
import { trpc } from "@/lib/trpc";
import { CalendarDays, CreditCard, Loader2, Mail, MapPin, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

function formatPrice(cents: number, currency: string) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

function formatDateTime(timestamp?: number | null) {
  if (!timestamp) return "Fecha pendiente";
  return new Date(timestamp).toLocaleString("es-ES", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/New_York",
  });
}

const statusLabels: Record<string, string> = {
  pending_payment: "Pago pendiente",
  confirmed: "Confirmada",
  cancellation_requested: "Cancelación solicitada",
  canceled_refunded: "Cancelada con reembolso",
  canceled_no_refund: "Cancelada sin reembolso",
};

export default function AccountPage() {
  const { user, loading } = useAuth({ redirectOnUnauthenticated: true });
  const utils = trpc.useUtils();
  const bookingsQuery = trpc.bookings.mine.useQuery(undefined, {
    enabled: !!user,
  });
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const requestCancellation = trpc.bookings.requestCancellation.useMutation({
    onSuccess: data => {
      bookingsQuery.refetch();
      toast.success(
        data.refunded
          ? "Se ha procesado la cancelación con reembolso completo."
          : "La solicitud de cancelación se ha registrado correctamente.",
      );
      setCancellingId(null);
    },
    onError: error => toast.error(error.message),
  });
  const updateProfile = trpc.auth.updateProfile.useMutation({
    onSuccess: async () => {
      await utils.auth.me.invalidate();
      toast.success("Tu perfil de contacto se ha actualizado correctamente.");
    },
    onError: error => toast.error(error.message),
  });

  useEffect(() => {
    if (user) {
      setProfileName(user.name ?? "");
      setProfileEmail(user.email ?? "");
    }
  }, [user]);

  const bookingCards = useMemo(() => bookingsQuery.data ?? [], [bookingsQuery.data]);
  const checkoutState = useMemo(() => getCheckoutState(window.location.search), []);

  if (loading || bookingsQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#eff6ff_0%,#fffdf7_42%,#ffffff_100%)] text-foreground">
      <header className="border-b border-black/5 bg-white/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between gap-4">
          <a href="/" className="text-sm font-semibold tracking-[0.24em] text-slate-700">TOURS EN BOSTON</a>
          <div className="flex items-center gap-3">
            <a href="/" className="text-sm text-muted-foreground hover:text-foreground">Inicio</a>
            {user?.role === "admin" ? <a href="/admin" className="text-sm text-muted-foreground hover:text-foreground">Admin</a> : null}
          </div>
        </div>
      </header>

      <main className="container py-10">
        <section className="grid gap-6 rounded-[2rem] border border-white/60 bg-white/90 p-8 shadow-[0_24px_70px_rgba(15,23,42,0.08)] lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-800">
              Área del viajero
            </span>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950">Hola, {profileName || user?.name || "viajero"}</h1>
            <p className="mt-3 max-w-2xl text-lg leading-8 text-slate-600">
              Desde aquí puedes revisar tus reservas, comprobar el estado de tus pagos y solicitar cancelaciones conforme a la política vigente.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-1">
            <div className="rounded-[1.5rem] bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900"><CalendarDays className="h-4 w-4" /> Reservas</div>
              <p className="mt-3 text-3xl font-semibold text-slate-950">{bookingCards.length}</p>
            </div>
            <div className="rounded-[1.5rem] bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900"><CreditCard className="h-4 w-4" /> Confirmadas</div>
              <p className="mt-3 text-3xl font-semibold text-slate-950">{bookingCards.filter(item => item.booking.status === "confirmed").length}</p>
            </div>
            <div className="rounded-[1.5rem] bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-900"><ShieldCheck className="h-4 w-4" /> Cancelaciones</div>
              <p className="mt-3 text-3xl font-semibold text-slate-950">{bookingCards.filter(item => item.booking.status.includes("cancel")).length}</p>
            </div>
          </div>
        </section>

        {checkoutState.status === "success" ? (
          <section className="mt-8 rounded-[2rem] border border-emerald-200 bg-emerald-50 p-6 shadow-[0_20px_60px_rgba(16,185,129,0.12)]">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">Pago confirmado</p>
            <h2 className="mt-3 text-2xl font-semibold text-emerald-950">Tu reserva ha sido creada correctamente</h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-emerald-900/80">
              Hemos recibido tu pago y estamos procesando la confirmación final de la reserva.
              {checkoutState.bookingReference ? ` Referencia: ${checkoutState.bookingReference}.` : ""}
            </p>
          </section>
        ) : null}

        <section className="mt-8 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <article className="rounded-[2rem] border border-black/5 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Perfil de contacto</p>
            <h2 className="mt-3 text-2xl font-semibold text-slate-950">Gestiona tus datos para futuras reservas</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Estos datos se usarán como referencia por defecto en nuevas reservas y comunicaciones de servicio.
            </p>
            <div className="mt-6 space-y-4">
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><UserRound className="h-4 w-4" /> Nombre</label>
                <input
                  value={profileName}
                  onChange={event => setProfileName(event.target.value)}
                  className="mt-2 w-full rounded-2xl border bg-white px-4 py-3"
                  placeholder="Nombre completo"
                />
              </div>
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><Mail className="h-4 w-4" /> Correo</label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={event => setProfileEmail(event.target.value)}
                  className="mt-2 w-full rounded-2xl border bg-white px-4 py-3"
                  placeholder="correo@ejemplo.com"
                />
              </div>
              <Button
                className="w-full"
                disabled={updateProfile.isPending || !canSaveContactProfile(profileName, profileEmail)}
                onClick={() => updateProfile.mutate({ name: profileName.trim(), email: profileEmail.trim() })}
              >
                {updateProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar perfil"}
              </Button>
            </div>
          </article>

          <div className="space-y-5">
          {bookingCards.length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-black/10 bg-white p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
              <h2 className="text-2xl font-semibold text-slate-950">Aún no tienes reservas</h2>
              <p className="mt-3 text-slate-600">Explora los tours disponibles y completa tu primera reserva cuando quieras.</p>
              <Button asChild className="mt-5">
                <a href="/">Ver tours</a>
              </Button>
            </div>
          ) : (
            bookingCards.map(item => {
              const isCancellable = item.booking.status === "confirmed";
              const sessionDate = item.session?.startsAtUtcMs ?? null;
              return (
                <article key={item.booking.id} className="rounded-[2rem] border border-black/5 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-amber-800">
                          {statusLabels[item.booking.status] ?? item.booking.status}
                        </span>
                        <span className="text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                          Ref. {item.booking.publicReference}
                        </span>
                      </div>
                      <div>
                        <h2 className="text-2xl font-semibold text-slate-950">{item.tour?.name ?? "Tour"}</h2>
                        <p className="mt-2 text-slate-600">{item.tour?.shortDescription}</p>
                      </div>
                      <div className="grid gap-3 md:grid-cols-3">
                        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                          <div className="flex items-center gap-2 font-medium text-slate-900"><CalendarDays className="h-4 w-4" /> Fecha</div>
                          <p className="mt-2">{formatDateTime(sessionDate)}</p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                          <div className="flex items-center gap-2 font-medium text-slate-900"><MapPin className="h-4 w-4" /> Punto de encuentro</div>
                          <p className="mt-2">{item.tour?.meetingPoint ?? "Por confirmar"}</p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                          <div className="flex items-center gap-2 font-medium text-slate-900"><CreditCard className="h-4 w-4" /> Total</div>
                          <p className="mt-2">{formatPrice(item.booking.totalPriceCents, item.booking.currency)}</p>
                        </div>
                      </div>
                    </div>

                    <div className="w-full max-w-sm rounded-[1.5rem] bg-slate-950 p-5 text-white">
                      <p className="text-sm text-white/70">Asistentes</p>
                      <p className="mt-2 text-3xl font-semibold">{item.booking.attendeeCount}</p>
                      <p className="mt-4 text-sm leading-6 text-white/70">
                        Si cancelas con más de 24 horas de antelación, el reembolso es automático. Dentro de las 24 horas previas, puedes solicitar la cancelación, pero no habrá devolución.
                      </p>
                      <Button
                        className="mt-5 w-full bg-white text-slate-950 hover:bg-white/90"
                        disabled={!isCancellable || requestCancellation.isPending}
                        onClick={() => {
                          setCancellingId(item.booking.id);
                          requestCancellation.mutate({
                            bookingId: item.booking.id,
                            reason: "Solicitud iniciada desde el área del viajero.",
                          });
                        }}
                      >
                        {requestCancellation.isPending && cancellingId === item.booking.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Solicitar cancelación"
                        )}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
          </div>
        </section>
      </main>
    </div>
  );
}
