import Stripe from "stripe";
import { ENV } from "./_core/env";

let stripeClient: Stripe | null = null;

export function getStripeClient() {
  if (!ENV.stripeSecretKey) {
    throw new Error("Stripe secret key is not configured.");
  }

  if (!stripeClient) {
    stripeClient = new Stripe(ENV.stripeSecretKey, {
      maxNetworkRetries: 2,
    });
  }

  return stripeClient;
}

export function requireStripeWebhookSecret() {
  if (!ENV.stripeWebhookSecret) {
    throw new Error("Stripe webhook secret is not configured.");
  }

  return ENV.stripeWebhookSecret;
}
