const { newDb, DataType } = require('pg-mem');
const dbConfig = require('../src/config/db');
const { runMigrations } = require('../scripts/migrate');
const { seedDatabase } = require('../scripts/seed');

function formatWithPattern(val, fmt) {
  if (val === null || val === undefined) return null;
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  if (fmt === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
  if (fmt === 'DD Mon') return `${dd} ${months[d.getUTCMonth()]}`;
  if (fmt === 'HH24:MI:SS') return `${hh}:${mi}:${ss}`;
  if (fmt === 'YYYY-MM-DD HH24:MI') return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
  if (fmt === 'YYYY-MM-DD HH24:MI:SS') return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
  return `${yyyy}-${mm}-${dd}`;
}

async function setupTestDb() {
  process.env.NODE_ENV = 'test';
  const mem = newDb();

  for (const argType of [DataType.date, DataType.timestamp, DataType.timestamptz, DataType.text]) {
    mem.public.registerFunction({
      name: 'to_char',
      args: [argType, DataType.text],
      returns: DataType.text,
      implementation: formatWithPattern,
    });
  }

  mem.public.registerFunction({
    name: 'least',
    args: [DataType.integer, DataType.integer],
    returns: DataType.integer,
    implementation: (a, b) => Math.min(a, b),
  });

  mem.public.registerFunction({
    name: 'nullif',
    args: [DataType.bigint, DataType.integer],
    returns: DataType.bigint,
    implementation: (a, b) => (Number(a) === Number(b) ? null : a),
  });

  mem.public.registerFunction({
    name: 'nullif',
    args: [DataType.integer, DataType.integer],
    returns: DataType.integer,
    implementation: (a, b) => (Number(a) === Number(b) ? null : a),
  });

  mem.public.registerFunction({
    name: 'round',
    args: [DataType.float, DataType.integer],
    returns: DataType.float,
    allowNullArguments: true,
    implementation: (val, digits) => {
      if (val === null || val === undefined) return null;
      const factor = 10 ** (digits || 0);
      return Math.round(Number(val) * factor) / factor;
    },
  });

  const { Pool } = mem.adapters.createPg();
  const pool = new Pool();
  dbConfig.setPool(pool);

  await runMigrations();
  await seedDatabase({ force: true });

  const app = require('../src/app');
  return { app, mem, pool };
}

module.exports = { setupTestDb };
