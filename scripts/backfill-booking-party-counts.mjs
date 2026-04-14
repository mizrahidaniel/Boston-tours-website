import mysql from "mysql2/promise";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not defined.");
  }

  const connection = await mysql.createConnection(databaseUrl);

  try {
    const [result] = await connection.execute(
      `
        UPDATE bookings
        SET adults = attendeeCount
        WHERE attendeeCount > 0
          AND adults = 0
          AND kids = 0
          AND babies = 0
      `,
    );

    const affectedRows = typeof result === "object" && result && "affectedRows" in result
      ? Number(result.affectedRows)
      : 0;

    console.log(`Backfilled booking attendee categories for ${affectedRows} historical booking(s).`);
  } finally {
    await connection.end();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
