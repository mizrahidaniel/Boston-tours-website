import { appRouter } from "../server/routers";
import { getUserById, listPublishedTours, listUpcomingSessionsByTourId } from "../server/db";

const ORIGIN = "https://3000-if9dloy27usdcija3z40r-b9dcafda.us2.manus.computer";

async function main() {
  const tours = await listPublishedTours();
  const tour = tours.find(item => item.slug === "visita-guiada-mit");
  if (!tour) throw new Error("MIT tour not found");

  const sessions = await listUpcomingSessionsByTourId(tour.id);
  const session = sessions.find(item => item.status === "scheduled" && item.maxAttendees - item.bookedAttendees >= 1);
  if (!session) throw new Error("No available MIT session found");

  const user = await getUserById(1);
  if (!user) throw new Error("Test user not found");

  const caller = appRouter.createCaller({
    user,
    req: { headers: { origin: ORIGIN } },
    res: {},
  } as never);

  const result = await caller.bookings.createCheckout({
    sessionId: session.id,
    attendeeCount: 1,
    customerName: user.name ?? undefined,
    customerEmail: user.email ?? undefined,
  });

  console.log(JSON.stringify({
    sessionId: session.id,
    bookingReference: result.bookingReference,
    checkoutUrl: result.checkoutUrl,
  }, null, 2));
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
