import { describe, expect, it } from "vitest";

describe("Resend configuration", () => {
  it("accepts the configured API key and exposes the sender domain", async () => {
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;

    expect(apiKey, "RESEND_API_KEY must be configured").toBeTruthy();
    expect(fromEmail, "RESEND_FROM_EMAIL must be configured").toBeTruthy();

    const senderDomain = fromEmail!.split("@")[1];
    expect(senderDomain, "RESEND_FROM_EMAIL must include a domain").toBeTruthy();

    const response = await fetch("https://api.resend.com/domains", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(10000),
    });

    expect(response.ok, `Resend domains request failed with ${response.status}`).toBe(true);

    const payload = (await response.json()) as {
      data?: Array<{
        name?: string;
        status?: string;
        region?: string;
      }>;
    };

    expect(Array.isArray(payload.data), "Resend domains response must include a data array").toBe(true);
    const matchingDomain = payload.data?.find((domain) => domain.name === senderDomain);

    expect(matchingDomain, `Expected Resend to contain domain ${senderDomain}`).toBeTruthy();
    expect(matchingDomain?.status, `Expected ${senderDomain} to be verified or ready inside Resend`).not.toBe("temporary");
  }, 15000);
});
