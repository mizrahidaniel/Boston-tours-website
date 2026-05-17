// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = React.createElement;

const mockCancelDatesMutateAsync = vi.fn();
const mockCancelSessionMutateAsync = vi.fn();
const mockResolveCancellationMutateAsync = vi.fn();
const mockCreateSessionMutateAsync = vi.fn();
const mockCreateCustomPaymentLinkMutateAsync = vi.fn();
const mockDashboardRefetch = vi.fn();
const mockToursRefetch = vi.fn();
const mockScrollIntoView = vi.fn();
const renderedCalendarProps: Array<Record<string, unknown>> = [];

const adminDashboardData = {
  sessions: [
    {
      id: 101,
      tourId: 1,
      startsAtUtcMs: Date.parse("2026-04-20T14:00:00.000Z"),
      endsAtUtcMs: Date.parse("2026-04-20T15:30:00.000Z"),
      maxAttendees: 18,
      bookedAttendees: 5,
      status: "scheduled",
      meetingPointOverride: "MIT Museum",
      cancelReason: null,
      priceOverrideCents: null,
    },
    {
      id: 102,
      tourId: 2,
      startsAtUtcMs: Date.parse("2026-04-21T16:00:00.000Z"),
      endsAtUtcMs: Date.parse("2026-04-21T17:30:00.000Z"),
      maxAttendees: 18,
      bookedAttendees: 7,
      status: "canceled",
      meetingPointOverride: null,
      cancelReason: "Guía no disponible",
      priceOverrideCents: null,
    },
  ],
  bookings: [
    {
      booking: {
        id: 5001,
        publicReference: "BOS-5001",
        sessionId: 101,
        attendeeCount: 2,
        totalPriceCents: 15000,
        currency: "USD",
        status: "confirmed",
        customerName: "Ana Pérez",
        customerEmail: "ana@example.com",
        attendeeNotes: "Llega 10 minutos antes",
        createdAt: new Date("2026-04-01T14:00:00.000Z"),
        paidAt: new Date("2026-04-01T14:10:00.000Z"),
      },
      tour: { id: 1, name: "Visita guiada por el MIT" },
      session: { id: 101, startsAtUtcMs: Date.parse("2026-04-20T14:00:00.000Z") },
    },
    {
      booking: {
        id: 5002,
        publicReference: "BOS-N9X5LY4-JA",
        sessionId: 101,
        attendeeCount: 3,
        totalPriceCents: 22500,
        currency: "USD",
        status: "canceled_refunded",
        customerName: "Lucía Gómez",
        customerEmail: "lucia@example.com",
        attendeeNotes: null,
        createdAt: new Date("2026-04-02T15:00:00.000Z"),
        paidAt: new Date("2026-04-02T15:10:00.000Z"),
      },
      tour: { id: 1, name: "Visita guiada por el MIT" },
      session: { id: 101, startsAtUtcMs: Date.parse("2026-04-20T14:00:00.000Z") },
    },
  ],
  cancellations: [
    {
      id: 41,
      bookingId: 5001,
      requestedByUserId: 7,
      requestReason: "Cambio de plan",
      eligibleForRefund: 1,
      refundStatus: "pending",
      refundAmountCents: 15000,
      stripeRefundId: null,
      adminNotes: null,
      requestedAt: new Date("2026-04-10T14:00:00.000Z"),
      resolvedAt: null,
      createdAt: new Date("2026-04-10T14:00:00.000Z"),
      updatedAt: new Date("2026-04-10T14:00:00.000Z"),
    },
    {
      id: 42,
      bookingId: 5002,
      requestedByUserId: 8,
      requestReason: "Cancelación ya procesada con reembolso",
      eligibleForRefund: 1,
      refundStatus: "succeeded",
      refundAmountCents: 22500,
      stripeRefundId: "re_123",
      adminNotes: "Reembolso completado",
      requestedAt: new Date("2026-04-11T09:00:00.000Z"),
      resolvedAt: new Date("2026-04-11T09:30:00.000Z"),
      createdAt: new Date("2026-04-11T09:00:00.000Z"),
      updatedAt: new Date("2026-04-11T09:30:00.000Z"),
    },
  ],
};

const toursData = [
  { id: 1, name: "Visita guiada por el MIT", meetingPoint: "Kendall Square" },
  { id: 2, name: "Visita guiada por Boston", meetingPoint: "Boston Common" },
];

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: {
      id: 1,
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
    },
  }),
}));

vi.mock("@/components/DashboardLayout", () => ({
  __esModule: true,
  default: ({
    children,
    menuItems,
    headerLinks,
  }: {
    children: React.ReactNode;
    menuItems: Array<{ label: string; path: string }>;
    headerLinks?: Array<{ label: string; href: string }>;
  }) =>
    h(
      "div",
      null,
      h(
        "header",
        null,
        ...(headerLinks ?? []).map(link => h("a", { key: link.href, href: link.href }, link.label)),
      ),
      h(
        "nav",
        null,
        ...menuItems.map(item => h("a", { key: `${item.path}-${item.label}`, href: item.path }, item.label)),
      ),
      h("main", null, children),
    ),
}));

vi.mock("@/components/ui/badge", () => ({
  Badge: ({ children }: { children: React.ReactNode }) => h("span", null, children),
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ asChild, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }) => {
    if (asChild && React.isValidElement(children)) {
      return React.cloneElement(children, props);
    }
    return h("button", props, children);
  },
}));

vi.mock("@/components/ui/calendar", () => ({
  Calendar: (props: { mode?: "single" | "multiple"; onSelect?: (value: unknown) => void }) => {
    renderedCalendarProps.push(props as Record<string, unknown>);
    return h(
      "div",
      null,
      h(
        "button",
        {
          type: "button",
          onClick: () => {
            if (props.mode === "multiple") {
              props.onSelect?.([new Date("2026-04-20T12:00:00.000Z"), new Date("2026-04-21T12:00:00.000Z")]);
              return;
            }
            props.onSelect?.(new Date("2026-04-20T12:00:00.000Z"));
          },
        },
        props.mode === "multiple" ? "Seleccionar fechas" : "Seleccionar fecha",
      ),
    );
  },
}));

vi.mock("@/components/ui/card", () => ({
  Card: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => h("section", props, children),
  CardHeader: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => h("div", props, children),
  CardTitle: ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => h("h2", props, children),
  CardDescription: ({ children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) => h("p", props, children),
  CardContent: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => h("div", props, children),
}));

vi.mock("@/components/ui/input", () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => h("input", props),
}));

vi.mock("@/components/ui/label", () => ({
  Label: ({ children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => h("label", props, children),
}));

vi.mock("@/components/ui/scroll-area", () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) => h("div", null, children),
}));

vi.mock("@/components/ui/separator", () => ({
  Separator: () => h("hr"),
}));

vi.mock("@/components/ui/textarea", () => ({
  Textarea: (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => h("textarea", props),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      dashboard: {
        useQuery: () => ({
          data: adminDashboardData,
          isLoading: false,
          error: null,
          refetch: mockDashboardRefetch,
        }),
      },
      createSession: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mockCreateSessionMutateAsync,
        }),
      },
      createCustomPaymentLink: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mockCreateCustomPaymentLinkMutateAsync,
        }),
      },
      cancelSession: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mockCancelSessionMutateAsync,
        }),
      },
      cancelDates: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mockCancelDatesMutateAsync,
        }),
      },
      resolveCancellation: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mockResolveCancellationMutateAsync,
        }),
      },
    },
    tours: {
      list: {
        useQuery: () => ({
          data: toursData,
          isLoading: false,
          error: null,
          refetch: mockToursRefetch,
        }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    message: vi.fn(),
  },
}));

import AdminPage from "../client/src/pages/AdminPage";

describe("AdminPage redesigned workflow", () => {
  beforeEach(() => {
    cleanup();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-15T12:00:00.000Z"));
    vi.clearAllMocks();
    renderedCalendarProps.length = 0;
    adminDashboardData.sessions.splice(
      0,
      adminDashboardData.sessions.length,
      {
        id: 101,
        tourId: 1,
        startsAtUtcMs: Date.parse("2026-04-20T14:00:00.000Z"),
        endsAtUtcMs: Date.parse("2026-04-20T15:30:00.000Z"),
        maxAttendees: 18,
        bookedAttendees: 5,
        status: "scheduled",
        meetingPointOverride: "MIT Museum",
        cancelReason: null,
        priceOverrideCents: null,
      },
      {
        id: 102,
        tourId: 2,
        startsAtUtcMs: Date.parse("2026-04-21T16:00:00.000Z"),
        endsAtUtcMs: Date.parse("2026-04-21T17:30:00.000Z"),
        maxAttendees: 18,
        bookedAttendees: 7,
        status: "canceled",
        meetingPointOverride: null,
        cancelReason: "Guía no disponible",
        priceOverrideCents: null,
      },
    );
    globalThis.React = React;
    Element.prototype.scrollIntoView = mockScrollIntoView;
    mockCancelDatesMutateAsync.mockResolvedValue({
      affectedDateCount: 2,
      canceledSessionCount: 2,
      dateKeys: ["2026-04-20", "2026-04-21"],
    });
    mockCancelSessionMutateAsync.mockResolvedValue({ id: 101, status: "canceled" });
    mockResolveCancellationMutateAsync.mockResolvedValue({ approved: true });
    mockCreateSessionMutateAsync.mockResolvedValue({ id: 900, startsAtUtcMs: Date.parse("2026-04-22T14:00:00.000Z") });
    mockCreateCustomPaymentLinkMutateAsync.mockResolvedValue({
      url: "https://checkout.stripe.com/c/pay/cs_test_custom",
      paymentReference: "cs_test_custom",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("passes distinct sidebar destinations and persistent return links to the layout", () => {
    render(h(AdminPage, { section: "resumen" }));

    expect(screen.getByRole("link", { name: "Ver sitio" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "Mi cuenta" }).getAttribute("href")).toBe("/cuenta");
    expect(screen.getAllByRole("link", { name: "Resumen" }).some(link => link.getAttribute("href") === "/admin/resumen")).toBe(true);
    expect(screen.getAllByRole("link", { name: "Salidas" }).some(link => link.getAttribute("href") === "/admin/salidas")).toBe(true);
    expect(screen.getAllByRole("link", { name: "Reservas" }).some(link => link.getAttribute("href") === "/admin/reservas")).toBe(true);
    expect(screen.getAllByRole("link", { name: "Cancelaciones" }).some(link => link.getAttribute("href") === "/admin/cancelaciones")).toBe(true);
  });

  it("creates a custom Stripe payment link from the summary view", async () => {
    render(h(AdminPage, { section: "resumen" }));

    fireEvent.change(screen.getByLabelText(/Importe \(USD\)/i), { target: { value: "480" } });
    fireEvent.change(screen.getByLabelText(/Concepto/i), { target: { value: "Tour privado de día completo" } });
    fireEvent.change(screen.getByLabelText(/Nombre del cliente/i), { target: { value: "Cliente VIP" } });
    fireEvent.change(screen.getByLabelText(/Email del cliente/i), { target: { value: "vip@example.com" } });
    fireEvent.submit(screen.getByRole("button", { name: /Generar enlace de pago/i }).closest("form") as HTMLFormElement);

    expect(mockCreateCustomPaymentLinkMutateAsync).toHaveBeenCalledWith({
      amountCents: 48000,
      description: "Tour privado de día completo",
      customerEmail: "vip@example.com",
      customerName: "Cliente VIP",
    });
  });

  it("lets admins select a date, drill into that day's tours and bookings, and cancel multiple dates", async () => {
    render(h(AdminPage, { section: "salidas" }));

    expect(screen.getByText(/flujo simplificado en tres pasos/i)).not.toBeNull();
    expect(screen.getByText("Azul sólido")).not.toBeNull();
    expect(screen.getByText("Punto azul")).not.toBeNull();
    expect(screen.getByText("Marca roja")).not.toBeNull();

    const primaryCalendarProps = renderedCalendarProps.find(props => props.mode === "single");
    expect(primaryCalendarProps).toBeDefined();
    expect(primaryCalendarProps?.classNames).toMatchObject({
      today: expect.stringContaining("border-amber-500/70"),
    });
    expect(primaryCalendarProps?.modifiersClassNames).toMatchObject({
      hasTours: expect.stringContaining("before:bg-primary"),
      hasCanceled: expect.stringContaining("after:bg-destructive"),
      hasSoldOut: expect.stringContaining("after:bg-amber-500"),
    });
    expect(primaryCalendarProps?.modifiers).toMatchObject({
      hasTours: expect.any(Array),
      hasCanceled: expect.any(Array),
      hasSoldOut: expect.any(Array),
    });

    fireEvent.click(screen.getAllByRole("button", { name: "Seleccionar fecha" })[0]);

    expect(screen.getAllByText("Visita guiada por el MIT").length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole("button", { name: /Tour abierto|Ver reservas/i })[0]);

    expect(screen.getByText("ana@example.com")).not.toBeNull();
    expect(screen.getByText(/Reserva BOS-5001/i)).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Mostrar bloqueo de fechas/i }));
    fireEvent.click(screen.getByRole("button", { name: "Seleccionar fechas" }));
    fireEvent.click(screen.getByRole("button", { name: /Cancelar y bloquear fechas seleccionadas/i }));

    expect(mockCancelDatesMutateAsync).toHaveBeenCalledWith({
      dateKeys: ["2026-04-20", "2026-04-21"],
      reason: "Bloqueada desde la gestión administrativa simplificada.",
    });
  });

  it("shows a sticky mobile action bar with a quick block action for an empty selected date", () => {
    const originalSessions = [...adminDashboardData.sessions];
    adminDashboardData.sessions.splice(0, adminDashboardData.sessions.length);

    try {
      render(h(AdminPage, { section: "salidas" }));

      fireEvent.click(screen.getAllByRole("button", { name: "Seleccionar fecha" })[0]);

      const actionBar = screen.getAllByTestId("admin-mobile-action-bar")[0];
      expect(actionBar).not.toBeNull();
      expect(within(actionBar).getByText("Fecha seleccionada")).not.toBeNull();
      fireEvent.click(within(actionBar).getByRole("button", { name: "Bloquear esta fecha" }));

      expect(mockScrollIntoView).toHaveBeenCalled();
      expect(screen.getByText(/1 fecha\(s\) lista\(s\) para bloqueo\./i)).not.toBeNull();
    } finally {
      adminDashboardData.sessions.push(...originalSessions);
    }
  });

  it("shows a sticky mobile action bar with quick actions for the selected tour", () => {
    render(h(AdminPage, { section: "salidas" }));

    fireEvent.click(screen.getAllByRole("button", { name: "Seleccionar fecha" })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /Tour abierto|Ver reservas/i })[0]);

    const actionBar = screen.getAllByTestId("admin-mobile-action-bar")[0];
    expect(within(actionBar).getByText("Tour abierto")).not.toBeNull();
    fireEvent.click(within(actionBar).getByRole("button", { name: "Cancelar tour abierto" }));

    expect(mockCancelSessionMutateAsync).toHaveBeenCalledWith({
      sessionId: 101,
      reason: "Cancelada desde la vista administrativa simplificada.",
    });
  });

  it("shows canceled sessions, resolved refunded bookings, and pending cancellation requests in the cancelaciones tab", () => {
    render(h(AdminPage, { section: "cancelaciones" }));

    expect(screen.getByText("Salidas ya canceladas")).not.toBeNull();
    expect(screen.getByText("Visita guiada por Boston")).not.toBeNull();
    expect(screen.getByText(/Guía no disponible/i)).not.toBeNull();
    expect(screen.getAllByTestId("admin-canceled-session-item").length).toBeGreaterThan(0);
    expect(screen.getByText("Cancelaciones ya resueltas")).not.toBeNull();
    expect(screen.getByText(/BOS-N9X5LY4-JA/i)).not.toBeNull();
    expect(screen.getByText(/Reembolso completado/i)).not.toBeNull();
    expect(screen.getAllByTestId("admin-resolved-cancellation-item").length).toBeGreaterThan(0);
    expect(screen.getByText("Solicitudes de cancelación")).not.toBeNull();
    expect(screen.getByText(/Cambio de plan/i)).not.toBeNull();
    expect(screen.getByRole("button", { name: /Aprobar/i })).not.toBeNull();
  });
});
