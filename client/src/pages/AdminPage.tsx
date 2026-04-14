import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout, { type DashboardMenuItem } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  CalendarDays,
  CircleDollarSign,
  LayoutDashboard,
  Loader2,
  Shield,
  Ticket,
  TimerReset,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const menuItems: DashboardMenuItem[] = [
  { icon: LayoutDashboard, label: "Resumen", path: "/admin" },
  { icon: CalendarDays, label: "Salidas", path: "/admin" },
  { icon: Ticket, label: "Reservas", path: "/admin" },
  { icon: TimerReset, label: "Cancelaciones", path: "/admin" },
];

function toLocalInputValue(timestamp?: number | null) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDateTime(timestamp?: number | null) {
  if (!timestamp) return "Fecha pendiente";
  return new Date(timestamp).toLocaleString("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  });
}

function formatPrice(cents: number, currency: string) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export default function AdminPage() {
  const { user, loading } = useAuth({ redirectOnUnauthenticated: true });
  const dashboardQuery = trpc.admin.dashboard.useQuery(undefined, {
    enabled: user?.role === "admin",
  });
  const toursQuery = trpc.tours.list.useQuery();

  const [tourId, setTourId] = useState<number | null>(null);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [maxAttendees, setMaxAttendees] = useState(18);
  const [priceOverrideCents, setPriceOverrideCents] = useState("");
  const [meetingPointOverride, setMeetingPointOverride] = useState("");

  const refresh = async () => {
    await dashboardQuery.refetch();
    await toursQuery.refetch();
  };

  const createSession = trpc.admin.createSession.useMutation({
    onSuccess: async () => {
      toast.success("Salida creada correctamente.");
      setStartsAt("");
      setEndsAt("");
      setPriceOverrideCents("");
      setMeetingPointOverride("");
      await refresh();
    },
    onError: error => toast.error(error.message),
  });

  const cancelSession = trpc.admin.cancelSession.useMutation({
    onSuccess: async () => {
      toast.success("La salida se ha cancelado.");
      await refresh();
    },
    onError: error => toast.error(error.message),
  });

  const resolveCancellation = trpc.admin.resolveCancellation.useMutation({
    onSuccess: async data => {
      toast.success(data.approved ? "La cancelación fue aprobada." : "La cancelación fue rechazada.");
      await refresh();
    },
    onError: error => toast.error(error.message),
  });

  const metrics = useMemo(() => {
    const bookings = dashboardQuery.data?.bookings ?? [];
    return {
      totalBookings: bookings.length,
      confirmedBookings: bookings.filter(item => item.booking.status === "confirmed").length,
      cancellationRequests: dashboardQuery.data?.cancellations.length ?? 0,
      grossRevenue: bookings
        .filter(item => item.booking.status === "confirmed")
        .reduce((sum, item) => sum + item.booking.totalPriceCents, 0),
    };
  }, [dashboardQuery.data]);

  if (loading || (user?.role === "admin" && dashboardQuery.isLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="max-w-lg rounded-[2rem] border bg-card p-8 text-center shadow-xl">
          <Shield className="mx-auto h-10 w-10 text-primary" />
          <h1 className="mt-4 text-2xl font-semibold">Acceso restringido</h1>
          <p className="mt-3 text-muted-foreground">
            Esta área está reservada para administradores. Si necesitas permisos, actualiza el rol del usuario desde la base de datos o la interfaz de gestión.
          </p>
          <Button asChild className="mt-6">
            <a href="/">Volver al sitio</a>
          </Button>
        </div>
      </div>
    );
  }

  const tours = toursQuery.data ?? [];
  const defaultTourId = tourId ?? tours[0]?.id ?? null;

  return (
    <DashboardLayout
      menuItems={menuItems}
      title="Administración de tours"
      loginTitle="Inicia sesión como administrador"
      loginDescription="Gestiona salidas, reservas, capacidad y solicitudes de cancelación."
    >
      <div className="space-y-6">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[1.75rem] bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Ticket className="h-4 w-4" /> Reservas totales</div>
            <p className="mt-3 text-3xl font-semibold">{metrics.totalBookings}</p>
          </div>
          <div className="rounded-[1.75rem] bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><CalendarDays className="h-4 w-4" /> Confirmadas</div>
            <p className="mt-3 text-3xl font-semibold">{metrics.confirmedBookings}</p>
          </div>
          <div className="rounded-[1.75rem] bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><TimerReset className="h-4 w-4" /> Cancelaciones</div>
            <p className="mt-3 text-3xl font-semibold">{metrics.cancellationRequests}</p>
          </div>
          <div className="rounded-[1.75rem] bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><CircleDollarSign className="h-4 w-4" /> Ingresos cobrados</div>
            <p className="mt-3 text-3xl font-semibold">{formatPrice(metrics.grossRevenue, "USD")}</p>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-[2rem] bg-card p-6 shadow-sm">
            <h2 className="text-2xl font-semibold">Crear nueva salida</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Define nuevas fechas, horario y cupo máximo. El sistema quedará preparado para añadir más tours sin cambiar la estructura.
            </p>
            <div className="mt-6 space-y-4">
              <div>
                <label className="text-sm font-medium">Tour</label>
                <select
                  className="mt-2 w-full rounded-2xl border bg-background px-4 py-3"
                  value={defaultTourId ?? ""}
                  onChange={event => setTourId(Number(event.target.value))}
                >
                  {tours.map(tour => (
                    <option key={tour.id} value={tour.id}>{tour.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium">Inicio</label>
                  <input type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} className="mt-2 w-full rounded-2xl border bg-background px-4 py-3" />
                </div>
                <div>
                  <label className="text-sm font-medium">Fin</label>
                  <input type="datetime-local" value={endsAt} onChange={event => setEndsAt(event.target.value)} className="mt-2 w-full rounded-2xl border bg-background px-4 py-3" />
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="text-sm font-medium">Cupo máximo</label>
                  <input type="number" min={1} max={100} value={maxAttendees} onChange={event => setMaxAttendees(Number(event.target.value) || 1)} className="mt-2 w-full rounded-2xl border bg-background px-4 py-3" />
                </div>
                <div>
                  <label className="text-sm font-medium">Precio opcional (centavos)</label>
                  <input value={priceOverrideCents} onChange={event => setPriceOverrideCents(event.target.value)} className="mt-2 w-full rounded-2xl border bg-background px-4 py-3" placeholder="Ej. 7500" />
                </div>
                <div>
                  <label className="text-sm font-medium">Punto de encuentro opcional</label>
                  <input value={meetingPointOverride} onChange={event => setMeetingPointOverride(event.target.value)} className="mt-2 w-full rounded-2xl border bg-background px-4 py-3" placeholder="Nueva ubicación" />
                </div>
              </div>
              <Button
                className="w-full"
                disabled={createSession.isPending || !defaultTourId || !startsAt || !endsAt}
                onClick={() => {
                  if (!defaultTourId || !startsAt || !endsAt) {
                    toast.error("Completa el tour, la fecha de inicio y la fecha de fin.");
                    return;
                  }
                  createSession.mutate({
                    tourId: defaultTourId,
                    startsAtUtcMs: new Date(startsAt).getTime(),
                    endsAtUtcMs: new Date(endsAt).getTime(),
                    maxAttendees,
                    priceOverrideCents: priceOverrideCents ? Number(priceOverrideCents) : null,
                    meetingPointOverride: meetingPointOverride || null,
                  });
                }}
              >
                {createSession.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Crear salida"}
              </Button>
            </div>
          </div>

          <div className="rounded-[2rem] bg-card p-6 shadow-sm">
            <h2 className="text-2xl font-semibold">Próximas salidas</h2>
            <div className="mt-6 space-y-3">
              {(dashboardQuery.data?.sessions ?? []).map(session => (
                <div key={session.id} className="flex flex-col gap-4 rounded-[1.5rem] border p-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Tour #{session.tourId}</p>
                    <h3 className="text-lg font-semibold">{formatDateTime(session.startsAtUtcMs)}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{session.bookedAttendees}/{session.maxAttendees} plazas · Estado: {session.status}</p>
                    {session.priceOverrideCents ? <p className="mt-1 text-sm text-muted-foreground">Precio especial: {formatPrice(session.priceOverrideCents, "USD")}</p> : null}
                  </div>
                  <Button
                    variant="outline"
                    disabled={cancelSession.isPending || session.status === "canceled"}
                    onClick={() => cancelSession.mutate({ sessionId: session.id, reason: "Salida cancelada desde el panel de administración." })}
                  >
                    Cancelar salida
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <div className="rounded-[2rem] bg-card p-6 shadow-sm">
            <h2 className="text-2xl font-semibold">Reservas recientes</h2>
            <div className="mt-6 space-y-3">
              {(dashboardQuery.data?.bookings ?? []).map(item => (
                <div key={item.booking.id} className="rounded-[1.5rem] border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">{item.tour?.name ?? "Tour"}</h3>
                      <p className="text-sm text-muted-foreground">Ref. {item.booking.publicReference} · {item.booking.customerEmail || "sin correo"}</p>
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      {item.booking.status}
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-3 text-sm text-muted-foreground">
                    <div>Fecha: {formatDateTime(item.session?.startsAtUtcMs)}</div>
                    <div>Asistentes: {item.booking.attendeeCount}</div>
                    <div>Total: {formatPrice(item.booking.totalPriceCents, item.booking.currency)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] bg-card p-6 shadow-sm">
            <h2 className="text-2xl font-semibold">Solicitudes de cancelación</h2>
            <div className="mt-6 space-y-3">
              {(dashboardQuery.data?.cancellations ?? []).map(cancellation => (
                <div key={cancellation.id} className="rounded-[1.5rem] border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">Reserva #{cancellation.bookingId}</h3>
                      <p className="text-sm text-muted-foreground">Estado de reembolso: {cancellation.refundStatus}</p>
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      {cancellation.eligibleForRefund ? "Con reembolso" : "Sin reembolso"}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{cancellation.requestReason || "Sin comentario del viajero."}</p>
                  {cancellation.resolvedAt ? (
                    <p className="mt-3 text-sm text-emerald-600">Resuelta: {formatDateTime(cancellation.resolvedAt.getTime())}</p>
                  ) : (
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button
                        variant="outline"
                        disabled={resolveCancellation.isPending}
                        onClick={() => resolveCancellation.mutate({ cancellationId: cancellation.id, approve: false, adminNotes: "Solicitud rechazada por administración." })}
                      >
                        Rechazar
                      </Button>
                      <Button
                        disabled={resolveCancellation.isPending}
                        onClick={() => resolveCancellation.mutate({ cancellationId: cancellation.id, approve: true, adminNotes: "Solicitud aprobada por administración." })}
                      >
                        Aprobar cancelación
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
