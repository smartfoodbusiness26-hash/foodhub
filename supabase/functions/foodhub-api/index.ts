import { routeApi } from "./_shared/foodhub-api.js";
import { createPostgresDatabase } from "./_shared/postgres.js";

const FUNCTION_PREFIX = "/functions/v1/foodhub-api";
const DEFAULT_APP_ORIGIN = "https://foodhub-app.smartfoodbusiness26.workers.dev";

Deno.serve(async (request) => {
  const origin = request.headers.get("origin") || "";
  const appOrigin = Deno.env.get("APP_ORIGIN") || DEFAULT_APP_ORIGIN;
  const allowedOrigins = `${appOrigin},http://localhost:5173,http://127.0.0.1:5173`
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const isLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowedOrigin = allowedOrigins.includes(origin) || isLocalOrigin ? origin : "";
  const corsHeaders = new Headers({
    "access-control-allow-methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "access-control-allow-headers": "apikey, authorization, content-type, idempotency-key",
    "access-control-max-age": "86400",
    "vary": "Origin",
  });
  if (allowedOrigin) corsHeaders.set("access-control-allow-origin", allowedOrigin);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: allowedOrigin ? 204 : 403, headers: corsHeaders });
  }
  if (!allowedOrigin && origin) {
    return Response.json({ error: "This website is not allowed to call FoodHub." }, { status: 403 });
  }

  const incomingUrl = new URL(request.url);
  const functionMarker = incomingUrl.pathname.indexOf(FUNCTION_PREFIX);
  const apiPath = functionMarker >= 0
    ? incomingUrl.pathname.slice(functionMarker + FUNCTION_PREFIX.length) || "/"
    : incomingUrl.pathname;
  const routedUrl = new URL(`${apiPath}${incomingUrl.search}`, incomingUrl.origin);
  const routedRequest = new Request(routedUrl, request);
  const db = createPostgresDatabase(Deno.env.get("SUPABASE_DB_URL"));
  const secretKeys = parseSecretKeys(Deno.env.get("SUPABASE_SECRET_KEYS"));
  const storageKey = secretKeys.foodhub_worker_storage || secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const env = {
    DB: db,
    APP_ORIGIN: allowedOrigins.join(","),
    SUPABASE_URL: Deno.env.get("SUPABASE_URL") || "",
    SUPABASE_STORAGE_BUCKET: Deno.env.get("SUPABASE_STORAGE_BUCKET") || "foodhub-private-uploads",
    SUPABASE_SERVICE_ROLE_KEY: storageKey,
  };

  try {
    const response = await routeApi(routedRequest, env);
    const headers = new Headers(response.headers);
    for (const [name, value] of corsHeaders) headers.set(name, value);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  } catch (cause) {
    console.error("FoodHub Supabase API error", cause);
    const response = Response.json({ error: "The request could not be completed." }, { status: 500 });
    const headers = new Headers(response.headers);
    for (const [name, value] of corsHeaders) headers.set(name, value);
    return new Response(response.body, { status: response.status, headers });
  } finally {
    await db.close();
  }
});

function parseSecretKeys(value: string | undefined): Record<string, string> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed as Record<string, string> : {};
  } catch {
    console.error("Supabase secret API key environment value is not valid JSON.");
    return {};
  }
}
