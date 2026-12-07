import { Client } from "npm:pg@8.23.1";

/**
 * Small D1-shaped adapter over PostgreSQL. Keeping this surface lets the Worker
 * move to Supabase without spreading database-driver details through routes.
 * The SQL translator handles the limited SQLite syntax still used by the app.
 */
export function createPostgresDatabase(connectionString) {
  if (!connectionString) throw new Error("The Supabase database connection is not configured.");

  const client = new Client({ connectionString });
  let connected;
  const ensureConnected = () => {
    if (!connected) connected = client.connect();
    return connected;
  };

  function statement(sql, params = []) {
    const prepared = {
      sql,
      get params() { return params; },
      bind(...values) {
        params = values;
        return prepared;
      },
      async first(column) {
        await ensureConnected();
        const result = await client.query(toPostgresSql(sql), params);
        const row = result.rows[0] ?? null;
        return column && row ? row[column] ?? null : row;
      },
      async all() {
        await ensureConnected();
        const result = await client.query(toPostgresSql(sql), params);
        return { results: result.rows, success: true, meta: metadata(result) };
      },
      async run() {
        await ensureConnected();
        const result = await client.query(toPostgresSql(sql), params);
        return { success: true, results: result.rows, meta: metadata(result) };
      },
    };
    return prepared;
  }

  return {
    prepare: statement,
    async batch(statements) {
      await ensureConnected();
      await client.query("BEGIN");
      try {
        const results = [];
        for (const item of statements) {
          const result = await client.query(toPostgresSql(item.sql), item.params);
          results.push({ success: true, results: result.rows, meta: metadata(result) });
        }
        await client.query("COMMIT");
        return results;
      } catch (cause) {
        await client.query("ROLLBACK");
        throw cause;
      }
    },
    async close() {
      if (!connected) return;
      try { await connected; } catch { return; }
      await client.end();
    },
  };
}

function metadata(result) {
  return {
    changes: result.rowCount ?? 0,
    rows_read: result.rowCount ?? 0,
    rows_written: result.rowCount ?? 0,
    last_row_id: null,
  };
}

function toPostgresSql(source) {
  let sql = source
    .replace(/\blower\s*\(\s*hex\s*\(\s*randomblob\s*\(\s*16\s*\)\s*\)\s*\)/gi, "gen_random_uuid()::text")
    .replace(/\b([a-z_][\w.]*)\s*=\s*\?\s*COLLATE\s+NOCASE\b/gi, "LOWER($1) = LOWER(?)")
    .replace(/\b([a-z_][\w.]*)\s+COLLATE\s+NOCASE\b/gi, "LOWER($1)")
    .replace(/\s+COLLATE\s+NOCASE\b/gi, "");
  sql = sqliteJsonObjectsToPostgres(sql);

  // Convert question-mark binds to PostgreSQL positional parameters while
  // leaving question marks inside SQL string literals and comments untouched.
  let output = "";
  let index = 0;
  let parameter = 0;
  let quote = null;
  while (index < sql.length) {
    const char = sql[index];
    const next = sql[index + 1];
    if (quote === "--") {
      output += char;
      if (char === "\n") quote = null;
      index += 1;
      continue;
    }
    if (quote === "/*") {
      output += char;
      if (char === "*" && next === "/") { output += next; index += 2; quote = null; }
      else index += 1;
      continue;
    }
    if (quote) {
      output += char;
      if (char === quote && next === quote) { output += next; index += 2; continue; }
      if (char === quote) quote = null;
      index += 1;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") { quote = char; output += char; index += 1; continue; }
    if (char === "-" && next === "-") { quote = "--"; output += "--"; index += 2; continue; }
    if (char === "/" && next === "*") { quote = "/*"; output += "/*"; index += 2; continue; }
    if (char === "?") { parameter += 1; output += `$${parameter}`; index += 1; continue; }
    output += char;
    index += 1;
  }

  // D1 uses SQLite's conflict-ignore clause; PostgreSQL expresses it after
  // the INSERT statement's values/select clause.
  if (/^\s*INSERT\s+OR\s+IGNORE\b/i.test(output)) {
    output = output.replace(/^\s*INSERT\s+OR\s+IGNORE\b/i, "INSERT").trim().replace(/;\s*$/, "");
    output += " ON CONFLICT DO NOTHING";
  }
  return output;
}

function sqliteJsonObjectsToPostgres(sql) {
  const pattern = /\bjson_object\s*\(/ig;
  let result = "";
  let cursor = 0;
  let match;
  while ((match = pattern.exec(sql))) {
    const open = pattern.lastIndex - 1;
    let depth = 1;
    let quote = null;
    let close = open + 1;
    for (; close < sql.length && depth > 0; close += 1) {
      const char = sql[close];
      const next = sql[close + 1];
      if (quote) {
        if (char === quote && next === quote) { close += 1; continue; }
        if (char === quote) quote = null;
        continue;
      }
      if (char === "'" || char === '"' || char === "`") { quote = char; continue; }
      if (char === "(") depth += 1;
      else if (char === ")") depth -= 1;
    }
    if (depth !== 0) continue;
    result += sql.slice(cursor, match.index) + "json_build_object" + sql.slice(match.index + "json_object".length, close) + "::text";
    cursor = close;
    pattern.lastIndex = close;
  }
  return result + sql.slice(cursor);
}
