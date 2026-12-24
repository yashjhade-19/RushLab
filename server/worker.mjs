// Hosted behind Sites authentication. Never expose this handler directly to the internet.
const html = "__RUSHLAB_HTML__";
const limit = 1000000;
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });

async function workspace(request, db) {
  const user = request.headers.get("oai-authenticated-user-id");
  if (!user) return reply({ error: "Sign in to access a workspace." }, 401);
  if (request.method === "GET") {
    const row = await db
      .prepare(
        "SELECT display_name, revision, payload FROM workspaces WHERE owner=?",
      )
      .bind(user)
      .first();
    return reply(
      row
        ? {
            name: row.display_name,
            revision: row.revision,
            data: JSON.parse(row.payload),
          }
        : { name: null },
    );
  }
  if (!["POST", "PUT"].includes(request.method))
    return reply({ error: "Method not allowed" }, 405);
  if (
    request.headers.get("Origin") !== new URL(request.url).origin ||
    request.headers.get("Content-Type") !== "application/json" ||
    request.headers.get("X-RushLab") !== "workspace"
  )
    return reply({ error: "Invalid request origin or format." }, 403);
  if (Number(request.headers.get("Content-Length")) > limit)
    return reply({ error: "Workspace exceeds 1 MB." }, 413);
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: "Missing workspace data." }, 400);
  const decoder = new TextDecoder();
  let size = 0,
    raw = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return reply({ error: "Workspace exceeds 1 MB." }, 413);
    }
    raw += decoder.decode(value, { stream: true });
  }
  let body;
  try {
    body = JSON.parse(raw + decoder.decode());
  } catch {
    return reply({ error: "Invalid workspace data." }, 400);
  }
  const revision = crypto.randomUUID();
  if (request.method === "POST") {
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 32 || /[\x00-\x1f]/.test(name))
      return reply({ error: "Enter a display name." }, 400);
    const result = await db
      .prepare(
        "INSERT INTO workspaces(owner,display_name,revision) VALUES (?,?,?) ON CONFLICT(owner) DO NOTHING",
      )
      .bind(user, name, revision)
      .run();
    return result.meta.changes
      ? reply({ name, data: {}, revision }, 201)
      : reply({ error: "Already registered." }, 409);
  }
  if (
    typeof body?.revision !== "string" ||
    !body.data ||
    typeof body.data !== "object" ||
    Array.isArray(body.data) ||
    !Object.keys(body.data).every((k) =>
      /^rushlab\.(v2$|v3\.|scores\.|prices\.|history\.)/.test(k),
    )
  )
    return reply({ error: "Invalid workspace." }, 400);
  // An opaque revision prevents overwriting newer changes or another session's data.
  const r = await db
    .prepare(
      "UPDATE workspaces SET payload=?, revision=? WHERE owner=? AND revision=?",
    )
    .bind(JSON.stringify(body.data), revision, user, body.revision)
    .run();
  return r.meta.changes === 1
    ? reply({ revision })
    : reply({ error: "Workspace changed." }, 409);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/workspace") {
      try {
        return await workspace(request, env.DB);
      } catch {
        return reply({ error: "Workspace is temporarily unavailable." }, 503);
      }
    }
    if (url.pathname !== "/" && url.pathname !== "/index.html")
      return new Response("Not found", { status: 404 });
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};
