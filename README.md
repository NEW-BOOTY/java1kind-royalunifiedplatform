# RoyalUnifiedPlatform

Created by Devin B. Royal

Copyright © 2026 Devin B. Royal. All Rights Reserved.

## Proprietary source snapshot

This repository contains proprietary JAVA1KIND™ source code created by Devin B. Royal. Publication of this source does not grant a licence to use, copy, modify, distribute, or create derivative works, except where a separate licence file in this repository expressly grants those rights.

Repository visibility at publication: **public**.

### Included source components

- `.` — source component `functional-platforms-20261212/projects/royal-unified` (8 files)

Runtime state, credentials, private keys, environment files, dependency directories, databases, logs, backups, and generated build caches were excluded from this snapshot.

---

## Project README

# RoyalUnifiedPlatform — Functional Client Platform
Copyright © 2026 Devin B. Royal. All Rights Reserved.

Live: https://royal-unified.java1kind.xyz/

One governed surface for a service estate: each client registers their services
(owner, endpoint, auth, data domains, recorded health, dependencies), composes
cross-service workflows, and gets deterministic governance analysis — duplicate/
unknown services, insecure or unauthenticated endpoints, multiple auth methods,
data-domain overlap, dependency cycles, start order, workflow blockers, and a
governance-readiness score. Health values are tenant-recorded; the platform
does not probe or execute real services.

Status, truthfully: built 2026-12-12 around the documented RoyalUnifiedPlatform
concept (enterprise integration and unified service platform; historical record:
limited local verification, 30/30 tests reported). The original source was not
located in audit (see AUDIT.md); this is a new implementation of the documented
function, not the original codebase.

## Run locally (no Docker required)
```bash
node tests.mjs          # plain-node test suite
./start.sh              # npx wrangler dev with local D1
```
Docker is optional and not required.

## Architecture
Cloudflare Worker (`worker.js`, single module) + D1. Production shares the
`j1k-ai-bridge` D1 (free-tier 10-database cap, error 7406) with all tables
prefixed `royal_unified_`; local dev uses the same prefixed schema. PBKDF2 password hashing,
hashed session tokens, HttpOnly Secure SameSite=Lax cookie, CSRF header on
mutations, login throttling, tenant isolation by user_id on every query.
API: GET /health, POST /api/register|login|logout, GET /api/me,
GET/POST /api/records, POST /api/run, GET /api/audit.
Contact: Java1kind@programmer.net

Copyright © 2026 Devin B. Royal. All Rights Reserved.

---

Created by Devin B. Royal

Copyright © 2026 Devin B. Royal. All Rights Reserved.
