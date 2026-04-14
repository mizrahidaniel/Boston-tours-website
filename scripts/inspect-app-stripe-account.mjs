import Stripe from "stripe";

const secretKey = process.env.STRIPE_SECRET_KEY;

if (!secretKey) {
  throw new Error("STRIPE_SECRET_KEY is not configured");
}

const stripe = new Stripe(secretKey, { maxNetworkRetries: 1 });
const account = await stripe.accounts.retrieve();
const paymentIntents = await stripe.paymentIntents.list({ limit: 10 });
const refunds = await stripe.refunds.list({ limit: 10 });

console.log(JSON.stringify({
  account: {
    id: account.id,
    display_name: account.settings?.dashboard?.display_name ?? null,
    country: account.country,
    charges_enabled: account.charges_enabled,
    payouts_enabled: account.payouts_enabled,
  },
  paymentIntents: paymentIntents.data.map(item => ({
    id: item.id,
    amount: item.amount,
    currency: item.currency,
    status: item.status,
    customer: typeof item.customer === "string" ? item.customer : item.customer?.id ?? null,
  })),
  refunds: refunds.data.map(item => ({
    id: item.id,
    amount: item.amount,
    currency: item.currency,
    status: item.status,
    payment_intent: typeof item.payment_intent === "string" ? item.payment_intent : item.payment_intent?.id ?? null,
    created: item.created,
  })),
}, null, 2));
