// Copyright © 2026 Devin B. Royal. All Rights Reserved.
// JAVA1KIND functional platform template — replace CONFIG and analyze().
const CONFIG = {
  slug: "royal-unified", name: "RoyalUnifiedPlatform",
  tagline: "One governed surface for your service estate — register services, compose cross-service workflows, and see integration health in one place.",
  status: "Functional client platform built 2026-12-12 around the documented RoyalUnifiedPlatform concept (enterprise integration and unified service platform). Historical record: limited local verification, 30/30 tests reported passing — that original source was not located in this audit, so this hosted workspace is a new implementation of the documented function, not the original codebase.",
  limitations: "Registry and analysis workspace only: it does not connect to, probe, or execute your real services, and health values are the ones you record. No deployment, customer, or production-readiness claim is made for the original project.",
  workflowTitle: "Service registry & workflow composition",
  inputLabel: "Service registry (one service per line)",
  inputHelp: "service: Billing | owner: Finance | endpoint: https://billing.example.com | auth: oauth2 | data: invoices, payments | health: ok | depends: Identity\nservice: Identity | owner: Platform | endpoint: https://id.example.com | auth: oauth2 | data: users, roles | health: ok\nworkflow: Onboard customer: Identity -> Billing",
  accent: "#d4a72c", variant: 7,
};
// Real deterministic core workflow: parse a tenant-supplied service registry,
// validate governance rules (owner, endpoint, shared auth, data domains,
// dependencies, recorded health), detect dependency cycles / unknown refs,
// compose named workflows, and compute a governance-readiness score.
// It analyses only the registry text supplied; it never probes live services.
export function analyze(input) {
  const text = String(input?.text || "").trim();
  if (text.length < 10) throw new Error("Input is too short: add at least one 'service: Name | owner: ... | endpoint: https://...' line.");
  const services = [], workflows = [], findings = [];
  const add = (level, title, detail) => findings.push({ level, title, detail });
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line || line.startsWith("#")) continue;
    if (/^workflow:/i.test(line)) {
      const rest = line.replace(/^workflow:/i, "").trim();
      const m = rest.match(/^([^:]+):\s*(.+)$/);
      if (!m) { add("error", "Malformed workflow line", line); continue; }
      const steps = m[2].split(/->|→|,/).map(x => x.trim()).filter(Boolean);
      workflows.push({ name: m[1].trim(), steps });
      continue;
    }
    if (!/^service:/i.test(line)) { add("warn", "Unrecognised line ignored", line.slice(0, 160)); continue; }
    const parts = line.split("|").map(x => x.trim());
    const name = parts[0].replace(/^service:/i, "").trim();
    if (!name) { add("error", "Service with no name", line.slice(0, 160)); continue; }
    const svc = { name, owner: "", endpoint: "", auth: "", data: [], health: "unknown", depends: [] };
    for (const part of parts.slice(1)) {
      const m = part.match(/^([a-z]+)\s*:\s*(.*)$/i); if (!m) continue;
      const k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "owner") svc.owner = v;
      else if (k === "endpoint" || k === "url") svc.endpoint = v;
      else if (k === "auth") svc.auth = v.toLowerCase();
      else if (k === "data") svc.data = v.split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
      else if (k === "health" || k === "status") svc.health = v.toLowerCase();
      else if (k === "depends" || k === "dependencies") svc.depends = v.split(",").map(x => x.trim()).filter(Boolean);
    }
    services.push(svc);
  }
  if (!services.length) throw new Error("Missing service registry: no valid 'service:' lines found. Example: service: Billing | owner: Finance | endpoint: https://billing.example.com | auth: oauth2 | data: invoices | health: ok");
  const byName = new Map();
  for (const svc of services) {
    const key = svc.name.toLowerCase();
    if (byName.has(key)) add("error", `Duplicate service name: ${svc.name}`, "Service names must be unique in a unified registry; later entry shadows the earlier one.");
    else byName.set(key, svc);
    if (!svc.owner) add("warn", `${svc.name}: no owner recorded`, "Every governed service needs an accountable owner.");
    if (!svc.endpoint) add("error", `${svc.name}: no endpoint recorded`, "A unified surface cannot route to a service with no endpoint.");
    else if (/^http:\/\//i.test(svc.endpoint)) add("error", `${svc.name}: insecure http endpoint`, svc.endpoint);
    else if (!/^https:\/\//i.test(svc.endpoint)) add("warn", `${svc.name}: endpoint is not an https URL`, svc.endpoint);
    if (!svc.auth) add("warn", `${svc.name}: no auth method recorded`, "Shared identity rules cannot be checked without an auth method.");
    if (["none", "noauth", "public"].includes(svc.auth)) add("error", `${svc.name}: unauthenticated access declared`, `auth: ${svc.auth}`);
    if (!svc.data.length) add("warn", `${svc.name}: no data domains recorded`, "Record which data this service owns so overlap can be governed.");
    if (!["ok", "healthy", "degraded", "down", "unknown"].includes(svc.health)) add("warn", `${svc.name}: unrecognised health value '${svc.health}'`, "Use ok, degraded, down, or unknown.");
    if (svc.health === "down") add("error", `${svc.name}: recorded health is DOWN`, "Health is tenant-recorded; this platform does not probe the service.");
    if (svc.health === "degraded") add("warn", `${svc.name}: recorded health is degraded`, "Health is tenant-recorded; this platform does not probe the service.");
    for (const dep of svc.depends) if (!byName.has(dep.toLowerCase()) && !services.some(x => x.name.toLowerCase() === dep.toLowerCase()))
      add("error", `${svc.name}: unknown dependency '${dep}'`, "Dependency is not in the registry — integration would stop at this boundary.");
  }
  // Shared-identity rule: more than one distinct real auth method = integration tax.
  const authMethods = [...new Set(services.map(x => x.auth).filter(a => a && !["none","noauth","public"].includes(a)))];
  if (authMethods.length > 1) add("warn", "Multiple auth methods across the estate", `${authMethods.join(", ")} — a unified platform governs identity once; consider converging on one method.`);
  // Data-domain overlap: same domain owned by 2+ services.
  const domainOwners = {};
  for (const svc of services) for (const d of svc.data) (domainOwners[d] ||= []).push(svc.name);
  for (const [d, owners] of Object.entries(domainOwners)) if (owners.length > 1)
    add("warn", `Data domain '${d}' claimed by ${owners.length} services`, owners.join(", ") + " — decide a single owner of record.");
  // Dependency cycle detection + topological order (dependencies first).
  const state = {}, order = []; let cycle = null;
  const visit = (svc, stack) => {
    const key = svc.name.toLowerCase();
    if (state[key] === 2) return; if (state[key] === 1) { cycle = [...stack, svc.name]; return; }
    state[key] = 1;
    for (const dep of svc.depends) { const d = byName.get(dep.toLowerCase()); if (d) visit(d, [...stack, svc.name]); if (cycle) return; }
    state[key] = 2; order.push(svc.name);
  };
  for (const svc of services) { visit(svc, []); if (cycle) break; }
  if (cycle) add("error", "Dependency cycle detected", cycle.join(" -> "));
  // Workflow composition validation.
  const workflowResults = workflows.map(w => {
    const unknown = w.steps.filter(st => !byName.has(st.toLowerCase()));
    const unhealthy = w.steps.map(st => byName.get(st.toLowerCase())).filter(sv => sv && ["down","degraded"].includes(sv.health)).map(sv => sv.name + " (" + sv.health + ")");
    if (w.steps.length < 2) add("warn", `Workflow '${w.name}' has fewer than 2 steps`, "A cross-service workflow should compose at least two services.");
    if (unknown.length) add("error", `Workflow '${w.name}' references unknown services`, unknown.join(", "));
    if (unhealthy.length) add("warn", `Workflow '${w.name}' passes through unhealthy services`, unhealthy.join(", "));
    return { name: w.name, steps: w.steps, unknown, unhealthy, runnableOnPaper: !unknown.length && w.steps.length >= 2 };
  });
  const healthCounts = { ok: 0, degraded: 0, down: 0, unknown: 0 };
  for (const svc of services) healthCounts[["ok","healthy"].includes(svc.health) ? "ok" : (healthCounts[svc.health] !== undefined ? svc.health : "unknown")]++;
  let score = 100;
  for (const f of findings) score -= f.level === "error" ? 12 : 5;
  score = Math.max(0, Math.min(100, score));
  const registry = services.map(sv => `${sv.name} | owner=${sv.owner||"—"} | endpoint=${sv.endpoint||"—"} | auth=${sv.auth||"—"} | data=${sv.data.join(",")||"—"} | health=${sv.health} | depends=${sv.depends.join(",")||"—"}`).join("\n");
  const output = [
    `SERVICES (${services.length})`, registry, "",
    `RECORDED HEALTH: ok=${healthCounts.ok} degraded=${healthCounts.degraded} down=${healthCounts.down} unknown=${healthCounts.unknown} (tenant-recorded, not probed)`,
    cycle ? "START ORDER: unavailable — dependency cycle" : `START ORDER (dependencies first): ${order.join(" -> ")}`,
    workflows.length ? "WORKFLOWS:\n" + workflowResults.map(w => `- ${w.name}: ${w.steps.join(" -> ")} [${w.runnableOnPaper ? "composes cleanly on paper" : "blocked: see findings"}]`).join("\n") : "WORKFLOWS: none composed yet — add a 'workflow: Name: A -> B' line.",
    `GOVERNANCE READINESS: ${score}/100`
  ].join("\n");
  return {
    summary: `${services.length} service(s), ${workflows.length} workflow(s), governance readiness ${score}/100, ${findings.filter(f=>f.level==="error").length} error(s), ${findings.filter(f=>f.level==="warn").length} warning(s).`,
    score, findings, output,
    services: services.map(({name,owner,endpoint,auth,data,health,depends}) => ({name,owner,endpoint,auth,data,health,depends})),
    workflows: workflowResults, healthCounts, startOrder: cycle ? [] : order,
  };
}
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function sha256(s) { return b64(await crypto.subtle.digest("SHA-256", enc.encode(s))); }
export async function hashPassword(pw, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return { salt: b64(salt.buffer), hash: b64(bits) };
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra } });
function cookie(req, name) { const m = (req.headers.get("Cookie") || "").match(new RegExp(name + "=([^;]+)")); return m ? decodeURIComponent(m[1]) : null; }
async function audit(db, userId, action, detail) { try { await db.prepare("INSERT INTO royal_unified_audit_log(user_id,action,detail,created_at) VALUES(?,?,?,?)").bind(userId || null, action, String(detail || "").slice(0, 500), new Date().toISOString()).run(); } catch {} }
async function currentUser(req, db) {
  const tok = cookie(req, "session"); if (!tok) return null;
  const th = await sha256(tok);
  const row = await db.prepare("SELECT u.id,u.email,u.name,s.csrf FROM royal_unified_sessions s JOIN royal_unified_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(th, new Date().toISOString()).first();
  return row || null;
}
function heroSvg() {
  const nodes=[["Identity",400,58],["Billing",668,128],["Documents",688,300],["Reporting",400,368],["Notify",116,300],["Data",132,128]];
  const spokes=nodes.map(([n,x,y],i)=>`<line x1="400" y1="210" x2="${x}" y2="${y}" stroke="${i===2?"#c0272d":"#d4a72c"}" stroke-width="2.5" opacity=".8"/><circle cx="${x}" cy="${y}" r="34" fill="#121216" stroke="#c9c9d1" stroke-width="2"/><text x="${x}" y="${y+5}" text-anchor="middle" fill="#ececf1" font-family="system-ui" font-size="13">${n}</text>`).join("");
  return `<svg viewBox="0 0 800 420" role="img" aria-label="RoyalUnifiedPlatform hub and spoke service estate artwork"><defs><radialGradient id="g" cx=".5" cy=".5" r=".8"><stop offset="0" stop-color="#2a2210"/><stop offset=".6" stop-color="#141318"/><stop offset="1" stop-color="#08080a"/></radialGradient></defs><rect width="800" height="420" fill="url(#g)"/>${spokes}<rect x="338" y="148" width="124" height="124" rx="14" transform="rotate(45 400 210)" fill="#0d0d10" stroke="#d4a72c" stroke-width="3"/><text x="400" y="204" text-anchor="middle" fill="#f5e7bd" font-family="Georgia,serif" font-size="21">ROYAL</text><text x="400" y="228" text-anchor="middle" fill="#c9c9d1" font-family="system-ui" font-size="12">UNIFIED</text><text x="48" y="52" fill="#f5e7bd" font-family="Georgia,serif" font-size="34">One governed surface</text><text x="50" y="80" fill="#c9c9d1" font-family="system-ui" font-size="16">every service, one registry</text></svg>`;
}
function page() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(CONFIG.name)} — JAVA1KIND™</title><style>
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#08080a;color:#ececf1}
a{color:#e9c766}header{display:flex;justify-content:space-between;align-items:center;padding:18px 28px;border-bottom:1px solid #2b2718}
.brand{font-weight:800;letter-spacing:.04em}.brand span{color:${CONFIG.accent}}main{max-width:1120px;margin:auto;padding:28px}
.hero{display:grid;grid-template-columns:1.05fr .95fr;gap:28px;align-items:center}.hero svg{width:100%;height:auto;border:1px solid #3a331d;border-radius:18px}
h1{font-family:Georgia,serif;font-size:clamp(34px,5vw,58px);line-height:1.05;margin:.2em 0}.tag{font-size:20px;color:#cfcfd8;line-height:1.5}
.card{background:#121216;border:1px solid #2e2a1c;border-radius:16px;padding:22px;margin:18px 0}.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}
input,textarea,select{width:100%;padding:12px;margin:7px 0 13px;background:#0b0b0e;color:#fff;border:1px solid #444;border-radius:9px}
button{background:${CONFIG.accent};color:#111;border:0;padding:12px 18px;border-radius:9px;font-weight:750;cursor:pointer}button.secondary{background:#26262e;color:#fff;border:1px solid #555}
.badge{display:inline-block;border:1px solid #c0272d;color:#ffb3b8;border-radius:999px;padding:4px 10px;font-size:13px}
pre{white-space:pre-wrap;background:#0b0b0e;padding:14px;border-radius:10px;overflow:auto}.muted{color:#aaaab5}.err{color:#ff9aa2}.ok{color:#9fe8b1}
footer{padding:28px;text-align:center;color:#999;border-top:1px solid #2b2718}@media(max-width:820px){.hero,.grid{grid-template-columns:1fr}}
</style></head><body>
<header><div class="brand">JAVA1KIND<span>™</span></div><nav><a href="#workspace">Workspace</a> · <a href="mailto:Java1kind@programmer.net">Contact</a></nav></header>
<main>
<section class="hero"><div><span class="badge">Functional client platform</span><h1>${esc(CONFIG.name)}</h1><p class="tag">${esc(CONFIG.tagline)}</p>
<p>${esc(CONFIG.status)}</p><p class="muted"><strong>Limitations:</strong> ${esc(CONFIG.limitations)}</p>
<p><a href="#workspace"><button>Open your workspace</button></a></p></div><div>${heroSvg()}</div></section>
<section id="workspace" class="grid">
<div class="card"><h2>Account</h2><div id="who" class="muted">Not signed in.</div>
<label>Name<input id="name" autocomplete="name"></label><label>Email<input id="email" type="email" autocomplete="email"></label>
<label>Password<input id="password" type="password" autocomplete="current-password"></label>
<button id="register">Create account</button> <button id="login" class="secondary">Sign in</button> <button id="logout" class="secondary">Sign out</button>
<p id="authmsg"></p></div>
<div class="card"><h2>${esc(CONFIG.workflowTitle)}</h2><label>${esc(CONFIG.inputLabel)}<textarea id="input" rows="11" placeholder="${esc(CONFIG.inputHelp)}">service: Identity | owner: Platform | endpoint: https://id.example.com | auth: oauth2 | data: users, roles | health: ok&#10;service: Billing | owner: Finance | endpoint: https://billing.example.com | auth: oauth2 | data: invoices, payments | health: ok | depends: Identity&#10;service: Documents | owner: Operations | endpoint: https://docs.example.com | auth: apikey | data: invoices | health: degraded | depends: Identity&#10;workflow: Onboard customer: Identity -&gt; Billing -&gt; Documents</textarea></label>
<button id="run">Run and save result</button><p id="runmsg"></p><pre id="result">Your result will appear here.</pre></div>
</section>
<section class="card"><h2>Saved workspace history</h2><button id="refresh" class="secondary">Refresh history</button><div id="history" class="muted">Sign in to see your saved work.</div></section>
<section class="card"><h2>Audit trail</h2><div id="audit" class="muted">Sign in to see your audit trail.</div></section>
</main><footer>Copyright © 2026 Devin B. Royal. All Rights Reserved.<br>Support: <a href="mailto:Java1kind@programmer.net">Java1kind@programmer.net</a></footer>
<script>
let csrf=null;const $=id=>document.getElementById(id);
async function api(path,opts={}){opts.headers={...(opts.headers||{}),"Content-Type":"application/json"};if(csrf&&opts.method&&opts.method!=="GET")opts.headers["X-CSRF"]=csrf;const r=await fetch(path,opts);const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||("HTTP "+r.status));return d}
function msg(id,t,ok){$(id).textContent=t;$(id).className=ok?"ok":"err"}
async function me(){try{const d=await api("/api/me");csrf=d.csrf;$("who").textContent="Signed in as "+d.user.email;await refresh()}catch{csrf=null;$("who").textContent="Not signed in."}}
async function auth(kind){try{const d=await api("/api/"+kind,{method:"POST",body:JSON.stringify({name:$("name").value,email:$("email").value,password:$("password").value})});csrf=d.csrf;msg("authmsg","Signed in as "+d.user.email,true);await me()}catch(e){msg("authmsg",e.message)}}
$("register").onclick=()=>auth("register");$("login").onclick=()=>auth("login");
$("logout").onclick=async()=>{try{await api("/api/logout",{method:"POST",body:"{}"});csrf=null;msg("authmsg","Signed out.",true);await me()}catch(e){msg("authmsg",e.message)}};
$("run").onclick=async()=>{try{const d=await api("/api/run",{method:"POST",body:JSON.stringify({text:$("input").value})});$("result").textContent=JSON.stringify(d.result,null,2);msg("runmsg","Saved to your workspace.",true);await refresh()}catch(e){msg("runmsg",e.message)}};
async function refresh(){try{const d=await api("/api/records");$("history").innerHTML=d.records.length?d.records.map(r=>"<p><strong>"+new Date(r.created_at).toLocaleString()+"</strong> — "+String(r.title).replace(/</g,"&lt;")+"</p><pre>"+String(r.result).replace(/</g,"&lt;").slice(0,1200)+"</pre>").join(""):"No saved work yet.";
const a=await api("/api/audit");$("audit").innerHTML=a.events.map(e=>"<p>"+new Date(e.created_at).toLocaleString()+" — "+String(e.action).replace(/</g,"&lt;")+"</p>").join("")||"No events yet."}catch(e){$("history").textContent=e.message}}
$("refresh").onclick=refresh;me();
</script></body></html>`;
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url), db = env.DB;
    const sec = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "X-Frame-Options": "DENY" };
    try {
      if (url.pathname === "/health") { await db.prepare("SELECT 1").first(); return json({ status: "ok", service: CONFIG.slug, platform: CONFIG.name, time: new Date().toISOString() }, 200, sec); }
      if (url.pathname === "/" && req.method === "GET") return new Response(page(), { headers: { "Content-Type": "text/html; charset=utf-8", ...sec } });
      if (!url.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404, sec);
      let body = {}; if (req.method === "POST") { const t = await req.text(); if (t.length > 200000) return json({ error: "Request too large" }, 413, sec); body = t ? JSON.parse(t) : {}; }
      if (url.pathname === "/api/register" || url.pathname === "/api/login") {
        const email = String(body.email || "").trim().toLowerCase(), pw = String(body.password || "");
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || pw.length < 10) return json({ error: "Use a valid email and a password of at least 10 characters." }, 400, sec);
        let user;
        if (url.pathname.endsWith("register")) {
          const ex = await db.prepare("SELECT id FROM royal_unified_users WHERE email=?").bind(email).first();
          if (ex) return json({ error: "Account already exists. Sign in instead." }, 409, sec);
          const { salt, hash } = await hashPassword(pw);
          const r = await db.prepare("INSERT INTO royal_unified_users(email,name,salt,pass_hash,created_at) VALUES(?,?,?,?,?)").bind(email, String(body.name || "").slice(0, 120), salt, hash, new Date().toISOString()).run();
          user = { id: r.meta.last_row_id, email };
          await audit(db, user.id, "register", email);
        } else {
          const row = await db.prepare("SELECT * FROM royal_unified_users WHERE email=?").bind(email).first();
          const recent = row ? await db.prepare("SELECT COUNT(*) c FROM royal_unified_audit_log WHERE user_id=? AND action='login_failed' AND created_at>?").bind(row.id, new Date(Date.now() - 900000).toISOString()).first() : null;
          if (recent && recent.c >= 8) return json({ error: "Too many failed sign-ins. Try again in 15 minutes." }, 429, sec);
          const ok = row && (await hashPassword(pw, row.salt)).hash === row.pass_hash;
          if (!ok) { if (row) await audit(db, row.id, "login_failed", email); return json({ error: "Invalid email or password." }, 401, sec); }
          user = { id: row.id, email: row.email };
          await audit(db, user.id, "login", email);
        }
        const token = b64(crypto.getRandomValues(new Uint8Array(32)).buffer).replaceAll("+", "-").replaceAll("/", "_");
        const csrf = b64(crypto.getRandomValues(new Uint8Array(24)).buffer).replaceAll("+", "-").replaceAll("/", "_");
        await db.prepare("INSERT INTO royal_unified_sessions(user_id,token_hash,csrf,expires_at,created_at) VALUES(?,?,?,?,?)").bind(user.id, await sha256(token), csrf, new Date(Date.now() + 7 * 864e5).toISOString(), new Date().toISOString()).run();
        return json({ user, csrf }, 200, { ...sec, "Set-Cookie": `session=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800` });
      }
      const user = await currentUser(req, db);
      if (!user) return json({ error: "Sign in required." }, 401, sec);
      if (req.method === "POST" && req.headers.get("X-CSRF") !== user.csrf) return json({ error: "CSRF check failed. Refresh and sign in again." }, 403, sec);
      if (url.pathname === "/api/me") return json({ user: { id: user.id, email: user.email, name: user.name }, csrf: user.csrf }, 200, sec);
      if (url.pathname === "/api/logout") { await db.prepare("DELETE FROM royal_unified_sessions WHERE token_hash=?").bind(await sha256(cookie(req, "session"))).run(); await audit(db, user.id, "logout", ""); return json({ ok: true }, 200, { ...sec, "Set-Cookie": "session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0" }); }
      if (url.pathname === "/api/records" && req.method === "GET") {
        const r = await db.prepare("SELECT id,title,input,result,created_at FROM royal_unified_records WHERE user_id=? ORDER BY id DESC LIMIT 50").bind(user.id).all();
        return json({ records: r.results }, 200, sec);
      }
      if (url.pathname === "/api/records" && req.method === "POST") {
        const title = String(body.title || "Registry snapshot").slice(0, 160);
        const r = await db.prepare("INSERT INTO royal_unified_records(user_id,title,input,result,created_at) VALUES(?,?,?,?,?)").bind(user.id, title, JSON.stringify(body.input ?? {}).slice(0, 50000), JSON.stringify(body.result ?? {}).slice(0, 100000), new Date().toISOString()).run();
        await audit(db, user.id, "record_saved", title);
        return json({ id: r.meta.last_row_id, ok: true }, 200, sec);
      }
      if (url.pathname === "/api/run" && req.method === "POST") {
        const result = analyze(body);
        const title = result.summary.slice(0, 160);
        const r = await db.prepare("INSERT INTO royal_unified_records(user_id,title,input,result,created_at) VALUES(?,?,?,?,?)").bind(user.id, title, JSON.stringify(body).slice(0, 50000), JSON.stringify(result).slice(0, 100000), new Date().toISOString()).run();
        await audit(db, user.id, "workflow_run", title);
        return json({ id: r.meta.last_row_id, result }, 200, sec);
      }
      if (url.pathname === "/api/audit") {
        const r = await db.prepare("SELECT action,detail,created_at FROM royal_unified_audit_log WHERE user_id=? ORDER BY id DESC LIMIT 50").bind(user.id).all();
        return json({ events: r.results }, 200, sec);
      }
      return json({ error: "Not found" }, 404, sec);
    } catch (e) {
      const status = /too short|invalid|required|missing/i.test(e.message) ? 400 : 500;
      return json({ error: status === 400 ? e.message : "Server error. Your saved work was not changed." }, status, sec);
    }
  }
};
// Copyright © 2026 Devin B. Royal. All Rights Reserved.
