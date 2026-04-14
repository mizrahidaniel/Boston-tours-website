import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const reviewDbMocks = vi.hoisted(() => ({
  getBookingById: vi.fn(),
  getTourById: vi.fn(),
  getSessionById: vi.fn(),
  getReviewByUserAndTour: vi.fn(),
  createReview: vi.fn(),
  getUserById: vi.fn(),
  getReviewSummaryForTour: vi.fn(),
}));

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return {
    ...actual,
    ...reviewDbMocks,
  };
});

import { appRouter } from "./routers";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 7,
    openId: "traveler-open-id",
    email: "traveler@example.com",
    name: "Traveler",
    loginMethod: "manus",
    role: "user",
    stripeCustomerId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => undefined,
    } as TrpcContext["res"],
  };
}

describe("reviews.create router", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    reviewDbMocks.getBookingById.mockResolvedValue({
      id: 21,
      userId: 7,
      tourId: 4,
      sessionId: 12,
      status: "confirmed",
      paidAt: new Date("2026-01-10T10:00:00.000Z"),
    });
    reviewDbMocks.getTourById.mockResolvedValue({
      id: 4,
      slug: "boston-esencial",
      name: "Boston esencial",
      isPublished: 1,
    });
    reviewDbMocks.getSessionById.mockResolvedValue({
      id: 12,
      endsAtUtcMs: Date.parse("2026-01-12T16:00:00.000Z"),
    });
    reviewDbMocks.getReviewByUserAndTour.mockResolvedValue(null);
    reviewDbMocks.createReview.mockResolvedValue({
      id: 300,
      userId: 7,
      tourId: 4,
      bookingId: 21,
      rating: 5,
      comment: "Excelente recorrido por Boston.",
      createdAt: new Date("2026-01-13T18:00:00.000Z"),
    });
    reviewDbMocks.getUserById.mockResolvedValue({
      id: 7,
      name: "Traveler",
    });
    reviewDbMocks.getReviewSummaryForTour.mockResolvedValue({
      averageRating: 4.8,
      reviewCount: 12,
    });
  });

  it("creates a verified review for a paid completed booking", async () => {
    const caller = appRouter.createCaller(createContext());

    const result = await caller.reviews.create({
      bookingId: 21,
      rating: 5,
      comment: "Excelente recorrido por Boston, con explicaciones claras y ritmo muy cómodo.",
    });

    expect(reviewDbMocks.createReview).toHaveBeenCalledWith({
      userId: 7,
      tourId: 4,
      bookingId: 21,
      rating: 5,
      comment: "Excelente recorrido por Boston, con explicaciones claras y ritmo muy cómodo.",
    });
    expect(result).toEqual({
      review: {
        id: 300,
        bookingId: 21,
        tourId: 4,
        rating: 5,
        comment: "Excelente recorrido por Boston.",
        authorName: "Traveler",
        createdAt: new Date("2026-01-13T18:00:00.000Z"),
      },
      summary: {
        averageRating: 4.8,
        reviewCount: 12,
        ratingText: "4,8 / 5",
      },
    });
  });

  it("rejects unpaid bookings", async () => {
    reviewDbMocks.getBookingById.mockResolvedValueOnce({
      id: 22,
      userId: 7,
      tourId: 4,
      sessionId: 12,
      status: "confirmed",
      paidAt: null,
    });

    const caller = appRouter.createCaller(createContext());

    await expect(
      caller.reviews.create({
        bookingId: 22,
        rating: 4,
        comment: "El contenido fue muy completo y la organización estuvo muy cuidada.",
      }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "Solo las reservas pagadas y confirmadas pueden dejar reseñas.",
    });

    expect(reviewDbMocks.createReview).not.toHaveBeenCalled();
  });

  it("rejects bookings whose tour has not finished yet", async () => {
    reviewDbMocks.getSessionById.mockResolvedValueOnce({
      id: 12,
      endsAtUtcMs: Date.now() + 1000 * 60 * 60,
    });

    const caller = appRouter.createCaller(createContext());

    await expect(
      caller.reviews.create({
        bookingId: 21,
        rating: 4,
        comment: "La reserva va bien, pero todavía no debería poder valorar la experiencia.",
      }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "Podrás dejar tu reseña cuando la salida haya finalizado.",
    });

    expect(reviewDbMocks.createReview).not.toHaveBeenCalled();
  });
});
