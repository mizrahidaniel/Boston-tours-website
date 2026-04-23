// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

function mockButton() {
  vi.doMock("@/components/ui/button", () => ({
    Button: ({ children, asChild, ...props }: any) => {
      if (asChild && React.isValidElement(children)) {
        return React.cloneElement(children, props);
      }

      return React.createElement("button", props, children);
    },
  }));
}

function mockPublicHeader() {
  vi.doMock("@/components/PublicSiteHeader", () => ({
    default: ({ links, adminHref }: { links: Array<{ href: string; label: string }>; adminHref?: string | null }) =>
      React.createElement(
        "nav",
        { "data-testid": "public-header" },
        ...links.map(link => React.createElement("a", { key: `${link.href}-${link.label}`, href: link.href }, link.label)),
        adminHref ? React.createElement("a", { href: adminHref }, "Admin") : null,
      ),
  }));
}

function mockPublicData() {
  vi.doMock("@/_core/hooks/useAuth", () => ({
    useAuth: () => ({ user: null }),
  }));
  vi.doMock("@/lib/homeSeo", () => ({
    applyHomeSeo: () => undefined,
    applyNoIndexSeo: () => undefined,
    applySeo: () => undefined,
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
                reviewCount: 3,
                ratingText: "4,9 / 5",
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
                id: 1,
                rating: 5,
                comment: "Muy recomendable.",
                authorName: "Paula",
                tourName: "Boston esencial",
                tourSlug: "boston-esencial",
              },
            ],
          }),
        },
      },
    },
  }));
}

function mockAppShell() {
  vi.doMock("@/components/ui/sonner", () => ({
    Toaster: () => React.createElement("div", { "data-testid": "toaster" }),
  }));
  vi.doMock("@/components/ui/tooltip", () => ({
    TooltipProvider: ({ children }: any) => React.createElement(React.Fragment, null, children),
  }));
  vi.doMock("../client/src/components/ErrorBoundary", () => ({
    default: ({ children }: any) => React.createElement(React.Fragment, null, children),
  }));
  vi.doMock("../client/src/contexts/ThemeContext", () => ({
    ThemeProvider: ({ children }: any) => React.createElement(React.Fragment, null, children),
  }));
  vi.doMock("../client/src/pages/AdminPage", () => ({
    default: () => React.createElement("div", null, "admin page"),
  }));
  vi.doMock("../client/src/pages/AccountPage", () => ({
    default: () => React.createElement("div", null, "account page"),
  }));
  vi.doMock("../client/src/pages/EmbeddedCheckoutPage", () => ({
    default: () => React.createElement("div", null, "checkout page"),
  }));
  vi.doMock("../client/src/pages/Home", () => ({
    default: () => React.createElement("div", null, "home page"),
  }));
  vi.doMock("../client/src/pages/TourPage", () => ({
    default: () => React.createElement("div", null, "tour page"),
  }));
  vi.doMock("../client/src/pages/NotFound", () => ({
    default: () => React.createElement("div", null, "not found"),
  }));
  vi.doMock("../client/src/pages/AboutPage", () => ({
    default: () => React.createElement("div", null, "about page"),
  }));
}

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.clearAllMocks();
  window.history.replaceState({}, "", "/");
});

describe("about page experience", () => {
  globalThis.React = React;

  it("adds a homepage navigation entry and CTA for the new About Us page", async () => {
    mockButton();
    mockPublicHeader();
    mockPublicData();

    const { default: Home } = await import("../client/src/pages/Home");

    render(React.createElement(Home));

    expect(screen.getByRole("link", { name: "Sobre nosotros" }).getAttribute("href")).toBe("/sobre-nosotros");
    expect(screen.getByRole("link", { name: /Conocer a María Olga/i }).getAttribute("href")).toBe("/sobre-nosotros");
  });

  it("renders Maria Olga's approved profile, contact information, and social links on the About Us page", async () => {
    mockButton();
    mockPublicHeader();
    vi.doMock("@/_core/hooks/useAuth", () => ({
      useAuth: () => ({ user: null }),
    }));

    const { default: AboutPage } = await import("../client/src/pages/AboutPage");

    render(React.createElement(AboutPage));

    expect(screen.getByRole("heading", { name: /Conoce a María Olga/i })).not.toBeNull();
    expect(screen.getByRole("img", { name: /María Olga en Boston/i }).getAttribute("src")).toBe("/manus-storage/maria-olga-about_f520718a.jpg");
    expect(screen.getAllByText(/María Olga Isaza/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/lleva más de 25 años viviendo en Boston/i)).not.toBeNull();
    expect(screen.getByText(/Boston, Cambridge y el campus del MIT/i)).not.toBeNull();
    expect(screen.getAllByText(/Contacto/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/moisaza@gmail.com/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Escribir a María Olga/i }).getAttribute("href")).toBe("mailto:moisaza@gmail.com");
    expect(screen.getByRole("link", { name: /Facebook/i }).getAttribute("href")).toBe("https://www.facebook.com/bostonurbantours");
    expect(screen.getByRole("link", { name: /Instagram/i }).getAttribute("href")).toBe("https://www.instagram.com/bostonurbantours/");
  });

  it("registers the public About Us route in the main app router", async () => {
    mockAppShell();
    vi.doMock("@/lib/homeSeo", () => ({
      applyNoIndexSeo: () => undefined,
      applySeo: () => undefined,
    }));

    window.history.pushState({}, "", "/sobre-nosotros");

    const { default: App } = await import("../client/src/App");

    render(React.createElement(App));

    expect(screen.getByText("about page")).not.toBeNull();
  });
});
