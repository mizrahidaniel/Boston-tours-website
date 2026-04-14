import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout, { type DashboardHeaderLink, type DashboardMenuItem } from "@/components/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { buildAdminCalendarModel, dateKeyToDate, toAdminDateKey } from "@/lib/adminCalendar";
import { trpc } from "@/lib/trpc";
import {
  AlertTriangle,
  Ban,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  MapPin,
  PlusCircle,
  Ticket,
  Users,
} from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";

const ADMIN_SECTIONS = ["resumen", "salidas", "reservas", "cancelaciones"] as const;
type AdminSection = (typeof ADMIN_SECTIONS)[number];

const ACTIVE_BOOKING_STATUSES = new Set(["pending_payment", "confirmed", "cancellation_requested"]);

const menuItems: DashboardMenuItem[] = [
  { icon: LayoutDashboard, label: "Resumen", path: "/admin/resumen" },
  { icon: CalendarDays, label: "Salidas", path: "/admin/salidas" },
  { icon: Ticket, label: "Reservas", path: "/admin/reservas" },
  { icon: ClipboardList, label: "Cancelaciones", path: "/admin/cancelaciones" },
];

const headerLinks: DashboardHeaderLink[] = [
  { href: "/", label: "Ver sitio" },
  { href: "/cuenta", label: "Mi cuenta" },
];

function isAdminSection(value?: string): value is AdminSection {
  return Boolean(value && ADMIN_SECTIONS.includes(value as AdminSection));
}

function formatCurrency(amountCents: number, currency = "usd") {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 2,
  }).format(amountCents / 100);
}

function formatDateTime(timestamp: number) {
  return new Date(timestamp).toLocaleString("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  });
}

function formatDateKeyLabel(dateKey: string) {
  return dateKeyToDate(dateKey).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function formatSessionStatus(status: "scheduled" | "sold_out" | "canceled" | "completed") {
  if (status === "scheduled") return "Programada";
  if (status === "sold_out") return "Completa";
  if (status === "canceled") return "Cancelada";
  return "Finalizada";
}

function formatBookingStatus(status: string) {
  if (status === "pending_payment") return "Pago pendiente";
  if (status === "confirmed") return "Confirmada";
  if (status === "cancellation_requested") return "Cancelación solicitada";
  if (status === "canceled_refunded") return "Cancelada con reembolso";
  if (status === "canceled_no_refund") return "Cancelada sin reembolso";
  return status;
}

function statusBadgeVariant(status: "scheduled" | "sold_out" | "canceled" | "completed") {
  if (status === "canceled") return "destructive" as const;
  if (status === "sold_out") return "secondary" as const;
  return "outline" as const;
}

function MetricCard({ title, value, description }: { title: string; value: string; description: string }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl font-semibold tracking-tight">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

type AdminPageProps = {
  section?: string;
};

export default function AdminPage({ section }: AdminPageProps) {
  const { user } = useAuth();
  const currentSection: AdminSection = isAdminSection(section) ? section : "resumen";
  const isAdmin = user?.role === "admin";

  const dashboardQuery = trpc.admin.dashboard.useQuery(undefined, {
    enabled: isAdmin,
  });
  const toursQuery = trpc.tours.list.useQuery(undefined, {
    enabled: isAdmin,
  });

  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [batchSelectedDates, setBatchSelectedDates] = useState<Date[]>([]);
  const [newSessionTourId, setNewSessionTourId] = useState<string>("");
  const [newSessionStart, setNewSessionStart] = useState("");
  const [newSessionEnd, setNewSessionEnd] = useState("");
  const [newSessionCapacity, setNewSessionCapacity] = useState("12");
  const [newSessionPriceOverride, setNewSessionPriceOverride] = useState("");
  const [newSessionMeetingPoint, setNewSessionMeetingPoint] = useState("");

  const calendarModel = useMemo(
    () =>
      buildAdminCalendarModel({
        sessions: dashboardQuery.data?.sessions ?? [],
        bookings: dashboardQuery.data?.bookings ?? [],
        tours: (toursQuery.data ?? []).map(tour => ({
          id: tour.id,
          name: tour.name,
          meetingPoint: tour.meetingPoint,
        })),
        selectedDateKey,
        selectedSessionId,
      }),
    [dashboardQuery.data?.sessions, dashboardQuery.data?.bookings, toursQuery.data, selectedDateKey, selectedSessionId],
  );

  const bookingById = useMemo(
    () => new Map((dashboardQuery.data?.bookings ?? []).map(record => [record.booking.id, record])),
    [dashboardQuery.data?.bookings],
  );

  const pendingCancellations = useMemo(
    () => (dashboardQuery.data?.cancellations ?? []).filter(item => !item.resolvedAt),
    [dashboardQuery.data?.cancellations],
  );

  const recentBookings = useMemo(() => (dashboardQuery.data?.bookings ?? []).slice(0, 8), [dashboardQuery.data?.bookings]);

  const activeBookingsCount = useMemo(
    () => (dashboardQuery.data?.bookings ?? []).filter(item => ACTIVE_BOOKING_STATUSES.has(item.booking.status)).length,
    [dashboardQuery.data?.bookings],
  );

  const batchSelectedDateKeys = useMemo(
    () => Array.from(new Set(batchSelectedDates.map(date => toAdminDateKey(date.getTime())))).sort(),
    [batchSelectedDates],
  );

  const batchCancelableEvents = useMemo(
    () =>
      calendarModel.upcomingEvents.filter(
        event => batchSelectedDateKeys.includes(event.dateKey) && event.status !== "canceled",
      ),
    [calendarModel.upcomingEvents, batchSelectedDateKeys],
  );

  const createSessionMutation = trpc.admin.createSession.useMutation({
    onSuccess: async session => {
      toast.success("Salida creada correctamente.");
      setSelectedDateKey(toAdminDateKey(session.startsAtUtcMs));
      setSelectedSessionId(session.id);
      setNewSessionStart("");
      setNewSessionEnd("");
      setNewSessionPriceOverride("");
      setNewSessionMeetingPoint("");
      await Promise.all([dashboardQuery.refetch(), toursQuery.refetch()]);
    },
    onError: error => {
      toast.error(error.message || "No se pudo crear la salida.");
    },
  });

  const cancelSessionMutation = trpc.admin.cancelSession.useMutation({
    onSuccess: async () => {
      toast.success("La salida quedó cancelada y ya no admite nuevas reservas.");
      await dashboardQuery.refetch();
    },
    onError: error => {
      toast.error(error.message || "No se pudo cancelar la salida.");
    },
  });

  const cancelDatesMutation = trpc.admin.cancelDates.useMutation({
    onSuccess: async result => {
      if (result.canceledSessionCount === 0) {
        toast.message("Las fechas seleccionadas ya estaban canceladas o no tenían salidas activas.");
      } else {
        toast.success(`Se cancelaron ${result.canceledSessionCount} salidas en ${result.affectedDateCount} fecha(s).`);
      }
      setBatchSelectedDates([]);
      await dashboardQuery.refetch();
    },
    onError: error => {
      toast.error(error.message || "No se pudieron bloquear las fechas seleccionadas.");
    },
  });

  const resolveCancellationMutation = trpc.admin.resolveCancellation.useMutation({
    onSuccess: async result => {
      toast.success(result.approved ? "Solicitud aprobada." : "Solicitud rechazada y reserva reactivada.");
      await dashboardQuery.refetch();
    },
    onError: error => {
      toast.error(error.message || "No se pudo resolver la solicitud.");
    },
  });

  const selectedDay = calendarModel.days.find(day => day.dateKey === calendarModel.selectedDateKey) ?? null;
  const selectedEvent = calendarModel.selectedEvent;

  async function handleCreateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const tourId = Number(newSessionTourId);
    const startsAtUtcMs = new Date(newSessionStart).getTime();
    const endsAtUtcMs = new Date(newSessionEnd).getTime();
    const maxAttendees = Number(newSessionCapacity);
    const priceOverrideDollars = newSessionPriceOverride.trim();

    if (!tourId || Number.isNaN(tourId)) {
      toast.error("Selecciona un tour para crear la salida.");
      return;
    }

    if (!startsAtUtcMs || !endsAtUtcMs || Number.isNaN(startsAtUtcMs) || Number.isNaN(endsAtUtcMs)) {
      toast.error("Define una fecha y hora válidas.");
      return;
    }

    if (endsAtUtcMs <= startsAtUtcMs) {
      toast.error("La hora de fin debe ser posterior a la de inicio.");
      return;
    }

    await createSessionMutation.mutateAsync({
      tourId,
      startsAtUtcMs,
      endsAtUtcMs,
      maxAttendees,
      priceOverrideCents: priceOverrideDollars ? Math.round(Number(priceOverrideDollars) * 100) : null,
      meetingPointOverride: newSessionMeetingPoint.trim() || null,
    });
  }

  async function handleCancelSession(sessionId: number) {
    await cancelSessionMutation.mutateAsync({
      sessionId,
      reason: "Cancelada desde la nueva vista de calendario administrativo.",
    });
  }

  async function handleCancelSelectedDates() {
    if (batchSelectedDateKeys.length === 0) {
      toast.error("Selecciona al menos una fecha para bloquearla.");
      return;
    }

    await cancelDatesMutation.mutateAsync({
      dateKeys: batchSelectedDateKeys,
      reason: "Bloqueada desde la gestión administrativa por fechas.",
    });
  }

  if (!isAdmin) {
    return (
      <DashboardLayout menuItems={menuItems} headerLinks={headerLinks} title="Administración">
        <Card className="mx-auto max-w-2xl">
          <CardHeader>
            <CardTitle>Acceso restringido</CardTitle>
            <CardDescription>Solo las cuentas con rol de administración pueden usar este panel.</CardDescription>
          </CardHeader>
        </Card>
      </DashboardLayout>
    );
  }

  if (dashboardQuery.isLoading || toursQuery.isLoading) {
    return (
      <DashboardLayout menuItems={menuItems} headerLinks={headerLinks} title="Administración">
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="flex items-center gap-3 rounded-2xl border bg-card px-5 py-4 text-card-foreground shadow-sm">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm text-muted-foreground">Cargando el panel administrativo…</span>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (dashboardQuery.error || toursQuery.error) {
    return (
      <DashboardLayout menuItems={menuItems} headerLinks={headerLinks} title="Administración">
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle>No se pudo cargar el panel</CardTitle>
            <CardDescription>
              {dashboardQuery.error?.message || toursQuery.error?.message || "Intenta recargar la página."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => void Promise.all([dashboardQuery.refetch(), toursQuery.refetch()])}>Reintentar</Button>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  }

  const summaryCards = (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        title="Fechas con actividad"
        value={String(calendarModel.days.length)}
        description="Días con al menos una salida disponible o ya cancelada en el calendario administrativo."
      />
      <MetricCard
        title="Salidas operativas"
        value={String(calendarModel.upcomingEvents.filter(event => event.status !== "canceled").length)}
        description="Salidas futuras que siguen visibles para operación o control de capacidad."
      />
      <MetricCard
        title="Reservas activas"
        value={String(activeBookingsCount)}
        description="Reservas pendientes de pago, confirmadas o con solicitud de cancelación abierta."
      />
      <MetricCard
        title="Solicitudes pendientes"
        value={String(pendingCancellations.length)}
        description="Peticiones de cancelación que todavía requieren revisión administrativa."
      />
    </div>
  );

  const dateExplorer = (
    <div className="grid gap-6 xl:grid-cols-[380px,minmax(0,1fr)]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Explorador por fecha</CardTitle>
            <CardDescription>
              Haz clic en un día para ver solo los tours programados en esa fecha y luego entrar al detalle de sus reservas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Calendar
              mode="single"
              selected={calendarModel.selectedDateKey ? dateKeyToDate(calendarModel.selectedDateKey) : undefined}
              onSelect={date => {
                if (!date) return;
                setSelectedDateKey(toAdminDateKey(date.getTime()));
                setSelectedSessionId(null);
              }}
              modifiers={{
                hasTours: calendarModel.days.map(day => day.date),
                hasCanceled: calendarModel.days.filter(day => day.hasCanceledSession).map(day => day.date),
                hasSoldOut: calendarModel.days.filter(day => day.hasSoldOutSession).map(day => day.date),
              }}
              modifiersClassNames={{
                hasTours: "bg-primary/10 font-semibold text-primary",
                hasCanceled: "ring-1 ring-destructive/40",
                hasSoldOut: "ring-1 ring-amber-500/40",
              }}
              className="rounded-2xl border"
            />
            <div className="rounded-2xl border bg-muted/40 p-4">
              <p className="text-sm font-medium text-foreground">
                {selectedDay ? selectedDay.label : "No hay una fecha seleccionada todavía."}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {selectedDay
                  ? `${selectedDay.sessionCount} salida(s), ${selectedDay.totalReservations} reserva(s) activas y ${selectedDay.totalAttendees} asistente(s) previstos.`
                  : "Selecciona una fecha del calendario para abrir su operación diaria."}
              </p>
              {selectedDay ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedDay.tourNames.map(name => (
                    <Badge key={name} variant="outline">{name}</Badge>
                  ))}
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bloquear varias fechas</CardTitle>
            <CardDescription>
              Selecciona una o varias fechas para cancelar todas las salidas activas que existan en esos días y dejarlas fuera de venta.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Calendar
              mode="multiple"
              selected={batchSelectedDates}
              onSelect={dates => setBatchSelectedDates(dates ?? [])}
              className="rounded-2xl border"
            />
            <div className="rounded-2xl border bg-muted/40 p-4">
              <p className="text-sm font-medium text-foreground">
                {batchSelectedDateKeys.length === 0
                  ? "Aún no has seleccionado fechas para bloquear."
                  : `${batchSelectedDateKeys.length} fecha(s) lista(s) para bloqueo.`}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {batchCancelableEvents.length > 0
                  ? `La acción cancelará ${batchCancelableEvents.length} salida(s) todavía activas y dejará esos días sin disponibilidad de reserva.`
                  : "Si una fecha ya estaba cancelada o no tiene salidas activas, se mantendrá sin cambios."}
              </p>
              {batchSelectedDateKeys.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {batchSelectedDateKeys.map(dateKey => (
                    <Badge key={dateKey} variant="secondary">{formatDateKeyLabel(dateKey)}</Badge>
                  ))}
                </div>
              ) : null}
            </div>
            <Button
              type="button"
              variant="destructive"
              className="w-full"
              disabled={batchSelectedDateKeys.length === 0 || cancelDatesMutation.isPending}
              onClick={() => void handleCancelSelectedDates()}
            >
              {cancelDatesMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Bloqueando fechas…
                </>
              ) : (
                <>
                  <Ban className="mr-2 h-4 w-4" />
                  Cancelar y bloquear fechas seleccionadas
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6" data-testid="admin-date-explorer">
        <Card>
          <CardHeader>
            <CardTitle>Tours del día seleccionado</CardTitle>
            <CardDescription>
              {calendarModel.selectedDateKey
                ? `Aquí solo aparecen las salidas del ${formatDateKeyLabel(calendarModel.selectedDateKey)}.`
                : "Selecciona una fecha del calendario para ver sus tours."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {calendarModel.selectedDayEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">
                No hay tours programados en la fecha seleccionada.
              </div>
            ) : (
              <div className="space-y-3">
                {calendarModel.selectedDayEvents.map(event => {
                  const isActive = event.id === selectedEvent?.id;
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => setSelectedSessionId(event.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        isActive ? "border-primary bg-primary/5 shadow-sm" : "hover:border-primary/40 hover:bg-muted/30"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-semibold text-foreground">{event.tourName}</span>
                            <Badge variant={statusBadgeVariant(event.status)}>{formatSessionStatus(event.status)}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{event.dateTimeLabel}</p>
                          <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            <MapPin className="h-4 w-4" />
                            {event.meetingPointLabel}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2 text-sm">
                          <span className="font-medium text-foreground">{event.reservationCount} reserva(s)</span>
                          <span className="text-muted-foreground">Ocupación {event.occupancyLabel}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={event.status === "canceled" || cancelSessionMutation.isPending}
                            onClick={async currentEvent => {
                              currentEvent.stopPropagation();
                              await handleCancelSession(event.id);
                            }}
                          >
                            Cancelar tour
                          </Button>
                        </div>
                      </div>
                      {event.status === "canceled" ? (
                        <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                          Motivo: {event.cancelReason}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="admin-selected-tour-bookings">
          <CardHeader>
            <CardTitle>{selectedEvent ? `Reservas de ${selectedEvent.tourName}` : "Reservas del tour seleccionado"}</CardTitle>
            <CardDescription>
              {selectedEvent
                ? `Revisa la lista individual de pasajeros y datos de compra para la salida de las ${selectedEvent.startLabel}.`
                : "Selecciona uno de los tours del día para abrir el detalle de las reservas."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!selectedEvent ? (
              <div className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">
                Aún no has elegido un tour específico dentro de la fecha.
              </div>
            ) : selectedEvent.reservationContacts.length === 0 ? (
              <div className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">
                Esta salida no tiene reservas activas registradas.
              </div>
            ) : (
              <ScrollArea className="max-h-[520px] pr-3">
                <div className="space-y-3">
                  {selectedEvent.reservationContacts.map(contact => (
                    <div key={contact.bookingId} className="rounded-2xl border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{contact.customerName}</p>
                          <p className="text-sm text-muted-foreground">{contact.customerEmail}</p>
                        </div>
                        <Badge variant="outline">{formatBookingStatus(contact.status)}</Badge>
                      </div>
                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        <div className="rounded-xl bg-muted/40 p-3 text-sm">
                          <p className="font-medium text-foreground">Reserva {contact.publicReference}</p>
                          <p className="mt-1 text-muted-foreground">{contact.attendeeCount} asistente(s)</p>
                          <p className="mt-1 text-muted-foreground">Importe {formatCurrency(contact.totalPriceCents, contact.currency)}</p>
                        </div>
                        <div className="rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground">
                          <p>Creada: {contact.createdAtLabel}</p>
                          <p className="mt-1">Pagada: {contact.paidAtLabel}</p>
                        </div>
                      </div>
                      <p className="mt-3 rounded-xl bg-background p-3 text-sm text-muted-foreground">{contact.attendeeNotes}</p>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );

  const reservationView = (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr),minmax(0,0.95fr)]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Reservas por salida</CardTitle>
            <CardDescription>
              Usa el calendario de “Salidas” para elegir un día. Aquí puedes revisar de un vistazo la salida actualmente seleccionada y sus pasajeros.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedEvent ? (
              <div className="space-y-4">
                <div className="rounded-2xl border bg-muted/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold text-foreground">{selectedEvent.tourName}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{selectedEvent.dateTimeLabel}</p>
                    </div>
                    <Badge variant={statusBadgeVariant(selectedEvent.status)}>{formatSessionStatus(selectedEvent.status)}</Badge>
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <div className="rounded-xl bg-background p-3 text-sm">
                      <p className="font-medium text-foreground">Reservas activas</p>
                      <p className="mt-1 text-muted-foreground">{selectedEvent.reservationCount}</p>
                    </div>
                    <div className="rounded-xl bg-background p-3 text-sm">
                      <p className="font-medium text-foreground">Asistencia prevista</p>
                      <p className="mt-1 text-muted-foreground">{selectedEvent.bookedAttendees}</p>
                    </div>
                    <div className="rounded-xl bg-background p-3 text-sm">
                      <p className="font-medium text-foreground">Plazas libres</p>
                      <p className="mt-1 text-muted-foreground">{selectedEvent.availableSpots}</p>
                    </div>
                  </div>
                </div>
                {selectedEvent.reservationContacts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">
                    La salida seleccionada no tiene reservas activas.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedEvent.reservationContacts.map(contact => (
                      <div key={contact.bookingId} className="rounded-2xl border p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-medium text-foreground">{contact.customerName}</p>
                            <p className="text-sm text-muted-foreground">{contact.customerEmail}</p>
                          </div>
                          <Badge variant="outline">{formatBookingStatus(contact.status)}</Badge>
                        </div>
                        <p className="mt-3 text-sm text-muted-foreground">
                          {contact.attendeeCount} asistente(s) · {formatCurrency(contact.totalPriceCents, contact.currency)}
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">Notas: {contact.attendeeNotes}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">
                Selecciona una fecha y luego un tour desde la sección “Salidas” para abrir aquí su detalle de reservas.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Reservas recientes</CardTitle>
            <CardDescription>
              Vista rápida de las últimas compras para responder consultas o validar información sin cambiar de sección.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentBookings.map(record => (
                <div key={record.booking.id} className="rounded-2xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{record.tour?.name ?? `Tour #${record.booking.tourId}`}</p>
                      <p className="text-sm text-muted-foreground">{record.booking.publicReference}</p>
                    </div>
                    <Badge variant="outline">{formatBookingStatus(record.booking.status)}</Badge>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {record.session ? formatDateTime(record.session.startsAtUtcMs) : "Salida pendiente"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {record.booking.customerName || "Sin nombre"} · {record.booking.customerEmail || "Sin email"}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  const cancellationsView = (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr),minmax(0,0.8fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Solicitudes de cancelación</CardTitle>
          <CardDescription>
            Revisa los pedidos abiertos, apruébalos o recházalos y mantén trazabilidad operativa desde un único panel.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pendingCancellations.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">
              No hay solicitudes de cancelación pendientes en este momento.
            </div>
          ) : (
            <div className="space-y-4">
              {pendingCancellations.map(request => {
                const bookingRecord = bookingById.get(request.bookingId);
                return (
                  <div key={request.id} className="rounded-2xl border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">
                          {bookingRecord?.tour?.name ?? `Tour #${bookingRecord?.booking.tourId ?? "-"}`}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Reserva {bookingRecord?.booking.publicReference ?? request.bookingId} · {request.requestReason ?? "Sin motivo indicado"}
                        </p>
                      </div>
                      <Badge variant="secondary">Pendiente</Badge>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      Solicitada el {request.requestedAt?.toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button
                        type="button"
                        onClick={() =>
                          void resolveCancellationMutation.mutateAsync({
                            cancellationId: request.id,
                            approve: true,
                            adminNotes: "Aprobada desde el panel administrativo rediseñado.",
                          })
                        }
                        disabled={resolveCancellationMutation.isPending}
                      >
                        Aprobar cancelación
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          void resolveCancellationMutation.mutateAsync({
                            cancellationId: request.id,
                            approve: false,
                            adminNotes: "Rechazada desde el panel administrativo rediseñado.",
                          })
                        }
                        disabled={resolveCancellationMutation.isPending}
                      >
                        Rechazar y reactivar reserva
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resumen operativo</CardTitle>
          <CardDescription>Indicadores rápidos para anticipar conflictos de agenda o de atención al cliente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-2xl border bg-muted/40 p-4">
            <p className="text-sm font-medium text-foreground">Reservas en seguimiento</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">{activeBookingsCount}</p>
          </div>
          <div className="rounded-2xl border bg-muted/40 p-4">
            <p className="text-sm font-medium text-foreground">Fechas seleccionadas para bloqueo</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">{batchSelectedDateKeys.length}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Puedes preparar el bloqueo masivo desde la sección “Salidas”.
            </p>
          </div>
          <div className="rounded-2xl border bg-muted/40 p-4">
            <p className="text-sm font-medium text-foreground">Próxima fecha activa</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {calendarModel.days[0] ? formatDateKeyLabel(calendarModel.days[0].dateKey) : "Sin salidas futuras registradas."}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const summaryView = (
    <div className="space-y-6">
      <Card className="overflow-hidden border-primary/20 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.14),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.10),transparent_35%)]">
        <CardHeader className="pb-4">
          <CardTitle className="text-2xl font-semibold tracking-tight">Centro de control administrativo</CardTitle>
          <CardDescription>
            El panel ahora prioriza un flujo más claro: eliges una fecha, ves únicamente los tours de ese día y, al abrir uno, accedes al detalle individual de sus reservas.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <a href="/admin/salidas">Abrir gestión por fechas</a>
          </Button>
          <Button asChild variant="outline">
            <a href="/admin/cancelaciones">Revisar cancelaciones</a>
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr),minmax(0,0.85fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Próximos días con actividad</CardTitle>
            <CardDescription>
              Vista compacta para saber qué fechas requerirán seguimiento operativo en las próximas jornadas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {calendarModel.days.slice(0, 6).map(day => (
                <div key={day.dateKey} className="rounded-2xl border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{day.label}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {day.sessionCount} salida(s) · {day.totalReservations} reserva(s)
                      </p>
                    </div>
                    <Badge variant={day.hasCanceledSession ? "destructive" : "outline"}>
                      {day.hasCanceledSession ? "Con cancelaciones" : "Operativa"}
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {day.tourNames.map(name => (
                      <Badge key={name} variant="secondary">{name}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Nueva salida</CardTitle>
            <CardDescription>
              Mantén la creación manual disponible, pero dentro de un bloque más corto y fácil de entender.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleCreateSession}>
              <div className="space-y-2">
                <Label htmlFor="tourId">Tour</Label>
                <select
                  id="tourId"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background"
                  value={newSessionTourId}
                  onChange={event => setNewSessionTourId(event.target.value)}
                >
                  <option value="">Selecciona un tour</option>
                  {(toursQuery.data ?? []).map(tour => (
                    <option key={tour.id} value={tour.id}>{tour.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="startsAt">Inicio</Label>
                  <Input id="startsAt" type="datetime-local" value={newSessionStart} onChange={event => setNewSessionStart(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endsAt">Fin</Label>
                  <Input id="endsAt" type="datetime-local" value={newSessionEnd} onChange={event => setNewSessionEnd(event.target.value)} />
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="capacity">Capacidad</Label>
                  <Input id="capacity" type="number" min="1" max="100" value={newSessionCapacity} onChange={event => setNewSessionCapacity(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priceOverride">Precio personalizado (USD)</Label>
                  <Input id="priceOverride" type="number" min="0" step="0.01" value={newSessionPriceOverride} onChange={event => setNewSessionPriceOverride(event.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="meetingPoint">Punto de encuentro</Label>
                <Textarea id="meetingPoint" value={newSessionMeetingPoint} onChange={event => setNewSessionMeetingPoint(event.target.value)} placeholder="Opcional. Se usa si necesitas sobreescribir el punto estándar del tour." />
              </div>
              <Button type="submit" className="w-full" disabled={createSessionMutation.isPending}>
                {createSessionMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creando salida…
                  </>
                ) : (
                  <>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Crear salida
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  return (
    <DashboardLayout menuItems={menuItems} headerLinks={headerLinks} title="Administración de Boston Tours">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Administración operativa</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              La navegación lateral ya divide el panel en vistas reales y la gestión de salidas se centra en fechas, tours del día y reservas individuales.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <div className="flex items-center gap-2 rounded-full border bg-background px-3 py-1.5">
              <Users className="h-4 w-4" />
              {activeBookingsCount} reservas activas
            </div>
            <div className="flex items-center gap-2 rounded-full border bg-background px-3 py-1.5">
              <CalendarRange className="h-4 w-4" />
              {calendarModel.days.length} fechas operativas
            </div>
          </div>
        </div>

        {summaryCards}

        <Separator />

        {currentSection === "resumen" ? summaryView : null}
        {currentSection === "salidas" ? dateExplorer : null}
        {currentSection === "reservas" ? reservationView : null}
        {currentSection === "cancelaciones" ? cancellationsView : null}

        <Card className="border-dashed bg-muted/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4" />
              Regla operativa actual
            </CardTitle>
            <CardDescription>
              Cuando cancelas una salida individual o bloqueas varias fechas, esas salidas quedan fuera de venta y ya no aceptan nuevas reservas desde la experiencia pública.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </DashboardLayout>
  );
}
