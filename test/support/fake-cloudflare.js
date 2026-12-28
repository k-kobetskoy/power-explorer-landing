// Stand-ins for the KV and D1 bindings. D1 runs on a real SQLite, so the SQL and the CHECK are tested.
import { DatabaseSync } from 'node:sqlite';

// Lets other requests run between two store calls, as a real network does
const tick = () => new Promise((resolve) => setImmediate(resolve));

export function fakeKv() {
  const records = new Map();
  return {
    records,
    async put(key, value, options) {
      await tick();
      records.set(key, { value: value.slice().buffer, ...options });
    },
    async getWithMetadata(key) {
      await tick();
      const record = records.get(key);
      return { value: record?.value ?? null, metadata: record?.metadata ?? null };
    },
  };
}

export function fakeD1() {
  const sqlite = new DatabaseSync(':memory:');
  const statement = (sql, values = []) => {
    const execute = () => ({ results: sqlite.prepare(sql).all(...values) });
    return {
      execute,
      bind: (...next) => statement(sql, next),
      async run() {
        await tick();
        return execute();
      },
    };
  };
  return {
    prepare: (sql) => statement(sql),
    async batch(statements) {
      await tick();
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((one) => one.execute());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    rows: (table) => sqlite.prepare(`SELECT * FROM ${table}`).all(),
  };
}
