import mysql from "mysql2/promise";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not configured");
}

const pool = mysql.createPool(databaseUrl);

const [rows] = await pool.query(`
  SELECT
    bc.id AS cancellationId,
    bc.bookingId,
    bc.eligibleForRefund,
    bc.refundStatus,
    bc.refundAmountCents,
    bc.stripeRefundId,
    bc.requestedAt,
    bc.resolvedAt,
    b.publicReference,
    b.status AS bookingStatus,
    b.totalPriceCents,
    b.currency,
    b.customerEmail,
    b.customerName,
    b.stripePaymentIntentId,
    b.paidAt,
    t.name AS tourName
  FROM bookingCancellations bc
  INNER JOIN bookings b ON b.id = bc.bookingId
  INNER JOIN tours t ON t.id = b.tourId
  ORDER BY COALESCE(bc.resolvedAt, bc.requestedAt) DESC
  LIMIT 20
`);

console.log(JSON.stringify(rows, null, 2));

await pool.end();
