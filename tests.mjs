// Copyright © 2026 Devin B. Royal. All Rights Reserved.
import { analyze, hashPassword } from "./worker.js";
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log("PASS", name); } else { fail++; console.log("FAIL", name); } };
const throws = (name, fn, re) => { try { fn(); ok(name, false); } catch (e) { ok(name, re.test(e.message)); } };

const good = analyze({ text: [
 "service: Identity | owner: Platform | endpoint: https://id.example.com | auth: oauth2 | data: users, roles | health: ok",
 "service: Billing | owner: Finance | endpoint: https://billing.example.com | auth: oauth2 | data: invoices | health: ok | depends: Identity",
 "workflow: Onboard: Identity -> Billing"].join("\n") });
ok("clean registry scores 100", good.score === 100 && good.findings.length === 0);
ok("start order dependencies first", good.startOrder.join(",") === "Identity,Billing");
ok("workflow composes", good.workflows[0].runnableOnPaper === true);
ok("health counts", good.healthCounts.ok === 2);

const messy = analyze({ text: [
 "service: Billing | endpoint: http://billing.example.com | auth: none | data: invoices | health: down | depends: Ghost",
 "service: Docs | owner: Ops | endpoint: https://docs.example.com | auth: apikey | data: invoices | health: degraded",
 "workflow: Pay: Billing -> Missing"].join("\n") });
ok("errors detected (http, noauth, down, unknown dep/workflow)", messy.findings.filter(f=>f.level==="error").length >= 5);
ok("data overlap warned", messy.findings.some(f=>/Data domain 'invoices'/.test(f.title)));
ok("score penalised", messy.score < 60);
ok("workflow blocked", messy.workflows[0].runnableOnPaper === false && messy.workflows[0].unknown.includes("Missing"));

const cycle = analyze({ text: [
 "service: A | owner: X | endpoint: https://a.example.com | auth: oauth2 | data: a | health: ok | depends: B",
 "service: B | owner: X | endpoint: https://b.example.com | auth: oauth2 | data: b | health: ok | depends: A"].join("\n") });
ok("cycle detected", cycle.findings.some(f=>/cycle/i.test(f.title)) && cycle.startOrder.length === 0);

const dup = analyze({ text: "service: A | owner: X | endpoint: https://a.example.com | auth: oauth2 | data: a | health: ok\nservice: a | owner: Y | endpoint: https://a2.example.com | auth: oauth2 | data: b | health: ok" });
ok("duplicate name error", dup.findings.some(f=>/Duplicate/.test(f.title)));

throws("empty input throws", () => analyze({ text: "" }), /too short/i);
throws("no service lines throws", () => analyze({ text: "hello world this is not a registry at all" }), /Missing service registry/);
throws("null input throws", () => analyze(null), /too short/i);

const h1 = await hashPassword("correct horse battery");
const h2 = await hashPassword("correct horse battery", h1.salt);
const h3 = await hashPassword("wrong password here", h1.salt);
ok("pbkdf2 deterministic with salt", h1.hash === h2.hash);
ok("pbkdf2 rejects wrong password", h1.hash !== h3.hash);
ok("salt is random per hash", (await hashPassword("correct horse battery")).salt !== h1.salt);

// Tenant isolation logic: records queries in worker.js are scoped by user_id.
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("./worker.js", import.meta.url), "utf8");
ok("records query tenant-scoped", /FROM (royal_unified_)?records WHERE user_id=\?/.test(src));
ok("audit query tenant-scoped", /FROM (royal_unified_)?audit_log WHERE user_id=\?/.test(src));
ok("no unscoped records select", !/SELECT[^"]*FROM (royal_unified_)?records(?! WHERE user_id)/.test(src));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
// Copyright © 2026 Devin B. Royal. All Rights Reserved.
