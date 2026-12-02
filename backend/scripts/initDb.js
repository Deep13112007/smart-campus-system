require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const oracledb = require('oracledb');

if (process.env.ORACLE_CLIENT_DIR) {
  oracledb.initOracleClient({ libDir: process.env.ORACLE_CLIENT_DIR });
}

function splitSqlStatements(sql) {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((stmt) =>
      stmt
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter((stmt) => stmt.length > 0 && stmt.toUpperCase() !== 'COMMIT');
}

async function run() {
  const shouldReset = process.argv.includes('--reset');
  const shouldSeed = !process.argv.includes('--schema-only');

  let conn;
  try {
    console.log('Connecting to Oracle Database:', process.env.ORACLE_CONNECTION_STRING || 'localhost:1521/XEPDB1');
    conn = await oracledb.getConnection({
      user: process.env.ORACLE_USER || 'system',
      password: process.env.ORACLE_PASSWORD,
      connectString: process.env.ORACLE_CONNECTION_STRING || 'localhost:1521/XEPDB1',
    });

    if (shouldReset) {
      console.log('Dropping existing Smart Campus tables (--reset)...');
      const tables = ['smart_attendance', 'enrollments', 'courses', 'faculty', 'students', 'departments'];
      for (const table of tables) {
        try {
          await conn.execute(`DROP TABLE ${table} CASCADE CONSTRAINTS PURGE`);
          console.log(`  Dropped table ${table}`);
        } catch (err) {
          if (err.errorNum !== 942) throw err;
        }
      }
    }

    const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');
    const schemaStatements = splitSqlStatements(schemaSql);

    console.log('Creating tables from schema.sql...');
    for (const stmt of schemaStatements) {
      try {
        await conn.execute(stmt);
        const match = stmt.match(/CREATE TABLE\s+(\w+)/i);
        console.log(`  Created table ${match ? match[1] : 'statement'}`);
      } catch (err) {
        if (err.errorNum === 955) {
          const match = stmt.match(/CREATE TABLE\s+(\w+)/i);
          console.log(`  Table ${match ? match[1] : ''} already exists (skipping)`);
        } else {
          throw err;
        }
      }
    }

    if (shouldSeed) {
      const countRes = await conn.execute('SELECT COUNT(*) AS CNT FROM departments');
      const deptCount = countRes.rows[0][0];
      if (deptCount > 0 && !shouldReset) {
        console.log(`Departments table already has ${deptCount} rows. Skipping seed (run with --reset to reseed).`);
      } else {
        const seedSql = fs.readFileSync(path.join(__dirname, '..', 'database', 'seed.sql'), 'utf8');
        const seedStatements = splitSqlStatements(seedSql);
        console.log(`Inserting ${seedStatements.length} seed records...`);
        for (const stmt of seedStatements) {
          await conn.execute(stmt, [], { autoCommit: false });
        }
        await conn.commit();
        console.log('Seed data committed successfully.');
      }
    }

    console.log('Oracle Database initialization complete!');
  } catch (err) {
    console.error('Database initialization failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (conn) {
      try {
        await conn.close();
      } catch (closeErr) {
        console.error('Error closing connection:', closeErr.message);
      }
    }
  }
}

run();
