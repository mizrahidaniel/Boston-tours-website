export function shouldAutoScrollToReservation(params: {
  isAuthenticated: boolean;
  shouldResumeReservation: boolean;
  hasAutoScrolled: boolean;
  requestedSessionId: number | null;
  selectedSessionId: number | null;
}) {
  if (!params.isAuthenticated || !params.shouldResumeReservation || params.hasAutoScrolled) {
    return false;
  }

  if (params.requestedSessionId && params.selectedSessionId !== params.requestedSessionId) {
    return false;
  }

  return true;
}

export function syncReservationHash() {
  if (typeof window === "undefined") {
    return;
  }

  if (window.location.hash === "#reserva") {
    return;
  }

  const nextUrl = `${window.location.pathname}${window.location.search}#reserva`;
  window.history.replaceState(window.history.state, "", nextUrl);
}
