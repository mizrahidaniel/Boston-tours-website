// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

function mockSharedUi() {
  vi.doMock("@/components/PublicSiteHeader", () => ({
    default: () => React.createElement("div", { "data-testid": "public-header" }),
  }));

  vi.doMock("@/components/ui/button", () => ({
    Button: ({ children, asChild, ...props }: any) => {
      if (asChild && React.isValidElement(children)) {
        return React.cloneElement(children, props);
      }

      return React.createElement("button", props, children);
    },
  }));
}

function mockHomeData() {
  vi.doMock("@/_core/hooks/useAuth", () => ({
    useAuth: () => ({ user: null }),
  }));
  vi.doMock("@/lib/homeSeo", () => ({
    applyHomeSeo: () => undefined,
  }));
  vi.doMock("@/lib/trpc", () => ({
    trpc: {
      tours: {
        list: {
          useQuery: () => ({
            isLoading: false,
            data: [
              {
                id: 1,
                slug: "visita-guiada-mit",
                name: "Visita guiada por el MIT",
                shortDescription: "Recorre en español el campus del MIT.",
                fullDescription: "Recorre en español el campus del MIT.",
                heroImageUrl: "https://example.com/mit.jpg",
                meetingPoint: "Kendall/MIT",
                durationMinutes: 90,
                basePriceCents: 3900,
                currency: "USD",
                reviewCount: 5,
                ratingText: "5,0 / 5",
                highlights: ["Great Dome", "Infinite Corridor"],
              },
              {
                id: 2,
                slug: "visita-guiada-boston",
                name: "Visita guiada por Boston",
                shortDescription: "Descubre la historia esencial de Boston.",
                fullDescription: "Descubre la historia esencial de Boston.",
                heroImageUrl: "https://example.com/boston.jpg",
                meetingPoint: "Boston Common",
                durationMinutes: 150,
                basePriceCents: 4500,
                currency: "USD",
                reviewCount: 0,
                ratingText: "",
                highlights: ["Freedom Trail", "Quincy Market"],
              },
            ],
          }),
        },
      },
      reviews: {
        featured: {
          useQuery: () => ({
            isLoading: false,
            data: [],
          }),
        },
      },
    },
  }));
}

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("homepage hero layout", () => {
  globalThis.React = React;

  it("keeps the main hero title centered and removes the extra hero actions and support blocks", async () => {
    mockSharedUi();
    mockHomeData();

    const { default: Home } = await import("../client/src/pages/Home");

    render(React.createElement(Home));

    const heading = screen.getByRole("heading", {
      level: 1,
      name: /Descubre Boston con recorridos pensados para viajeros hispanohablantes\./i,
    });

    expect(heading.className).toContain("text-center");
    expect(screen.queryByRole("link", { name: /Reservar ahora/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /Más info de los tours/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /Conocer a María Olga/i })).toBeNull();
    expect(screen.queryByText("Dos tours iniciales")).toBeNull();
    expect(screen.queryByText("Pago seguro")).toBeNull();
    expect(screen.queryByText("Política clara")).toBeNull();
    expect(screen.queryByText(/Reserva en línea el tour guiado del MIT/i)).toBeNull();
  });

  it("shows the MIT and Boston tour cards directly under the hero title", async () => {
    mockSharedUi();
    mockHomeData();

    const { default: Home } = await import("../client/src/pages/Home");

    render(React.createElement(Home));

    expect(screen.getAllByText(/Visita guiada por el MIT/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Visita guiada por Boston/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /^Reservar$/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole("link", { name: /^Más info$/i }).length).toBeGreaterThanOrEqual(2);
  });
});
