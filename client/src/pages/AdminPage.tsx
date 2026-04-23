import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout, { type DashboardHeaderLink, type DashboardMenuItem } from "@/components/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { buildAdminCalendarModel, dateKeyToDate, toAdminDateKey } from "@/lib/adminCalendar";
import { formatBookingPartyLabel } from "../../../shared/booking";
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
  Search,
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

function scrollToAdminSection(sectionId: string) {
  if (typeof document === "undefined") return;
  document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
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

function formatResolvedCancellationStatus(refundStatus: string, eligibleForRefund: number) {
  if (refundStatus === "succeeded") return "Reembolso completado";
  if (refundStatus === "pending") return "Reembolso en proceso";
  if (eligibleForRefund) return "Cancelación aprobada";
  return "Cancelación resuelta sin reembolso";
}

function resolvedCancellationBadgeVariant(refundStatus: string, eligibleForRefund: number): "default" | "secondary" | "outline" {
  if (refundStatus === "succeeded") return "default";
  if (refundStatus === "pending") return "secondary";
  if (eligibleForRefund) return "secondary";
  return "outline";
}

function statusBadgeVariant(status: "scheduled" | "sold_out" | "canceled" | "completed") {
  if (status === "canceled") return "destructive" as const;
  if (status === "sold_out") return "secondary" as const;
  return "outline" as const;
}

function MetricCard({ title, value, description }: { title: string; value: string; description: string }) {
  return (
    <Card>
      <CardHeader className="space-y-2 pb-3">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl font-semibold tracking-tight sm:text-3xl">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

function CalendarLegendItem({
  label,
  description,
  swatchClassName,
}: {
  label: string;
  description: string;
  swatchClassName: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border bg-background/80 p-3">
      <span aria-hidden="true" className={`mt-0.5 inline-flex h-4 w-4 shrink-0 rounded-full border ${swatchClassName}`} />
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs leading-5 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function SectionTabs({ currentSection }: { currentSection: AdminSection }) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex min-w-max gap-2">
        {menuItems.map(item => {
          const isActive = item.path.endsWith(currentSection);
          return (
            <Button key={item.path} asChild size="sm" variant={isActive ? "default" : "outline"} className="h-11 rounded-full px-4">
              <a href={item.path}>
                <item.icon className="mr-2 h-4 w-4" />
                {item.label}
              </a>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function StepCard({
  step,
  title,
  description,
  children,
  id,
}: {
  step: string;
  title: string;
  description: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <Card id={id}>
      <CardHeader className="space-y-2 pb-4">
        <Badge variant="outline" className="w-fit rounded-full px-3 py-1 text-xs font-medium">
          {step}
        </Badge>
        <div className="space-y-1">
          <CardTitle className="text-lg">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed px-4 py-6 text-sm text-muted-foreground">
      <p className="font-medium text-foreground">{title}</p>
      <p className="mt-2">{description}</p>
    </div>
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
  const [bookingSearch, setBookingSearch] = useState("");
  const [showBlockDates, setShowBlockDates] = useState(false);
  const [showCreateSession, setShowCreateSession] = useState(false);
  const [newSessionTourId, setNewSessionTourId] = useState<string>("");
  const [newSessionStart, setNewSessionStart] = useState("");
  const [newSessionEnd, setNewSessionEnd] = useState("");
  const [newSessionCapacity, setNewSessionCapacity] = useState("25");
  const [newSessionPriceOverride, setNewSessionPriceOverride] = useState("");
  const [newSessionMeetingPoint, setNewSessionMeetingPoint] = useState("");
  const [customPaymentAmount, setCustomPaymentAmount] = useState("");
  const [customPaymentDescription, setCustomPaymentDescription] = useState("Tour privado o cobro especial");
  const [customPaymentEmail, setCustomPaymentEmail] = useState("");
  const [customPaymentName, setCustomPaymentName] = useState("");
  const [generatedCustomPaymentUrl, setGeneratedCustomPaymentUrl] = useState<string | null>(null);
  const [generatedCustomPaymentReference, setGeneratedCustomPaymentReference] = useState<string | null>(null);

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

  const resolvedCancellations = useMemo(
    () =>
      (dashboardQuery.data?.cancellations ?? [])
        .filter(item => item.resolvedAt)
        .sort((a, b) => (b.resolvedAt?.getTime() ?? 0) - (a.resolvedAt?.getTime() ?? 0)),
    [dashboardQuery.data?.cancellations],
  );

  const canceledSessions = useMemo(
    () => calendarModel.upcomingEvents.filter(event => event.status === "canceled"),
    [calendarModel.upcomingEvents],
  );

  const recentBookings = useMemo(() => (dashboardQuery.data?.bookings ?? []).slice(0, 12), [dashboardQuery.data?.bookings]);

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

  const filteredBookings = useMemo(() => {
    const query = bookingSearch.trim().toLowerCase();
    if (!query) return recentBookings;
    return (dashboardQuery.data?.bookings ?? []).filter(record => {
      const haystack = [
        record.booking.publicReference,
        record.booking.customerName,
        record.booking.customerEmail,
        record.booking.customerPhone,
        record.tour?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [bookingSearch, dashboardQuery.data?.bookings, recentBookings]);

  const createSessionMutation = trpc.admin.createSession.useMutation({
    onSuccess: async session => {
      toast.success("Salida creada correctamente.");
      setSelectedDateKey(toAdminDateKey(session.startsAtUtcMs));
      setSelectedSessionId(session.id);
      setNewSessionStart("");
      setNewSessionEnd("");
      setNewSessionPriceOverride("");
      setNewSessionMeetingPoint("");
      setShowCreateSession(false);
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
      setShowBlockDates(false);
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

  const customPaymentLinkMutation = trpc.admin.createCustomPaymentLink.useMutation({
    onSuccess: result => {
      setGeneratedCustomPaymentUrl(result.url);
      setGeneratedCustomPaymentReference(result.paymentReference);
      toast.success("Enlace de pago creado correctamente.");
    },
    onError: error => {
      toast.error(error.message || "No se pudo crear el enlace de pago.");
    },
  });

  const selectedDay = calendarModel.days.find(day => day.dateKey === calendarModel.selectedDateKey) ?? null;
  const selectedEvent = calendarModel.selectedEvent;
  const mobileActionBar = currentSection === "salidas" && calendarModel.selectedDateKey ? (
    <div
      data-testid="admin-mobile-action-bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 shadow-[0_-12px_32px_rgba(15,23,42,0.16)] backdrop-blur sm:hidden"
    >
      <div className="mx-auto flex max-w-md flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
              {selectedEvent ? "Tour abierto" : "Fecha seleccionada"}
            </p>
            <p className="truncate text-sm font-semibold text-foreground">
              {selectedEvent ? selectedEvent.tourName : formatDateKeyLabel(calendarModel.selectedDateKey)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {selectedEvent
                ? `${formatDateKeyLabel(calendarModel.selectedDateKey)} · ${selectedEvent.startLabel}`
                : selectedDay
                  ? `${selectedDay.sessionCount} salida(s) y ${selectedDay.totalReservations} reserva(s) activas.`
                  : "Sin tours programados en esta fecha."}
            </p>
          </div>
          {selectedEvent ? (
            <Badge variant={statusBadgeVariant(selectedEvent.status)}>{formatSessionStatus(selectedEvent.status)}</Badge>
          ) : selectedDay ? (
            <Badge variant="secondary">{selectedDay.sessionCount} salida(s)</Badge>
          ) : (
            <Badge variant="outline">Sin tours</Badge>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="h-11" onClick={() => scrollToAdminSection("admin-step-tours")}>
            Tours del día
          </Button>
          <Button
            type="button"
            className="h-11"
            disabled={!selectedEvent && calendarModel.selectedDayEvents.length === 0}
            onClick={() => scrollToAdminSection(selectedEvent ? "admin-step-bookings" : "admin-step-tours")}
          >
            {selectedEvent ? "Reservas" : "Ver tours"}
          </Button>
          {selectedEvent ? (
            <Button
              type="button"
              variant="destructive"
              className="col-span-2 h-11"
              disabled={selectedEvent.status === "canceled" || cancelSessionMutation.isPending}
              onClick={() => void handleCancelSession(selectedEvent.id)}
            >
              {selectedEvent.status === "canceled" ? "Tour ya cancelado" : "Cancelar tour abierto"}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="col-span-2 h-11"
              onClick={() => {
                setBatchSelectedDates([dateKeyToDate(calendarModel.selectedDateKey)]);
                setShowBlockDates(true);
                scrollToAdminSection("admin-block-dates");
              }}
            >
              Bloquear esta fecha
            </Button>
          )}
        </div>
      </div>
    </div>
  ) : null;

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

    if (!maxAttendees || Number.isNaN(maxAttendees) || maxAttendees <= 0) {
      toast.error("La capacidad debe ser mayor que cero.");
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
      reason: "Cancelada desde la vista administrativa simplificada.",
    });
  }

  async function handleCancelSelectedDates() {
    if (batchSelectedDateKeys.length === 0) {
      toast.error("Selecciona al menos una fecha para bloquearla.");
      return;
    }

    await cancelDatesMutation.mutateAsync({
      dateKeys: batchSelectedDateKeys,
      reason: "Bloqueada desde la gestión administrativa simplificada.",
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

  const summaryView = (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Fechas con actividad"
          value={String(calendarModel.days.length)}
          description="Días con al menos una salida disponible o ya cancelada en el calendario administrativo."
        />
        <MetricCard
          title="Salidas operativas"
          value={String(calendarModel.upcomingEvents.filter(event => event.status !== "canceled").length)}
          description="Salidas futuras que siguen disponibles para operación y control de aforo."
        />
        <MetricCard
          title="Reservas activas"
          value={String(activeBookingsCount)}
          description="Reservas pendientes de pago, confirmadas o con solicitud de cancelación abierta."
        />
        <MetricCard
          title="Solicitudes pendientes"
          value={String(pendingCancellations.length)}
          description="Cancelaciones que todavía requieren una decisión administrativa."
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Ir directo a la agenda</CardTitle>
            <CardDescription>El flujo móvil recomendado es elegir fecha, abrir un tour y revisar reservas.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <a href="/admin/salidas">Abrir gestión por fecha</a>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pendientes por resolver</CardTitle>
            <CardDescription>Consulta y decide las cancelaciones abiertas sin navegar por varias pantallas.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <a href="/admin/cancelaciones">Ver cancelaciones</a>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Reservas recientes</CardTitle>
            <CardDescription>Abre una vista compacta para buscar por referencia, email o nombre del cliente.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <a href="/admin/reservas">Abrir reservas</a>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Cobro personalizado</CardTitle>
          <CardDescription>
            Genera un enlace de Stripe para un tour privado, una tarifa especial o un recorrido de día completo y compártelo directamente con el cliente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="grid gap-4 lg:grid-cols-2"
            onSubmit={async event => {
              event.preventDefault();
              const amountCents = Math.round(Number(customPaymentAmount) * 100);
              if (!Number.isFinite(amountCents) || amountCents < 50) {
                toast.error("Indica un importe válido de al menos 0.50 USD.");
                return;
              }

              await customPaymentLinkMutation.mutateAsync({
                amountCents,
                description: customPaymentDescription.trim(),
                customerEmail: customPaymentEmail.trim(),
                customerName: customPaymentName.trim(),
              });
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="custom-payment-amount">Importe (USD)</Label>
              <Input
                id="custom-payment-amount"
                inputMode="decimal"
                placeholder="350"
                value={customPaymentAmount}
                onChange={event => setCustomPaymentAmount(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="custom-payment-description">Concepto</Label>
              <Input
                id="custom-payment-description"
                placeholder="Tour privado de día completo"
                value={customPaymentDescription}
                onChange={event => setCustomPaymentDescription(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="custom-payment-name">Nombre del cliente (opcional)</Label>
              <Input
                id="custom-payment-name"
                placeholder="Nombre del cliente"
                value={customPaymentName}
                onChange={event => setCustomPaymentName(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="custom-payment-email">Email del cliente (opcional)</Label>
              <Input
                id="custom-payment-email"
                type="email"
                placeholder="cliente@email.com"
                value={customPaymentEmail}
                onChange={event => setCustomPaymentEmail(event.target.value)}
              />
            </div>
            <div className="lg:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button type="submit" disabled={customPaymentLinkMutation.isPending}>
                {customPaymentLinkMutation.isPending ? "Creando enlace…" : "Generar enlace de pago"}
              </Button>
              {generatedCustomPaymentUrl ? (
                <Button type="button" variant="outline" onClick={() => window.open(generatedCustomPaymentUrl, "_blank", "noopener,noreferrer")}>
                  Abrir enlace
                </Button>
              ) : null}
            </div>
          </form>
          <p className="text-sm leading-6 text-muted-foreground">
            Stripe puede mostrar la opción <strong>Link</strong> dentro del checkout si el cliente ya usa esa función. Ese comportamiento pertenece a Stripe y no puede renombrarse desde el sitio, pero el enlace seguirá siendo tuyo y el cobro se procesará en el mismo checkout seguro.
          </p>
          {generatedCustomPaymentUrl ? (
            <div className="rounded-2xl border bg-muted/30 p-4 text-sm text-foreground">
              <p className="font-medium">Enlace listo para compartir</p>
              <p className="mt-2 break-all text-muted-foreground">{generatedCustomPaymentUrl}</p>
              {generatedCustomPaymentReference ? (
                <p className="mt-2 text-xs uppercase tracking-[0.18em] text-muted-foreground">Referencia Stripe: {generatedCustomPaymentReference}</p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(generatedCustomPaymentUrl);
                    toast.success("Enlace copiado al portapapeles.");
                  }}
                >
                  Copiar enlace
                </Button>
                <Button type="button" size="sm" onClick={() => window.open(generatedCustomPaymentUrl, "_blank", "noopener,noreferrer")}>
                  Abrir checkout
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Crear salida manual</CardTitle>
          <CardDescription>
            Esta acción queda en segundo plano para no saturar el móvil, pero sigue disponible cuando necesites añadir una salida puntual.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button type="button" variant="outline" className="w-full" onClick={() => setShowCreateSession(value => !value)}>
            <PlusCircle className="mr-2 h-4 w-4" />
            {showCreateSession ? "Ocultar formulario manual" : "Mostrar formulario manual"}
          </Button>

          {showCreateSession ? (
            <form className="grid gap-4" onSubmit={event => void handleCreateSession(event)}>
              <div className="grid gap-2">
                <Label htmlFor="manual-tour">Tour</Label>
                <select
                  id="manual-tour"
                  className="h-11 rounded-md border bg-background px-3 text-sm"
                  value={newSessionTourId}
                  onChange={event => setNewSessionTourId(event.target.value)}
                >
                  <option value="">Selecciona un tour</option>
                  {(toursQuery.data ?? []).map(tour => (
                    <option key={tour.id} value={tour.id}>{tour.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="manual-start">Inicio</Label>
                  <Input id="manual-start" type="datetime-local" value={newSessionStart} onChange={event => setNewSessionStart(event.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="manual-end">Fin</Label>
                  <Input id="manual-end" type="datetime-local" value={newSessionEnd} onChange={event => setNewSessionEnd(event.target.value)} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="manual-capacity">Capacidad</Label>
                  <Input id="manual-capacity" type="number" min="1" value={newSessionCapacity} onChange={event => setNewSessionCapacity(event.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="manual-price">Precio opcional (USD)</Label>
                  <Input id="manual-price" type="number" min="0" step="0.01" value={newSessionPriceOverride} onChange={event => setNewSessionPriceOverride(event.target.value)} />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="manual-point">Punto de encuentro opcional</Label>
                <Input id="manual-point" value={newSessionMeetingPoint} onChange={event => setNewSessionMeetingPoint(event.target.value)} />
              </div>
              <Button type="submit" disabled={createSessionMutation.isPending}>
                {createSessionMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creando salida…
                  </>
                ) : (
                  "Crear salida"
                )}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );

  const scheduleView = (
    <div className="space-y-6" data-testid="admin-date-explorer">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border bg-card px-4 py-4">
          <p className="text-sm font-semibold text-foreground">1. Elige fecha</p>
          <p className="mt-1 text-sm text-muted-foreground">Abre solo el día que quieres gestionar.</p>
        </div>
        <div className="rounded-2xl border bg-card px-4 py-4">
          <p className="text-sm font-semibold text-foreground">2. Abre un tour</p>
          <p className="mt-1 text-sm text-muted-foreground">Verás únicamente las salidas de esa fecha.</p>
        </div>
        <div className="rounded-2xl border bg-card px-4 py-4">
          <p className="text-sm font-semibold text-foreground">3. Revisa reservas</p>
          <p className="mt-1 text-sm text-muted-foreground">Consulta pasajeros y cancela si hace falta.</p>
        </div>
      </div>

      <StepCard
        id="admin-step-date"
        step="Paso 1"
        title="Selecciona una fecha"
        description="La agenda se simplifica a un solo día a la vez para que en móvil siempre sepas dónde estás."
      >
        <div className="space-y-4">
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
            classNames={{
              today: "rounded-md border border-amber-500/70 bg-amber-50 text-foreground data-[selected=true]:border-primary-foreground data-[selected=true]:bg-primary data-[selected=true]:text-primary-foreground dark:bg-amber-500/10",
            }}
            modifiersClassNames={{
              hasTours: "font-semibold text-primary before:absolute before:bottom-1 before:left-1/2 before:h-1.5 before:w-1.5 before:-translate-x-1/2 before:rounded-full before:bg-primary data-[selected-single=true]:before:bg-primary-foreground",
              hasCanceled: "ring-1 ring-destructive/40 after:absolute after:right-1 after:top-1 after:h-1.5 after:w-1.5 after:rounded-full after:bg-destructive data-[selected-single=true]:after:bg-primary-foreground",
              hasSoldOut: "ring-1 ring-amber-500/40 after:absolute after:left-1 after:top-1 after:h-1.5 after:w-1.5 after:rounded-full after:bg-amber-500 data-[selected-single=true]:after:bg-primary-foreground",
            }}
            className="mx-auto rounded-2xl border"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <CalendarLegendItem
              label="Azul sólido"
              description="Es la fecha seleccionada ahora mismo; todo el resto del panel se filtra a ese día."
              swatchClassName="border-primary bg-primary"
            />
            <CalendarLegendItem
              label="Punto azul"
              description="Ese día tiene al menos una salida programada, aunque no sea la fecha activa."
              swatchClassName="border-primary/30 bg-primary"
            />
            <CalendarLegendItem
              label="Marca ámbar"
              description="Hay alguna salida completa en esa fecha; si además está seleccionada, el indicador pasa a blanco sobre azul."
              swatchClassName="border-amber-500/40 bg-amber-500"
            />
            <CalendarLegendItem
              label="Marca roja"
              description="Existe una salida cancelada o bloqueada en esa fecha dentro de la agenda administrativa."
              swatchClassName="border-destructive/40 bg-destructive"
            />
            <CalendarLegendItem
              label="Contorno miel"
              description="Identifica el día de hoy para orientarte rápido, incluso cuando no haya tours."
              swatchClassName="border-amber-500 bg-amber-50"
            />
          </div>
          <div className="rounded-2xl bg-muted/40 p-4">
              <p className="text-sm font-medium text-foreground">
                {selectedDay
                  ? selectedDay.label
                  : calendarModel.selectedDateKey
                    ? formatDateKeyLabel(calendarModel.selectedDateKey)
                    : "Selecciona una fecha del calendario para empezar."}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {selectedDay
                  ? `${selectedDay.sessionCount} salida(s), ${selectedDay.totalReservations} reserva(s) activas y ${selectedDay.totalAttendees} asistente(s) previstos.`
                  : calendarModel.selectedDateKey
                    ? "0 salida(s), 0 reserva(s) activas y 0 asistente(s) previstos."
                    : "Una vez elijas un día, el resto de la pantalla se reducirá solo a esa operación diaria."}
              </p>
              {selectedDay ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedDay.tourNames.map(name => (
                    <Badge key={name} variant="secondary">{name}</Badge>
                  ))}
                </div>
              ) : calendarModel.selectedDateKey ? (
                <div className="mt-3">
                  <Badge variant="outline">Sin tours programados</Badge>
                </div>
              ) : null}
            </div>

        </div>
      </StepCard>

      <StepCard
        id="admin-step-tours"
        step="Paso 2"
        title="Tours de la fecha elegida"
        description={
          calendarModel.selectedDateKey
            ? `Solo ves las salidas del ${formatDateKeyLabel(calendarModel.selectedDateKey)}.`
            : "Después de elegir fecha, aquí aparecerán únicamente los tours de ese día."
        }
      >
        {calendarModel.selectedDayEvents.length === 0 ? (
          <EmptyState
            title="No hay tours en la fecha seleccionada"
            description="Prueba con otro día del calendario o crea una salida manual desde Resumen si necesitas abrir una sesión puntual."
          />
        ) : (
          <div className="space-y-3">
            {calendarModel.selectedDayEvents.map(event => {
              const isActive = event.id === selectedEvent?.id;
              return (
                <div key={event.id} className={`rounded-2xl border p-4 ${isActive ? "border-primary bg-primary/5" : "bg-card"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold text-foreground">{event.tourName}</p>
                        <Badge variant={statusBadgeVariant(event.status)}>{formatSessionStatus(event.status)}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{event.dateTimeLabel}</p>
                      <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4" />
                        {event.meetingPointLabel}
                      </p>
                    </div>
                    <div className="rounded-xl bg-muted/40 px-3 py-2 text-right text-sm">
                      <p className="font-medium text-foreground">{event.reservationCount} reserva(s)</p>
                      <p className="mt-1 text-muted-foreground">Ocupación {event.occupancyLabel}</p>
                    </div>
                  </div>

                  {event.status === "canceled" ? (
                    <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      Motivo: {event.cancelReason}
                    </p>
                  ) : null}

                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Button type="button" className="sm:flex-1" onClick={() => setSelectedSessionId(event.id)}>
                      {isActive ? "Tour abierto" : "Ver reservas"}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      className="sm:flex-1"
                      disabled={event.status === "canceled" || cancelSessionMutation.isPending}
                      onClick={() => void handleCancelSession(event.id)}
                    >
                      Cancelar tour
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </StepCard>

      <StepCard
        id="admin-step-bookings"
        step="Paso 3"
        title={selectedEvent ? `Reservas de ${selectedEvent.tourName}` : "Reservas del tour abierto"}
        description={
          selectedEvent
            ? `Consulta pasajeros, referencias y pagos de la salida de las ${selectedEvent.startLabel}.`
            : "Al abrir un tour, aquí verás sus reservas y el contexto operativo de esa salida."
        }
      >
        <div data-testid="admin-selected-tour-bookings">
          {!selectedEvent ? (
            <EmptyState
              title="Todavía no has abierto un tour"
              description="Primero toca una fecha y luego pulsa “Ver reservas” en uno de los tours de ese día."
            />
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border bg-muted/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-foreground">{selectedEvent.tourName}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{selectedEvent.dateTimeLabel}</p>
                  </div>
                  <Badge variant={statusBadgeVariant(selectedEvent.status)}>{formatSessionStatus(selectedEvent.status)}</Badge>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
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
                <EmptyState
                  title="Sin reservas activas"
                  description="Esta salida no tiene pasajeros activos registrados en este momento."
                />
              ) : (
                <ScrollArea className="max-h-[520px] pr-1 sm:pr-3">
                  <div className="space-y-3">
                    {selectedEvent.reservationContacts.map(contact => (
                      <div key={contact.bookingId} className="rounded-2xl border p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-foreground">{contact.customerName}</p>
                            <p className="text-sm text-muted-foreground">{contact.customerEmail}</p>
                            <p className="text-sm text-muted-foreground">{contact.customerPhone}</p>
                          </div>
                          <Badge variant="outline">{formatBookingStatus(contact.status)}</Badge>
                        </div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-xl bg-muted/40 p-3 text-sm">
                            <p className="font-medium text-foreground">Reserva {contact.publicReference}</p>
                            <p className="mt-1 text-muted-foreground">{contact.attendeeSummary}</p>
                            <p className="mt-1 text-muted-foreground">Total de asistentes: {contact.attendeeCount}</p>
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
            </div>
          )}
        </div>
      </StepCard>

      <Card id="admin-block-dates">
        <CardHeader>
          <CardTitle className="text-lg">Bloquear una o varias fechas</CardTitle>
          <CardDescription>
            Esta acción queda plegada para reducir ruido en móvil. Ábrela solo cuando necesites cancelar y bloquear fechas completas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button type="button" variant="outline" className="w-full" onClick={() => setShowBlockDates(value => !value)}>
            <Ban className="mr-2 h-4 w-4" />
            {showBlockDates ? "Ocultar bloqueo de fechas" : "Mostrar bloqueo de fechas"}
          </Button>

          {showBlockDates ? (
            <div className="space-y-4">
              <Calendar
                mode="multiple"
                selected={batchSelectedDates}
                onSelect={dates => setBatchSelectedDates(dates ?? [])}
                className="mx-auto rounded-2xl border"
              />
              <div className="rounded-2xl border bg-muted/40 p-4">
                <p className="text-sm font-medium text-foreground">
                  {batchSelectedDateKeys.length === 0
                    ? "Aún no has seleccionado fechas para bloquear."
                    : `${batchSelectedDateKeys.length} fecha(s) lista(s) para bloqueo.`}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {batchCancelableEvents.length > 0
                    ? `La acción cancelará ${batchCancelableEvents.length} salida(s) todavía activas y dejará esos días fuera de reserva.`
                    : "Si una fecha ya estaba cancelada o no tiene salidas activas, se mantendrá sin cambios y seguirá bloqueada para futuras regeneraciones."}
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
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );

  const reservationView = (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Reservas</CardTitle>
          <CardDescription>
            Busca por referencia, email, nombre o tour. La vista se simplifica para responder rápido desde el móvil.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={bookingSearch}
              onChange={event => setBookingSearch(event.target.value)}
              placeholder="Buscar reserva, email o cliente"
              className="pl-9"
            />
          </div>

          {filteredBookings.length === 0 ? (
            <EmptyState
              title="No se encontraron reservas"
              description="Prueba con otra búsqueda o vuelve a la agenda para revisar reservas dentro de una salida concreta."
            />
          ) : (
            <div className="space-y-3">
              {filteredBookings.map(record => {
                const attendeeSummary = formatBookingPartyLabel({
                  adults: record.booking.adults ?? record.booking.attendeeCount ?? 0,
                  kids: record.booking.kids ?? 0,
                  babies: record.booking.babies ?? 0,
                });

                return (
                <div key={record.booking.id} className="rounded-2xl border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{record.tour?.name ?? `Tour #${record.booking.tourId}`}</p>
                      <p className="text-sm text-muted-foreground">Reserva {record.booking.publicReference}</p>
                    </div>
                    <Badge variant="outline">{formatBookingStatus(record.booking.status)}</Badge>
                  </div>
                  <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                    <p>{record.session ? formatDateTime(record.session.startsAtUtcMs) : "Salida pendiente"}</p>
                    <p>{record.booking.customerName || "Sin nombre"} · {record.booking.customerEmail || "Sin email"}</p>
                    <p>{record.booking.customerPhone || "Sin teléfono"}</p>
                    <p>{attendeeSummary} · {formatCurrency(record.booking.totalPriceCents, record.booking.currency)}</p>
                    <p>Total de asistentes: {record.booking.attendeeCount}</p>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  const cancellationsView = (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Salidas ya canceladas</CardTitle>
          <CardDescription>
            Aquí verás las salidas que ya fueron canceladas desde la agenda administrativa, aunque no exista una solicitud pendiente del cliente.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {canceledSessions.length === 0 ? (
            <EmptyState
              title="No hay salidas canceladas"
              description="Cuando una salida quede cancelada desde la agenda administrativa aparecerá aquí con su motivo y fecha."
            />
          ) : (
            <div className="space-y-4">
              {canceledSessions.map(event => (
                <div key={event.id} className="rounded-2xl border p-4" data-testid="admin-canceled-session-item">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{event.tourName}</p>
                      <p className="text-sm text-muted-foreground">{event.dateTimeLabel} · {event.meetingPointLabel}</p>
                    </div>
                    <Badge variant="destructive">Cancelada</Badge>
                  </div>
                  <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                    <p>{formatDateKeyLabel(event.dateKey)} · {event.occupancyLabel} plazas ocupadas</p>
                    <p>{event.reservationCount} reserva(s) asociada(s)</p>
                  </div>
                  <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    Motivo: {event.cancelReason}
                  </p>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Button type="button" variant="outline" className="sm:flex-1" onClick={() => window.location.assign("/admin/salidas")}>
                      Abrir en agenda
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cancelaciones ya resueltas</CardTitle>
          <CardDescription>
            Incluye reservas canceladas con o sin reembolso para que puedas contrastarlas con la pestaña de Reservas y ver su estado final.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {resolvedCancellations.length === 0 ? (
            <EmptyState
              title="No hay cancelaciones resueltas"
              description="Las cancelaciones aprobadas o reembolsadas aparecerán aquí con su referencia, estado y fecha de resolución."
            />
          ) : (
            <div className="space-y-4">
              {resolvedCancellations.map(record => {
                const bookingRecord = bookingById.get(record.bookingId);
                return (
                  <div key={record.id} className="rounded-2xl border p-4" data-testid="admin-resolved-cancellation-item">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">
                          {bookingRecord?.tour?.name ?? `Reserva #${bookingRecord?.booking.publicReference ?? record.bookingId}`}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Reserva {bookingRecord?.booking.publicReference ?? record.bookingId} · {bookingRecord?.booking.customerName || bookingRecord?.booking.customerEmail || "Cliente"}
                        </p>
                      </div>
                      <Badge variant={resolvedCancellationBadgeVariant(record.refundStatus, record.eligibleForRefund)}>
                        {formatResolvedCancellationStatus(record.refundStatus, record.eligibleForRefund)}
                      </Badge>
                    </div>
                    <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                      <p>{record.requestReason ?? "Sin motivo indicado"}</p>
                      <p>
                        Estado reserva: {formatBookingStatus(bookingRecord?.booking.status ?? "cancelada")} · {bookingRecord ? formatCurrency(bookingRecord.booking.totalPriceCents, bookingRecord.booking.currency) : "Importe no disponible"}
                      </p>
                      <p>
                        Resuelta el {record.resolvedAt?.toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" })}
                        {record.refundAmountCents ? ` · Reembolso ${formatCurrency(record.refundAmountCents, bookingRecord?.booking.currency ?? "USD")}` : ""}
                      </p>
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
          <CardTitle>Solicitudes de cancelación</CardTitle>
          <CardDescription>
            Gestiona las solicitudes abiertas desde una sola columna, con botones grandes y una lectura clara en móvil.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pendingCancellations.length === 0 ? (
            <EmptyState
              title="No hay solicitudes pendientes"
              description="Cuando entre una nueva petición de cancelación aparecerá aquí para revisión."
            />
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
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        className="sm:flex-1"
                        onClick={() =>
                          void resolveCancellationMutation.mutateAsync({
                            cancellationId: request.id,
                            approve: true,
                            adminNotes: "Aprobada desde el panel administrativo simplificado.",
                          })
                        }
                        disabled={resolveCancellationMutation.isPending}
                      >
                        Aprobar cancelación
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="sm:flex-1"
                        onClick={() =>
                          void resolveCancellationMutation.mutateAsync({
                            cancellationId: request.id,
                            approve: false,
                            adminNotes: "Rechazada desde el panel administrativo simplificado.",
                          })
                        }
                        disabled={resolveCancellationMutation.isPending}
                      >
                        Rechazar y reactivar
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  const viewBySection: Record<AdminSection, React.ReactNode> = {
    resumen: summaryView,
    salidas: scheduleView,
    reservas: reservationView,
    cancelaciones: cancellationsView,
  };

  const titleBySection: Record<AdminSection, string> = {
    resumen: "Resumen operativo",
    salidas: "Agenda por fecha",
    reservas: "Reservas",
    cancelaciones: "Cancelaciones",
  };

  const descriptionBySection: Record<AdminSection, string> = {
    resumen: "Accesos rápidos y métricas para entrar enseguida en la tarea que necesitas resolver.",
    salidas: "Flujo simplificado en tres pasos: fecha, tour y reservas.",
    reservas: "Búsqueda rápida de reservas sin depender de otra vista intermedia.",
    cancelaciones: "Consulta las salidas canceladas, las cancelaciones ya resueltas y las solicitudes todavía pendientes desde un solo lugar.",
  };

  return (
    <DashboardLayout menuItems={menuItems} headerLinks={headerLinks} title="Administración">
      <div className={`space-y-6 ${currentSection === "salidas" && calendarModel.selectedDateKey ? "pb-36 sm:pb-0" : ""}`}>
        <div className="space-y-3">
          <Badge variant="outline" className="rounded-full px-3 py-1 text-xs font-medium">
            Panel simplificado para móvil
          </Badge>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{titleBySection[currentSection]}</h1>
            <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">{descriptionBySection[currentSection]}</p>
          </div>
          <SectionTabs currentSection={currentSection} />
        </div>

        {viewBySection[currentSection]}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recordatorio de uso rápido</CardTitle>
            <CardDescription>
              Para la mayoría de tareas diarias, basta con abrir “Salidas”, elegir una fecha y luego tocar el tour que quieres revisar.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border bg-muted/40 p-4 text-sm">
              <CalendarRange className="mb-2 h-5 w-5 text-primary" />
              <p className="font-medium text-foreground">Gestionar una salida concreta</p>
              <p className="mt-1 text-muted-foreground">Usa la vista “Salidas” y sigue los tres pasos en orden.</p>
            </div>
            <div className="rounded-2xl border bg-muted/40 p-4 text-sm">
              <Users className="mb-2 h-5 w-5 text-primary" />
              <p className="font-medium text-foreground">Responder una duda de cliente</p>
              <p className="mt-1 text-muted-foreground">Abre “Reservas” y busca por referencia, nombre o email.</p>
            </div>
            <div className="rounded-2xl border bg-muted/40 p-4 text-sm">
              <AlertTriangle className="mb-2 h-5 w-5 text-primary" />
              <p className="font-medium text-foreground">Cancelar una fecha completa</p>
              <p className="mt-1 text-muted-foreground">Desde “Salidas”, abre el bloque de fechas y confirma la selección.</p>
            </div>
          </CardContent>
        </Card>
      </div>
      {mobileActionBar}
    </DashboardLayout>
  );
}
