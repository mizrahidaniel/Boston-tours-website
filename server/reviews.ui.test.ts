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

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("verified reviews UI", () => {
  globalThis.React = React;

  it("renders featured verified reviews on the homepage", async () => {
    mockSharedUi();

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
                  slug: "boston-esencial",
                  name: "Boston esencial",
                  shortDescription: "Recorrido por la ciudad.",
                  fullDescription: "Descubre el centro histórico.",
                  heroImageUrl: "https://example.com/boston.jpg",
                  meetingPoint: "Boston Common",
                  durationMinutes: 150,
                  basePriceCents: 3900,
                  currency: "USD",
                  reviewCount: 7,
                  ratingText: "4,8 / 5",
                  highlights: ["Freedom Trail", "Beacon Hill"],
                },
              ],
            }),
          },
        },
        reviews: {
          featured: {
            useQuery: () => ({
              isLoading: false,
              data: [
                {
                  id: 10,
                  rating: 5,
                  comment: "Una visita muy completa y bien guiada.",
                  authorName: "Lucía Romero",
                  tourName: "Boston esencial",
                  tourSlug: "boston-esencial",
                },
              ],
            }),
          },
        },
      },
    }));

    const { default: Home } = await import("../client/src/pages/Home");

    render(React.createElement(Home));

    expect(screen.getByRole("heading", { name: /Comentarios reales de viajeros que ya hicieron el tour/i })).not.toBeNull();
    expect(screen.getByText(/Lucía Romero/i)).not.toBeNull();
    expect(screen.getAllByText(/Boston esencial/i).length).toBeGreaterThan(0);
  });

  it("renders verified review cards on the tour detail page", async () => {
    mockSharedUi();

    vi.doMock("@/_core/hooks/useAuth", () => ({
      useAuth: () => ({
        user: { role: "user" },
        isAuthenticated: true,
      }),
    }));
    vi.doMock("@/components/ui/calendar", () => ({
      Calendar: () => React.createElement("div", { "data-testid": "calendar" }),
    }));
    vi.doMock("@/const", () => ({
      getLoginUrl: () => "/login",
    }));
    vi.doMock("@/lib/homeSeo", () => ({
      applyTourSeo: () => undefined,
    }));
    vi.doMock("@/lib/reservationResume", () => ({
      shouldAutoScrollToReservation: () => false,
      syncReservationHash: () => undefined,
    }));
    vi.doMock("@/lib/trpc", () => ({
      trpc: {
        tours: {
          bySlug: {
            useQuery: () => ({
              isLoading: false,
              data: {
                id: 1,
                slug: "visita-guiada-boston",
                name: "Visita guiada por Boston",
                heroImageUrl: "https://example.com/boston.jpg",
                ratingText: "4,8 / 5",
                reviewCount: 2,
                averageRating: 4.8,
                fullDescription: "Descubre el centro histórico con guía en español.",
                shortDescription: "Recorrido por Boston.",
                durationMinutes: 150,
                meetingPoint: "Boston Common",
                endingPoint: "Faneuil Hall",
                basePriceCents: 3900,
                currency: "USD",
                freeCancellationHours: 24,
                highlights: ["Freedom Trail"],
                itinerary: ["Boston Common", "Beacon Hill"],
                gallery: ["https://example.com/gallery.jpg"],
                reviews: [
                  {
                    id: 11,
                    rating: 5,
                    comment: "El guía hizo el recorrido muy ameno y útil para orientarnos en la ciudad.",
                    authorName: "Carlos Vega",
                    createdAt: new Date("2026-02-10T12:00:00.000Z"),
                  },
                ],
                sessions: [
                  {
                    id: 90,
                    startsAtUtcMs: Date.UTC(2026, 5, 12, 13, 45, 0),
                    endsAtUtcMs: Date.UTC(2026, 5, 12, 16, 30, 0),
                    availableSpots: 9,
                    status: "scheduled",
                    priceOverrideCents: null,
                  },
                ],
              },
            }),
          },
        },
        bookings: {
          createCheckout: {
            useMutation: () => ({
              isPending: false,
              mutateAsync: vi.fn(),
            }),
          },
        },
      },
    }));

    const { default: TourPage } = await import("../client/src/pages/TourPage");

    render(React.createElement(TourPage, { slug: "visita-guiada-boston" }));

    expect(screen.getByText(/Opiniones verificadas/i)).not.toBeNull();
    expect(screen.getByText(/Carlos Vega/i)).not.toBeNull();
    expect(screen.getByText(/Reseñas de viajeros que ya realizaron este tour/i)).not.toBeNull();
    expect(screen.getByText(/^9:45–12:30$/i)).not.toBeNull();
    expect(screen.getByText(/^2 h 45 min$/i)).not.toBeNull();
    expect(screen.getByText(/Horario habitual: 9:45–12:30/i)).not.toBeNull();
    expect(screen.getByText(/5 años o menos · Gratis/i)).not.toBeNull();
    expect(screen.getByText(/5 a 17 años · 50% del precio/i)).not.toBeNull();
    expect(screen.getByText(/niños de 5 a 17 años al 50% y bebés de 5 años o menos gratis/i)).not.toBeNull();
  });

  it("shows review availability and existing review state in the account page", async () => {
    mockSharedUi();

    vi.doMock("@/_core/hooks/useAuth", () => ({
      useAuth: () => ({
        user: {
          id: 7,
          name: "Ana Pérez",
          email: "ana@example.com",
          role: "user",
        },
        loading: false,
      }),
    }));
    vi.doMock("@/lib/trpc", () => ({
      trpc: {
        useUtils: () => ({
          auth: { me: { invalidate: vi.fn() } },
          tours: { list: { invalidate: vi.fn() }, bySlug: { invalidate: vi.fn() } },
          reviews: { featured: { invalidate: vi.fn() } },
        }),
        bookings: {
          mine: {
            useQuery: () => ({
              isLoading: false,
              data: [
                {
                  booking: {
                    id: 51,
                    status: "confirmed",
                    publicReference: "BOS-51",
                    attendeeCount: 2,
                    totalPriceCents: 50,
                    currency: "USD",
                  },
                  session: {
                    startsAtUtcMs: Date.UTC(2026, 0, 10, 15, 0, 0),
                  },
                  tour: {
                    name: "Boston esencial",
                    shortDescription: "Ruta guiada en español.",
                    meetingPoint: "Boston Common",
                  },
                  review: null,
                  reviewEligibility: { canLeaveReview: true, reason: "eligible" },
                  reviewEligibilityMessage: "Ya puedes compartir tu experiencia.",
                },
                {
                  booking: {
                    id: 52,
                    status: "confirmed",
                    publicReference: "BOS-52",
                    attendeeCount: 1,
                    totalPriceCents: 3900,
                    currency: "USD",
                  },
                  session: {
                    startsAtUtcMs: Date.UTC(2026, 0, 5, 15, 0, 0),
                  },
                  tour: {
                    name: "MIT en español",
                    shortDescription: "Campus e innovación.",
                    meetingPoint: "Kendall/MIT",
                  },
                  review: {
                    rating: 5,
                    comment: "Muy recomendable para una primera visita al campus.",
                    createdAt: new Date("2026-01-06T11:00:00.000Z"),
                  },
                  reviewEligibility: { canLeaveReview: false, reason: "already_reviewed" },
                  reviewEligibilityMessage: "Ya has dejado una reseña para este tour.",
                },
              ],
              refetch: vi.fn(),
            }),
          },
          requestCancellation: {
            useMutation: () => ({
              isPending: false,
              mutate: vi.fn(),
            }),
          },
          createCheckout: {
            useMutation: () => ({
              isPending: false,
              mutateAsync: vi.fn(),
            }),
          },
        },
        auth: {
          updateProfile: {
            useMutation: () => ({
              isPending: false,
              mutate: vi.fn(),
            }),
          },
        },
        reviews: {
          create: {
            useMutation: () => ({
              isPending: false,
              mutate: vi.fn(),
            }),
          },
          featured: {
            useQuery: () => ({ isLoading: false, data: [] }),
          },
        },
      },
    }));

    const { default: AccountPage } = await import("../client/src/pages/AccountPage");

    render(React.createElement(AccountPage));

    expect(screen.getByText(/Ya puedes valorar esta experiencia/i)).not.toBeNull();
    expect(screen.getByRole("button", { name: /Escribir reseña/i })).not.toBeNull();
    expect(screen.getByText(/Tu reseña ya está publicada/i)).not.toBeNull();
    const discountedTotalLabel = new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(0.5);

    expect(
      screen.getByText((_, element) =>
        element?.tagName === "P" && (element.textContent ?? "") === discountedTotalLabel,
      ),
    ).not.toBeNull();
  });
});
