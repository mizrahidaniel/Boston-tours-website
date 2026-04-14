/** @vitest-environment jsdom */

import React, { act } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockMutateAsync = vi.fn();
const mockTour = {
  id: 1,
  slug: "visita-guiada-mit",
  name: "Visita guiada por el MIT",
  heroImageUrl: "https://example.com/hero.jpg",
  ratingText: "8,4 / 10",
  reviewCount: 68,
  fullDescription: "Recorre el MIT en español.",
  durationMinutes: 90,
  meetingPoint: "Estación de Kendall/MIT",
  endingPoint: "MIT Media Lab",
  basePriceCents: 3000,
  currency: "USD",
  freeCancellationHours: 24,
  highlights: ["Great Dome"],
  itinerary: ["Great Dome"],
  gallery: ["https://example.com/gallery.jpg"],
  sessions: [
    {
      id: 42,
      startsAtUtcMs: Date.UTC(2026, 3, 16, 15, 0, 0),
      availableSpots: 8,
      status: "scheduled",
      priceOverrideCents: null,
    },
  ],
};

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: {
      name: "Ana Pérez",
      email: "ana@example.com",
      role: "user",
    },
    isAuthenticated: true,
  }),
}));

vi.mock("@/components/PublicSiteHeader", () => ({
  default: () => React.createElement("div", { "data-testid": "public-header" }),
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) =>
    React.createElement("button", props, children),
}));

vi.mock("@/components/ui/calendar", () => ({
  Calendar: () => React.createElement("div", { "data-testid": "calendar" }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    tours: {
      bySlug: {
        useQuery: () => ({
          data: mockTour,
          isLoading: false,
        }),
      },
    },
    bookings: {
      createCheckout: {
        useMutation: () => ({
          isPending: false,
          mutateAsync: mockMutateAsync,
        }),
      },
    },
  },
}));

vi.mock("@/const", () => ({
  getLoginUrl: (returnPath?: string) => returnPath ?? "/auth",
}));

import TourPage from "../client/src/pages/TourPage";

describe("TourPage reservation resume scroll", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockMutateAsync.mockReset();
    globalThis.React = React;
    window.history.replaceState({}, "", "/tour/visita-guiada-mit?intent=reserve&session=42&attendees=2");
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("restores reservation context and scrolls to the booking section after login return", async () => {
    render(React.createElement(TourPage, { slug: "visita-guiada-mit" }));

    await act(async () => {
      vi.advanceTimersByTime(150);
    });

    const reservationHeading = screen.getByRole("heading", { level: 2, name: /Selecciona una salida/i });
    const attendeeInput = screen.getByLabelText("Número de asistentes") as HTMLInputElement;

    expect(reservationHeading).not.toBeNull();
    expect(attendeeInput.value).toBe("2");
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("#reserva");
  });

  it("lets the traveler increase the booking party above one person and clamps it to the session capacity", async () => {
    render(React.createElement(TourPage, { slug: "visita-guiada-mit" }));

    await act(async () => {
      vi.advanceTimersByTime(150);
    });

    const attendeeInput = screen.getByLabelText("Número de asistentes") as HTMLInputElement;
    const increaseButton = screen.getAllByRole("button", { name: /Aumentar asistentes/i })[0] as HTMLButtonElement;

    expect(attendeeInput.value).toBe("2");

    fireEvent.click(increaseButton);
    fireEvent.click(increaseButton);
    expect(attendeeInput.value).toBe("4");

    fireEvent.change(attendeeInput, { target: { value: "9" } });
    expect(attendeeInput.value).toBe("8");
    expect(screen.getAllByText(/Puedes reservar entre 1 y 8 plaza\(s\) para esta salida\./i)[0]).not.toBeNull();
  });
});
