// Supports RushLab email/password sessions and the existing hosted identity while migrating.
const html = "__RUSHLAB_HTML__";
const limit = 1000000;
const sessionSeconds = 60 * 60 * 24 * 30;
const reply = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    ...headers,
  } });
const sameOrigin = (request) => request.headers.get("Origin") === new URL(request.url).origin;
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
async function digest(value) {
  return b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:unb64(salt),iterations:600000},key,256));
}
function cookie(request, name) {
  return (request.headers.get("Cookie") || "").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1);
}
async function currentUser(request, db) {
  const legacy = request.headers.get("oai-authenticated-user-id");
  if (legacy) return { id: legacy };
  const token = cookie(request, "rushlab_session");
  if (!token) return null;
  const row = await db.prepare("SELECT a.id,a.username,a.email FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at > ?")
    .bind(await digest(token), Date.now()).first();
  return row || null;
}
function checkPost(request) {
  return sameOrigin(request) && request.headers.get("Content-Type")?.startsWith("application/json");
}
async function auth(request, db, action) {
  if (request.method === "GET" && action === "me") {
    const user = await currentUser(request, db);
    return user ? reply({name:user.username,email:user.email}) : reply({error:"Not signed in."},401);
  }
  if (request.method !== "POST" || !checkPost(request)) return reply({error:"Invalid request."},403);
  let body;
  try { body = await request.json(); } catch { return reply({error:"Invalid request."},400); }
  if (action === "logout") {
    const token = cookie(request,"rushlab_session");
    if (token) await db.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(token)).run();
    return reply({ok:true},200,{"Set-Cookie":"rushlab_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128)
    return reply({error:"Enter a valid email and a password between 12 and 128 characters."},400);
  let account;
  if (action === "register") {
    const username = typeof body.username === "string" ? body.username.trim() : "";
    if (username.length < 2 || username.length > 32 || /[\x00-\x1f]/.test(username))
      return reply({error:"Username must be 2–32 characters."},400);
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const id = crypto.randomUUID();
    try {
      await db.prepare("INSERT INTO accounts(id,username,email,password_hash,password_salt,created_at) VALUES (?,?,?,?,?,?)")
        .bind(id,username,email,await passwordHash(password,salt),salt,Date.now()).run();
    } catch { return reply({error:"An account with that email may already exist."},409); }
    account = {id,username,email};
  } else if (action === "login") {
    const row = await db.prepare("SELECT id,username,email,password_hash,password_salt FROM accounts WHERE email=?").bind(email).first();
    if (!row || await passwordHash(password,row.password_salt) !== row.password_hash)
      return reply({error:"Email or password is incorrect."},401);
    account = row;
  } else return reply({error:"Not found."},404);
  const token = b64(crypto.getRandomValues(new Uint8Array(32))).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
  await db.prepare("INSERT INTO sessions(token_hash,account_id,expires_at) VALUES (?,?,?)")
    .bind(await digest(token),account.id,Date.now()+sessionSeconds*1000).run();
  return reply({name:account.username,email:account.email},200,{"Set-Cookie":`rushlab_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${sessionSeconds}`});
}
async function workspace(request, db) {
  const user = await currentUser(request, db);
  if (!user) return reply({ error: "Sign in to access a workspace." }, 401);
  if (request.method === "GET") {
    const row = await db.prepare("SELECT display_name, revision, payload FROM workspaces WHERE owner=?").bind(user.id).first();
    return reply(row ? { name: row.display_name, revision: row.revision, data: JSON.parse(row.payload) } : { name: user.username || null });
  }
  if (!["POST", "PUT"].includes(request.method)) return reply({ error: "Method not allowed" }, 405);
  if (!checkPost(request) || request.headers.get("X-RushLab") !== "workspace") return reply({ error: "Invalid request origin or format." }, 403);
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: "Missing workspace data." }, 400);
  const decoder = new TextDecoder(); let size=0, raw="";
  for (;;) { const {done,value}=await reader.read(); if(done) break; size+=value.byteLength; if(size>limit){await reader.cancel();return reply({error:"Workspace exceeds 1 MB."},413);} raw+=decoder.decode(value,{stream:true}); }
  let body; try { body=JSON.parse(raw+decoder.decode()); } catch { return reply({error:"Invalid workspace data."},400); }
  const revision=crypto.randomUUID();
  if(request.method==="POST"){
    const name=typeof body?.name==="string"?body.name.trim():"";
    if(!name||name.length>32||/[\x00-\x1f]/.test(name)) return reply({error:"Enter a display name."},400);
    const result=await db.prepare("INSERT INTO workspaces(owner,display_name,revision) VALUES (?,?,?) ON CONFLICT(owner) DO NOTHING").bind(user.id,name,revision).run();
    return result.meta.changes?reply({name,data:{},revision},201):reply({error:"Already registered."},409);
  }
  if(typeof body?.revision!=="string"||!body.data||typeof body.data!=="object"||Array.isArray(body.data)||!Object.keys(body.data).every(k=>/^rushlab\.(v2$|v3\.|scores\.|prices\.|history\.)/.test(k))) return reply({error:"Invalid workspace."},400);
  const r=await db.prepare("UPDATE workspaces SET payload=?,revision=? WHERE owner=? AND revision=?").bind(JSON.stringify(body.data),revision,user.id,body.revision).run();
  return r.meta.changes===1?reply({revision}):reply({error:"Workspace changed."},409);
}
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(url.pathname.startsWith("/api/auth/")) {
      try { return await auth(request,env.DB,url.pathname.slice("/api/auth/".length)); }
      catch { return reply({error:"Authentication is temporarily unavailable."},503); }
    }
    if(url.pathname==="/api/workspace") { try { return await workspace(request,env.DB); } catch { return reply({error:"Workspace is temporarily unavailable."},503); } }
    if(url.pathname!=="/"&&url.pathname!=="/index.html") return new Response("Not found",{status:404});
    return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8","Referrer-Policy":"no-referrer","Cache-Control":"no-cache","X-Content-Type-Options":"nosniff"}});
  },
};
