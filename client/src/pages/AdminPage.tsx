import { useMemo, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout, { type DashboardMenuItem } from "@/components/DashboardLayout";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import {
  buildAdminCalendarModel,
  toAdminDateKey,
} from "@/lib/adminCalendar";
import { trpc } from "@/lib/trpc";
import {
  CalendarDays,
  CircleDollarSign,
  LayoutDashboard,
  Loader2,
  MapPin,
  Shield,
  Ticket,
  TimerReset,
  Users,
} from "lucide-react";
import { toast } from "sonner";

const menuItems: DashboardMenuItem[] = [
  { icon: LayoutDashboard, label: "Resumen", path: "/admin" },
  { icon: CalendarDays, label: "Salidas", path: "/admin" },
  { icon: Ticket, label: "Reservas", path: "/admin" },
  { icon: TimerReset, label: "Cancelaciones", path: "/admin" },
];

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

function formatSessionStatus(status: "scheduled" | "sold_out" | "canceled" | "completed") {
  switch (status) {
    case "scheduled":
      return "Programada";
    case "sold_out":
      return "Completa";
    case "canceled":
      return "Cancelada";
    case "completed":
      return "Realizada";
    default:
      return status;
  }
}

function formatBookingStatus(
  status:
    | "pending_payment"
    | "confirmed"
    | "cancellation_requested"
    | "canceled_refunded"
    | "canceled_no_refund",
) {
  switch (status) {
    case "pending_payment":
      return "Pago pendiente";
    case "confirmed":
      return "Confirmada";
    case "cancellation_requested":
      return "Cancelación solicitada";
    case "canceled_refunded":
      return "Cancelada con reembolso";
    case "canceled_no_refund":
      return "Cancelada sin reembolso";
    default:
      return status;
  }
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
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);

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

  const tours = toursQuery.data ?? [];
  const defaultTourId = tourId ?? tours[0]?.id ?? null;

  const adminCalendar = useMemo(
    () =>
      buildAdminCalendarModel({
        sessions: dashboardQuery.data?.sessions ?? [],
        bookings: dashboardQuery.data?.bookings ?? [],
        tours: tours.map(tour => ({
          id: tour.id,
          name: tour.name,
          meetingPoint: tour.meetingPoint,
        })),
        selectedDateKey,
        selectedSessionId,
      }),
    [dashboardQuery.data, tours, selectedDateKey, selectedSessionId],
  );

  const selectedDay = adminCalendar.days.find(day => day.dateKey === adminCalendar.selectedDateKey) ?? null;

  const metrics = useMemo(() => {
    const bookings = dashboardQuery.data?.bookings ?? [];
    return {
      upcomingSessions: adminCalendar.upcomingEvents.length,
      upcomingAttendees: adminCalendar.upcomingEvents.reduce((sum, event) => sum + event.bookedAttendees, 0),
      cancellationRequests: dashboardQuery.data?.cancellations.filter(item => !item.resolvedAt).length ?? 0,
      grossRevenue: bookings
        .filter(item => item.booking.status === "confirmed")
        .reduce((sum, item) => sum + item.booking.totalPriceCents, 0),
    };
  }, [adminCalendar.upcomingEvents, dashboardQuery.data]);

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

  return (
    <DashboardLayout
      menuItems={menuItems}
      title="Administración de tours"
      loginTitle="Inicia sesión como administrador"
      loginDescription="Consulta la agenda operativa, revisa reservas y responde cancelaciones desde un único panel."
    >
      <div className="space-y-6">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[1.75rem] bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><CalendarDays className="h-4 w-4" /> Próximas salidas</div>
            <p className="mt-3 text-3xl font-semibold">{metrics.upcomingSessions}</p>
          </div>
          <div className="rounded-[1.75rem] bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Users className="h-4 w-4" /> Viajeros previstos</div>
            <p className="mt-3 text-3xl font-semibold">{metrics.upcomingAttendees}</p>
          </div>
          <div className="rounded-[1.75rem] bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><TimerReset className="h-4 w-4" /> Cancelaciones pendientes</div>
            <p className="mt-3 text-3xl font-semibold">{metrics.cancellationRequests}</p>
          </div>
          <div className="rounded-[1.75rem] bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><CircleDollarSign className="h-4 w-4" /> Ingresos cobrados</div>
            <p className="mt-3 text-3xl font-semibold">{formatPrice(metrics.grossRevenue, "USD")}</p>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-[2rem] bg-card p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold">Calendario operativo</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Cada día resaltado indica que hay al menos una salida programada. Selecciona una fecha para ver los tours de ese día y revisar rápidamente la ocupación.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <p className="font-medium text-slate-900">{selectedDay?.label ?? "Sin fecha seleccionada"}</p>
                <p className="mt-1">{selectedDay ? `${selectedDay.sessionCount} salidas · ${selectedDay.totalAttendees} viajeros` : "Selecciona un día con actividad"}</p>
              </div>
            </div>

            <div className="mt-6 flex justify-center">
              <Calendar
                mode="single"
                selected={selectedDay?.date}
                onSelect={date => {
                  if (!date) return;
                  setSelectedDateKey(toAdminDateKey(date.getTime()));
                  setSelectedSessionId(null);
                }}
                modifiers={{
                  hasTours: adminCalendar.days.map(day => day.date),
                  hasSoldOut: adminCalendar.days.filter(day => day.hasSoldOutSession).map(day => day.date),
                  hasCanceled: adminCalendar.days.filter(day => day.hasCanceledSession).map(day => day.date),
                }}
                modifiersClassNames={{
                  hasTours: "bg-amber-50 text-slate-950 font-semibold",
                  hasSoldOut: "ring-2 ring-amber-300 ring-inset",
                  hasCanceled: "line-through opacity-60",
                }}
                className="rounded-[1.75rem] border bg-background"
              />
            </div>

            <div className="mt-6 grid gap-3 md:grid-cols-3">
              <div className="rounded-[1.5rem] border bg-background p-4">
                <p className="text-sm font-medium text-muted-foreground">Días con actividad</p>
                <p className="mt-2 text-2xl font-semibold">{adminCalendar.days.length}</p>
              </div>
              <div className="rounded-[1.5rem] border bg-background p-4">
                <p className="text-sm font-medium text-muted-foreground">Tours del día</p>
                <p className="mt-2 text-2xl font-semibold">{selectedDay?.tourNames.length ?? 0}</p>
              </div>
              <div className="rounded-[1.5rem] border bg-background p-4">
                <p className="text-sm font-medium text-muted-foreground">Reservas del día</p>
                <p className="mt-2 text-2xl font-semibold">{selectedDay?.totalReservations ?? 0}</p>
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] bg-card p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold">Agenda de próximas salidas</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Aquí se ven todas las próximas salidas en orden cronológico, con su ocupación y el número de reservas activas. Haz clic en una salida para abrir el detalle completo.
                </p>
              </div>
              <p className="rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white">
                {adminCalendar.upcomingEvents.length} salidas visibles
              </p>
            </div>

            <div className="mt-6 max-h-[35rem] space-y-3 overflow-y-auto pr-1" data-testid="admin-upcoming-agenda">
              {adminCalendar.upcomingEvents.length === 0 ? (
                <div className="rounded-[1.5rem] border border-dashed p-6 text-sm text-muted-foreground">
                  No hay salidas futuras registradas en este momento.
                </div>
              ) : (
                adminCalendar.upcomingEvents.map((event, index) => {
                  const previousEvent = adminCalendar.upcomingEvents[index - 1];
                  const showDayDivider = !previousEvent || previousEvent.dateKey !== event.dateKey;
                  const isSelected = event.id === adminCalendar.selectedSessionId;

                  return (
                    <div key={event.id} className="space-y-3">
                      {showDayDivider ? (
                        <div className="pt-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                          {adminCalendar.days.find(day => day.dateKey === event.dateKey)?.label ?? event.dateTimeLabel}
                        </div>
                      ) : null}

                      <button
                        type="button"
                        className={`w-full rounded-[1.5rem] border p-4 text-left transition ${isSelected ? "border-slate-950 bg-slate-950 text-white shadow-lg" : "bg-background hover:border-slate-300"}`}
                        onClick={() => {
                          setSelectedDateKey(event.dateKey);
                          setSelectedSessionId(event.id);
                        }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className={`text-sm ${isSelected ? "text-white/70" : "text-muted-foreground"}`}>{event.startLabel} · {formatSessionStatus(event.status)}</p>
                            <h3 className="mt-1 text-lg font-semibold">{event.tourName}</h3>
                            <p className={`mt-2 text-sm ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>{event.bookedAttendees} viajeros · {event.reservationCount} reservas activas · {event.occupancyLabel} plazas</p>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] ${isSelected ? "bg-white/15 text-white" : "bg-muted text-muted-foreground"}`}>
                            {formatSessionStatus(event.status)}
                          </span>
                        </div>
                        <div className={`mt-4 flex items-start gap-2 text-sm ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{event.meetingPointLabel}</span>
                        </div>
                        {event.status === "canceled" ? (
                          <p className={`mt-3 text-sm ${isSelected ? "text-rose-100" : "text-rose-600"}`}>Motivo: {event.cancelReason}</p>
                        ) : null}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-[2rem] bg-card p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold">Detalle de la salida</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Consulta las reservas asociadas a la salida seleccionada para ver rápidamente el contacto, el tamaño del grupo y cualquier nota operativa relevante.
                </p>
              </div>
              {adminCalendar.selectedEvent ? (
                <Button
                  variant="outline"
                  disabled={cancelSession.isPending || adminCalendar.selectedEvent.status === "canceled"}
                  onClick={() => cancelSession.mutate({
                    sessionId: adminCalendar.selectedEvent!.id,
                    reason: "Salida cancelada desde el panel de administración.",
                  })}
                >
                  {cancelSession.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cancelar salida"}
                </Button>
              ) : null}
            </div>

            {adminCalendar.selectedEvent ? (
              <div className="mt-6 space-y-5">
                <div className="rounded-[1.75rem] border bg-background p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{adminCalendar.selectedEvent.dateTimeLabel}</p>
                      <h3 className="mt-1 text-2xl font-semibold">{adminCalendar.selectedEvent.tourName}</h3>
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      {formatSessionStatus(adminCalendar.selectedEvent.status)}
                    </span>
                  </div>

                  <div className="mt-5 grid gap-3 md:grid-cols-4">
                    <div className="rounded-[1.25rem] bg-slate-50 p-4">
                      <p className="text-sm text-slate-600">Viajeros</p>
                      <p className="mt-2 text-2xl font-semibold text-slate-950">{adminCalendar.selectedEvent.bookedAttendees}</p>
                    </div>
                    <div className="rounded-[1.25rem] bg-slate-50 p-4">
                      <p className="text-sm text-slate-600">Reservas activas</p>
                      <p className="mt-2 text-2xl font-semibold text-slate-950">{adminCalendar.selectedEvent.reservationCount}</p>
                    </div>
                    <div className="rounded-[1.25rem] bg-slate-50 p-4">
                      <p className="text-sm text-slate-600">Plazas libres</p>
                      <p className="mt-2 text-2xl font-semibold text-slate-950">{adminCalendar.selectedEvent.availableSpots}</p>
                    </div>
                    <div className="rounded-[1.25rem] bg-slate-50 p-4">
                      <p className="text-sm text-slate-600">Ocupación</p>
                      <p className="mt-2 text-2xl font-semibold text-slate-950">{adminCalendar.selectedEvent.occupancyLabel}</p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-[1.25rem] border border-dashed p-4 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground">Punto de encuentro</p>
                    <p className="mt-2">{adminCalendar.selectedEvent.meetingPointLabel}</p>
                    {adminCalendar.selectedEvent.status === "canceled" ? (
                      <p className="mt-3 text-rose-600">Cancelada: {adminCalendar.selectedEvent.cancelReason}</p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-3" data-testid="admin-selected-session-reservations">
                  {adminCalendar.selectedEvent.reservationContacts.length === 0 ? (
                    <div className="rounded-[1.5rem] border border-dashed p-6 text-sm text-muted-foreground">
                      Todavía no hay reservas activas para esta salida.
                    </div>
                  ) : (
                    adminCalendar.selectedEvent.reservationContacts.map(contact => (
                      <article key={contact.bookingId} className="rounded-[1.5rem] border p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Ref. {contact.publicReference}</p>
                            <h4 className="mt-1 text-lg font-semibold">{contact.customerName}</h4>
                            <p className="mt-1 text-sm text-muted-foreground">{contact.customerEmail}</p>
                          </div>
                          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                            {formatBookingStatus(contact.status)}
                          </span>
                        </div>

                        <div className="mt-4 grid gap-3 md:grid-cols-3 text-sm text-muted-foreground">
                          <div>Grupo: {contact.attendeeCount} personas</div>
                          <div>Total: {formatPrice(contact.totalPriceCents, contact.currency)}</div>
                          <div>Pagada: {contact.paidAtLabel}</div>
                        </div>

                        <div className="mt-4 rounded-[1.25rem] bg-slate-50 p-4 text-sm text-slate-700">
                          <p className="font-medium text-slate-950">Notas para la operación</p>
                          <p className="mt-2 leading-6">{contact.attendeeNotes}</p>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-[1.5rem] border border-dashed p-6 text-sm text-muted-foreground">
                Selecciona una salida en la agenda o en el calendario para abrir su ficha operativa.
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="rounded-[2rem] bg-card p-6 shadow-sm">
              <h2 className="text-2xl font-semibold">Crear nueva salida</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Añade una salida extraordinaria, ajusta el cupo máximo o define un punto de encuentro especial para una fecha concreta.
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
                    <input type="number" min={1} max={100} value={maxAttendees} onChange={event => setMaxAttendees(Math.max(1, Number(event.target.value) || 1))} className="mt-2 w-full rounded-2xl border bg-background px-4 py-3" />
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
              <h2 className="text-2xl font-semibold">Solicitudes de cancelación</h2>
              <div className="mt-6 space-y-3">
                {(dashboardQuery.data?.cancellations ?? []).length === 0 ? (
                  <div className="rounded-[1.5rem] border border-dashed p-5 text-sm text-muted-foreground">
                    No hay solicitudes pendientes ahora mismo.
                  </div>
                ) : (
                  (dashboardQuery.data?.cancellations ?? []).map(cancellation => (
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
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold">Reservas recientes</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Vista rápida de las últimas reservas para detectar incidencias de pago o validar si la agenda operativa refleja correctamente las nuevas ventas.
              </p>
            </div>
            <p className="rounded-full bg-muted px-4 py-2 text-sm font-medium text-muted-foreground">
              {(dashboardQuery.data?.bookings ?? []).length} reservas
            </p>
          </div>
          <div className="mt-6 grid gap-3 lg:grid-cols-2">
            {(dashboardQuery.data?.bookings ?? []).slice(0, 8).map(item => (
              <div key={item.booking.id} className="rounded-[1.5rem] border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{item.tour?.name ?? "Tour"}</h3>
                    <p className="text-sm text-muted-foreground">Ref. {item.booking.publicReference} · {item.booking.customerEmail || "sin correo"}</p>
                  </div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    {formatBookingStatus(item.booking.status)}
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
        </section>
      </div>
    </DashboardLayout>
  );
}
