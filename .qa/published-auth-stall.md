# Published auth stall notes

- Reported URL opens `https://manus.im/auth_landing` with the published domain callback `https://bostontour-gymiweva.manus.space/api/oauth/callback`.
- The page remains on a blank loading spinner instead of returning to the tour reservation flow.
- Browser inspection showed no visible interactive elements and no console output on the stuck landing page.
- This suggests the handoff may be failing before or during redirect orchestration rather than inside the app UI itself.

A live check on the published MIT tour page confirmed that the unauthenticated reservation state is visible on `https://bostontour-gymiweva.manus.space/tour/visita-guiada-mit`, including the booking form and the `Inicia sesión para reservar` CTA. The page itself now renders correctly on the published domain, so the problem is isolated to the OAuth handoff rather than the reservation screen. DOM inspection did not expose a static anchor href for the button, which is consistent with a client-side redirect handler.

A direct click on the unauthenticated reservation CTA on the published MIT tour page opened the Manus login URL with the **old** state payload shape still embedded in it: the `state` field carried `redirectUri` rather than the new origin-based payload, and the login card still showed the older app name. This confirms the code fix is not what the published domain is currently serving yet; the published site is still on an older deployed build and will need to be updated from the new checkpoint for the live domain to pick up the auth redirect repair.
