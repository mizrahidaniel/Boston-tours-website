import mysql from 'mysql2/promise';

const connection = await mysql.createConnection(process.env.DATABASE_URL);
const [rows] = await connection.execute(`
  SELECT t.slug, s.startsAtUtcMs, s.status, s.createdByUserId
  FROM tourSessions s
  JOIN tours t ON t.id = s.tourId
  WHERE t.slug IN ('visita-guiada-mit', 'visita-guiada-boston')
    AND s.startsAtUtcMs > UNIX_TIMESTAMP() * 1000
  ORDER BY t.slug, s.startsAtUtcMs
  LIMIT 120
`);

const grouped = rows.reduce((acc, row) => {
  const item = {
    iso: new Date(Number(row.startsAtUtcMs)).toISOString(),
    status: row.status,
    createdByUserId: row.createdByUserId,
  };
  acc[row.slug] ??= [];
  acc[row.slug].push(item);
  return acc;
}, {});

console.log(JSON.stringify(grouped, null, 2));
await connection.end();
