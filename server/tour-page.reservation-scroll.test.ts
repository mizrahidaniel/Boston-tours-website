/** @vitest-environment jsdom */

import React, { act } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockMutateAsync = vi.fn();
let mockTourQueryResult: { data: typeof mockTour | undefined; isLoading: boolean };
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
        useQuery: () => mockTourQueryResult,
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

function getAdultsInput() {
  const inputs = screen.getAllByLabelText("Adultos") as HTMLInputElement[];
  return inputs[inputs.length - 1] as HTMLInputElement;
}

describe("TourPage reservation resume scroll", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockMutateAsync.mockReset();
    mockTourQueryResult = {
      data: mockTour,
      isLoading: false,
    };
    globalThis.React = React;
    window.history.replaceState({}, "", "/tour/visita-guiada-mit?intent=reserve&session=42&adults=2");
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("restores reservation context and scrolls to the booking section after login return", async () => {
    render(React.createElement(TourPage, { slug: "visita-guiada-mit" }));

    await act(async () => {
      vi.advanceTimersByTime(150);
    });

    const reservationHeading = screen.getByRole("heading", { level: 2, name: /Selecciona una salida/i });
    const adultsInput = getAdultsInput();

    expect(reservationHeading).not.toBeNull();
    expect(adultsInput.value).toBe("2");
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("#reserva");
  });

  it("scrolls to the booking section when Reservar opens the tour before data has finished loading", async () => {
    mockTourQueryResult = {
      data: undefined,
      isLoading: true,
    };
    window.history.replaceState({}, "", "/tour/visita-guiada-mit?intent=reserve");

    const { rerender } = render(React.createElement(TourPage, { slug: "visita-guiada-mit" }));

    await act(async () => {
      mockTourQueryResult = {
        data: mockTour,
        isLoading: false,
      };
      rerender(React.createElement(TourPage, { slug: "visita-guiada-mit" }));
      vi.advanceTimersByTime(150);
    });

    expect(screen.getAllByRole("heading", { level: 2, name: /Selecciona una salida/i }).at(-1)).not.toBeNull();
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("#reserva");
  });

  it("keeps Más info on the descriptive section instead of behaving like Reservar when the tour finishes loading", async () => {
    mockTourQueryResult = {
      data: undefined,
      isLoading: true,
    };
    window.history.replaceState({}, "", "/tour/visita-guiada-mit#detalles");

    const { rerender } = render(React.createElement(TourPage, { slug: "visita-guiada-mit" }));

    await act(async () => {
      mockTourQueryResult = {
        data: mockTour,
        isLoading: false,
      };
      rerender(React.createElement(TourPage, { slug: "visita-guiada-mit" }));
    });

    await act(async () => {
      vi.advanceTimersByTime(150);
    });

    expect(screen.getAllByRole("heading", { level: 1, name: /Visita guiada por el MIT/i }).at(-1)).not.toBeNull();
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("#detalles");
  });

  it("lets the traveler increase the booking party above one person and clamps it to the session capacity", async () => {
    render(React.createElement(TourPage, { slug: "visita-guiada-mit" }));

    await act(async () => {
      vi.advanceTimersByTime(150);
    });

    const adultsInput = getAdultsInput();
    const increaseButton = screen.getAllByRole("button", { name: /Aumentar adultos/i }).at(-1) as HTMLButtonElement;

    expect(adultsInput.value).toBe("2");

    fireEvent.click(increaseButton);
    fireEvent.click(increaseButton);
    expect(getAdultsInput().value).toBe("4");

    fireEvent.change(getAdultsInput(), { target: { value: "9" } });
    expect(getAdultsInput().value).toBe("8");
    expect(screen.getAllByText(/Grupo actual: 8 adultos\./i).at(-1)).not.toBeNull();
  });
});
