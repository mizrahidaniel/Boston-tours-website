# Stripe Embedded Checkout Research Notes

- Stripe’s embedded Checkout quickstart states that the server should create a Checkout Session with the embedded UI mode and return the session `client_secret` to the client.
- The embedded flow uses a `return_url` instead of separate `success_url` and `cancel_url`, and Stripe replaces `{CHECKOUT_SESSION_ID}` in that URL before redirecting back to the site.
- The client loads Stripe.js, initializes Stripe with the publishable key, and mounts embedded Checkout using a `fetchClientSecret` callback.
- Stripe’s JavaScript reference shows the embedded client API uses `stripe.createEmbeddedCheckout` / `stripe.createEmbeddedCheckoutPage` with a required `fetchClientSecret` callback that resolves to the Checkout Session client secret.
- The return page should retrieve the Checkout Session from the server and inspect the status so the site can distinguish completed payments from open or canceled sessions.
