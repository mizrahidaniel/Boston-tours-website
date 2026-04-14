import mysql from 'mysql2/promise';

const connection = await mysql.createConnection(process.env.DATABASE_URL);
const [rows] = await connection.execute(`
  SELECT t.slug, s.id, s.startsAtUtcMs, s.endsAtUtcMs, s.status, s.bookedAttendees, s.createdByUserId, s.cancelReason
  FROM tourSessions s
  JOIN tours t ON t.id = s.tourId
  WHERE t.slug IN ('visita-guiada-mit', 'visita-guiada-boston')
    AND s.startsAtUtcMs > UNIX_TIMESTAMP() * 1000
  ORDER BY t.slug, s.startsAtUtcMs
  LIMIT 40
`);
console.log(JSON.stringify(rows, null, 2));
await connection.end();
