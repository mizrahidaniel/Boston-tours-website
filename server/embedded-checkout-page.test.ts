// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const loadStripeMock = vi.fn();
const createEmbeddedCheckoutPageMock = vi.fn();
const mountMock = vi.fn();
const destroyMock = vi.fn();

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

beforeEach(() => {
  mountMock.mockReset();
  destroyMock.mockReset();
  createEmbeddedCheckoutPageMock.mockReset();
  loadStripeMock.mockReset();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.clearAllMocks();
});

describe("EmbeddedCheckoutPage", () => {
  globalThis.React = React;

  it("shows a recovery message when the embedded checkout session is missing", async () => {
    mockSharedUi();
    vi.doMock("@stripe/stripe-js", () => ({
      loadStripe: (...args: unknown[]) => loadStripeMock(...args),
    }));

    const { default: EmbeddedCheckoutPage } = await import("../client/src/pages/EmbeddedCheckoutPage");
    render(React.createElement(EmbeddedCheckoutPage, { bookingReference: "BOS-ABC123" }));

    expect(await screen.findByText(/La sesión segura de pago ya no está disponible/i)).not.toBeNull();
    expect(loadStripeMock).not.toHaveBeenCalled();
  });

  it("loads Stripe embedded checkout and mounts it into the page", async () => {
    mockSharedUi();
    vi.doMock("@stripe/stripe-js", () => ({
      loadStripe: (...args: unknown[]) => loadStripeMock(...args),
    }));

    window.sessionStorage.setItem(
      "embedded-checkout:BOS-ABC123",
      JSON.stringify({
        bookingReference: "BOS-ABC123",
        checkoutSessionId: "cs_live_123",
        clientSecret: "cs_live_123_secret_456",
        tourSlug: "boston-esencial",
      }),
    );

    createEmbeddedCheckoutPageMock.mockImplementation(async ({ fetchClientSecret }: { fetchClientSecret: () => Promise<string> }) => {
      expect(await fetchClientSecret()).toBe("cs_live_123_secret_456");
      return {
        mount: mountMock,
        destroy: destroyMock,
      };
    });

    loadStripeMock.mockResolvedValue({
      createEmbeddedCheckoutPage: createEmbeddedCheckoutPageMock,
    });

    const originalPublishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
    import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY = "pk_live_test_123";

    const { default: EmbeddedCheckoutPage } = await import("../client/src/pages/EmbeddedCheckoutPage");
    const { unmount } = render(React.createElement(EmbeddedCheckoutPage, { bookingReference: "BOS-ABC123" }));

    expect(
      screen.getAllByText((_, element) => {
        if (element?.tagName !== "P") return false;
        return element.textContent?.includes("Stripe puede mostrar la opción Link") ?? false;
      }).length,
    ).toBeGreaterThan(0);

    await waitFor(() => expect(loadStripeMock).toHaveBeenCalledWith("pk_live_test_123"));
    await waitFor(() => expect(createEmbeddedCheckoutPageMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mountMock).toHaveBeenCalledTimes(1));

    unmount();
    expect(destroyMock).toHaveBeenCalledTimes(1);

    import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY = originalPublishableKey;
  });
});
