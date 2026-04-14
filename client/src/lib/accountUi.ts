export function getCheckoutState(search: string) {
  const params = new URLSearchParams(search);
  return {
    status: params.get("checkout"),
    bookingReference: params.get("booking"),
  };
}

export function canSaveContactProfile(name: string, email: string, phone: string) {
  return name.trim().length >= 2 && email.trim().includes("@") && phone.trim().length >= 7;
}
