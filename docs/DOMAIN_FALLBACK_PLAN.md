# Trio: Domain Fallback Plan

**Date:** Dec 18, 2026

**Status (updated Dec 19, 2026):** the public entry is `https://trio-ultron.vercel.app` - Vercel serves the frontend and proxies `/api/*` to the VPS through the Quick Tunnel. The team domain `trio-icpc.cloud-ip.cc` resolves to AAAA only and reaches the VPS directly over IPv6; its IPv4 80/443 remain blocked at the provider/NAT layer. VPS hardening, GHCR image deployment, migrations, catalogue import, and the ClouDNS DNS-01 certificate are complete.

### Update - Dec 19, 2026

- The provider NAT forwards only the SSH port on IPv4, so direct IPv4 ingress to 80/443 cannot be achieved from the team side. The domain's A record was removed and an AAAA record added, so IPv6 clients reach Nginx directly (verified from an external reader service).
- Vercel's rewrite egress is IPv4-only (proven with an AAAA-only probe returning `DNS_HOSTNAME_EMPTY`), so the Vercel API proxy targets the Quick Tunnel instead of the domain.
- The Vercel frontend is required because the session cookie is `SameSite=Strict`: the frontend and API must share one origin, so Vercel proxies `/api/*`.
- `FRONTEND_ORIGIN` on the VPS is `https://trio-ultron.vercel.app`.
- If the `cloudflared` container is recreated, its hostname changes and the proxy target in `vercel.json` must be updated.

### Tunnel monitor - Dec 19, 2026

- `/opt/trio/scripts/check-tunnel.sh` runs every 5 minutes from the `trio` user's crontab (`*/5 * * * * /opt/trio/scripts/check-tunnel.sh >/dev/null 2>&1`). It checks that the `cloudflared` container is running and that `https://127.0.0.1/api/v1/health` returns 200.
- On a failure it writes a timestamped line to `/opt/trio/logs/tunnel-monitor.log`, restarts only the tunnel container, and greps its recent logs for the trycloudflare hostname. A changed hostname is saved in `/opt/trio/logs/current-tunnel-url.txt` with a `NOTICE` line.
- If the log reports a new URL: edit the `/api/:path*` destination in `vercel.json`, commit, push, and let Vercel redeploy. This stays manual on purpose; the monitor never updates Vercel.
- The monitor needs Docker access for the `trio` user. It was granted on Dec 19, 2026 (`sudo usermod -aG docker trio`) and verified; without it the monitor could detect and log failures but not restart the tunnel.
- This is a stopgap for the ephemeral Quick Tunnel hostname, not a fix for the provider-blocked IPv4 ingress.

## 1. Goal

Replace the dependency on the pending gen.xyz registration with a public HTTPS URL for the existing Judge Hackathon VPS, without moving the backend, changing the database, or weakening the current session security.

The URL is needed through judging on Dec 22; the VPS and its data are deleted on Dec 23, 2026.

## 2. Recommendation

Use **ClouDNS Premium + the existing VPS** as the primary solution:

```text
Browser
   │ HTTPS: https://trio-icpc.cloud-ip.cc
   ▼
Nginx on the team VPS (ports 80 and 443)
   ├── React static build
   └── /api/* → Express → PostgreSQL
```

- Use the hackathon's existing six-month ClouDNS Premium account; no new DNS provider account is needed.
- Create a **Free Zone** inside that account and choose an available hostname from ClouDNS's provided domain suffixes. A separately registered domain is not required for this fallback.
- Point its A record explicitly at the VPS public IPv4 address.
- Issue a free Let's Encrypt certificate using HTTP-01.
- Keep the frontend and API on the same origin, so the existing host-only `HttpOnly; Secure; SameSite=Strict` cookie and CSRF checks remain unchanged.
- When gen.xyz becomes active, manage its Master Zone in the same ClouDNS account and migrate the canonical URL without changing the application architecture.

Use **DuckDNS** as the first fallback and **sslip.io** as the second fallback. Use a **Cloudflare Quick Tunnel** only as an emergency demo URL. Vercel remains optional for the frontend, but is not necessary for this deployment.

## Implementation Record — Dec 17–18, 2026

### DNS completed — Dec 17

1. The owner used the existing hackathon-sponsored six-month **ClouDNS Premium** account; no additional DNS provider account was created.
2. The owner created a **Free Zone** with the public hostname **`trio-icpc.cloud-ip.cc`**.
3. The owner added the zone-root **A record** with the host left empty, a **one-hour TTL**, and the VPS public IPv4 address as its target. The second, IPv6 SSH address was not used and no AAAA record was added as part of this setup.
4. The agent queried `trio-icpc.cloud-ip.cc` through public resolver `1.1.1.1`; it returned the intended VPS A record with a **3600-second TTL**.
5. The agent tested public TCP connectivity from the developer machine; both **port 80** and **port 443** returned reachable.

The VPS IPv4 address is intentionally not repeated in this committed document: it remains in the local-only `HANDOFF_FOR_EXTERNAL_AI.md`, following the repository rule for server addresses. Its appearance in public DNS is expected and does not make it a credential.

### VPS hardening and deployment completed — Dec 18

1. Created the non-root **`trio`** sudo user with the existing team SSH key, proved a fresh key-based SSH session and `sudo`, and only then disabled root and password SSH login and reloaded sshd. The original session was preserved during the change, so no reboot or recovery access was needed.
2. Enabled **UFW** with IPv4/IPv6 rules for the organizer-approved external SSH port, internal `22/tcp`, `80/tcp`, and `443/tcp`. The provider forwards the approved external SSH port to sshd on internal 22, which is why both SSH rules are required; direct public 22 timed out. PostgreSQL and Express remain private to the Compose network.
3. Added a persistent **2 GB `/swapfile`** and installed/enabled Ubuntu's **`docker.io`** and **`docker-compose-v2`** packages. Docker is enabled for startup; no application image was built on the VPS or developer machine.
4. Created **`/opt/trio`**, copied `docker-compose.yml` and `docker-compose.prod.yml`, and created the VPS-only `.env` with a generated PostgreSQL password and Codeforces verification problem **4A**. No environment file, password, server address, SSH port, or key was committed.
5. Pulled the PostgreSQL, Certbot, and GHCR server/client images published by GitHub Actions. Started PostgreSQL and applied all Prisma migrations with `prisma migrate deploy` before starting the application.
6. Issued a Let's Encrypt certificate for **`trio-icpc.cloud-ip.cc`** using a manual Certbot **DNS-01** challenge and the ClouDNS `_acme-challenge` TXT record. DNS-01 was necessary because public port 80 returned a provider-generated 404 instead of reaching the VPS. The certificate expires **Mar 18, 2027**, after this temporary VPS is wiped.
7. Started `trio-postgres-1`, `trio-server-1`, and `trio-client-1`; PostgreSQL and Express became healthy and Nginx served the local HTTPS endpoint. Local `GET /api/v1/health` returned **200** with `{ "data": { "status": "ok" } }`.
8. Rechecked direct public ingress: port 80 returned the same external 404 and port 443 did not complete a TLS handshake with this VPS. Kept UFW and the containers unchanged rather than repeatedly rebooting or reissuing the certificate.
9. Started the **`trio-cloudflared`** container against the Nginx HTTP listener, changed the VPS-only `FRONTEND_ORIGIN` to the generated Quick Tunnel origin, and recreated Express. The active public URL is **https://family-duke-posted-overcome.trycloudflare.com**. The tunnel and other containers must stay running; recreating a Quick Tunnel can change the hostname and requires the same origin update.
10. Browser production checks passed the landing page, `/register` deep link, register → login → authenticated Dashboard reload → logout, and same-origin API requests. Logout returned 200 through the CSRF-protected mutation, and no session token appeared in `localStorage`.
11. Ran the deliberate catalogue import inside the deployed server container. Problem Hub then returned **11,598 problems across 967 pages**, loaded all tags, and returned 200 for its problem list, tags, and recommendations requests. Recommendations were empty for the new smoke account because it had not yet verified/synced a Codeforces handle.

### Production Docker and CI prepared — Dec 17

- `server/Dockerfile` builds the Prisma client and TypeScript server, then retains the production dependencies, migrations, source needed by Prisma/catalogue commands, and compiled server.
- `client/Dockerfile` builds React and packages the static files with Nginx; `client/nginx.conf` defines the same-origin `/api/` proxy, SPA fallback, security headers, HTTPS redirect, and HSTS for `trio-icpc.cloud-ip.cc`.
- `docker-compose.prod.yml` overrides the existing base Compose file for production. It adds Express, Nginx, and one-shot Certbot services; keeps PostgreSQL and Express off public host ports; limits PostgreSQL memory and all container logs; and stores certificate data in named volumes.
- `.dockerignore` keeps dependencies, build output, environment files, documentation, and local handoff material out of build contexts.
- `.github/workflows/ci.yml` retains the existing checks, then builds both images on every push/pull request. Pushes to `main` also publish `latest` and commit-SHA tags to GitHub Container Registry (GHCR); pull-request images are built but not published.
- `prisma` and `tsx` moved from server development dependencies to production dependencies so the same image can run deliberate migrations and the existing catalogue-import command. No package or runtime service was added.
- GitHub Actions run [`50103343815`](https://github.com/abdrahman-dev/trio-ultron/actions/runs/50103343815) completed successfully on commit `79279aa`: the existing `check` job and both `Build and publish client image` / `Build and publish server image` jobs passed.
- GHCR has `ghcr.io/abdrahman-dev/trio-server` and `ghcr.io/abdrahman-dev/trio-client`, tagged with `latest` and the full commit SHA. No Docker build ran on the developer machine or VPS; the published images were pulled and deployed on the VPS on Dec 18.

### Current limitations and remaining production checks

- Direct ClouDNS ingress remains blocked at the provider/NAT layer even though its certificate and local Nginx HTTPS endpoint are valid. The Quick Tunnel is therefore the submitted public path for now, not proof that direct ports 80/443 were fixed.
- The manual DNS-01 certificate has no authentication hook, so the original webroot autorenewal plan is not reliable without restoring direct port 80 or adding a ClouDNS DNS hook. Its Mar 18, 2027 expiry is safely after the Dec 23 VPS wipe.
- Public Codeforces handle verification/sync, coaching, and Team Builder smoke checks remain; their implementation was already browser-tested locally.
- Repeated Helmet/Nginx security headers are harmless. No application code, dependency, schema, or infrastructure file changed during this deployment.

## 3. Options Compared

| Option | Setup and HTTPS | Fit with the current VPS and sessions | Main limitation | Decision |
|---|---|---|---|---|
| **ClouDNS Premium** | Existing hackathon account; Free Zone supplies a hostname without a registered domain; normal A record and Let's Encrypt HTTP-01 | Excellent: one stable public name for Nginx, React, and Express; no application architecture change | Exact free hostname depends on the suffixes and names available in the account | **Primary** |
| **DuckDNS** | Free account and hostname; explicit IPv4/IPv6 updates; Let's Encrypt HTTP-01 works normally | Excellent technically: the same Nginx single-origin deployment works | Requires another account and a token if the record is updated through its API | **First fallback** |
| **sslip.io / nip.io** | No account or DNS registration; the hostname encodes the VPS IP; HTTP-01 is supported | Excellent technically: the same Nginx single-origin deployment works | URL contains the public IP and is less readable; shared-domain certificate rate limits are possible | **Second fallback** |
| **Vercel frontend + VPS API** | Vercel supplies the frontend deployment and `vercel.app` HTTPS URL; an external rewrite proxies `/api/*` to the VPS | Good only with a same-origin rewrite; the backend still needs its own stable HTTPS hostname | Adds another proxy and another platform; direct browser calls from `vercel.app` to a separate API domain would be cross-site for the Strict cookie | **Optional, not required** |
| **Cloudflare Quick Tunnel** | No account or DNS record; `cloudflared` exposes the local Nginx service through a temporary `trycloudflare.com` HTTPS URL | Very good for an emergency because the whole single-origin app passes through one tunnel | Random hostname changes when recreated, no uptime guarantee, process must stay alive; intended for testing rather than production | **Emergency demo only** |
| **Wait for gen.xyz** | Best long-term branding once registration and DNS finish | Same intended architecture and can use the same ClouDNS account | Registration response time is outside the team's control and currently blocks TLS evidence | **Keep in parallel, do not wait** |

### Why ClouDNS Premium is the best primary choice here

1. The team already has the hackathon-sponsored account for six months, so there is no new registration or credential to manage.
2. Its **Free Zone** provides a manageable hostname from ClouDNS's available domains even before gen.xyz is registered.
3. It removes the gen.xyz wait without moving Express, PostgreSQL, background sync jobs, or the Codeforces pacing queue.
4. A standard A record and HTTP-01 are sufficient; no DNS-01 automation, wildcard certificate, or new runtime dependency is needed.
5. The same account can manage the eventual gen.xyz Master Zone, making the later migration a DNS/configuration change rather than another provider move.
6. The VPS IP is expected to remain fixed for this short event, so no periodic dynamic-IP updater is required.

Premium features such as DNS failover and DNSSEC are available but are not required for this fallback and should not expand the sprint scope.

## 4. Execution Plan

### Step 1 — Create and configure the ClouDNS hostname (owner action — completed)

1. Sign in to the existing ClouDNS account.
2. In **DNS Hosting**, choose **Create Zone → Free zone**.
3. Enter an available presentation-friendly name and choose one of the offered ClouDNS domain suffixes. Do not assume a particular name or suffix is available before checking the account.
4. Create the zone, then add an **A record** for the zone root (`@`, or the blank host shown by the control panel) pointing explicitly to the VPS public IPv4 address. Start with the normal one-hour TTL unless the account offers a shorter useful value.
5. Add AAAA only if the VPS has a working public IPv6 address and Nginx is reachable over it. Do not publish an untested AAAA record.
6. No API credentials are needed for a one-time manual record. If the ClouDNS API is used later, keep its credentials locally as secrets and never commit them.
7. Do not configure periodic Dynamic DNS updates for this fixed-IP, one-week VPS unless its address actually changes.

### Step 2 — Verify DNS before requesting a certificate (initial public checks completed)

1. Query the new hostname from the developer machine through public resolver `1.1.1.1` (done); repeat the lookup from the VPS when SSH deployment starts.
2. Confirm the returned IPv4 address is exactly the VPS public address (done). No AAAA record was added in this setup; check for any unexpected AAAA answer again before certificate issuance.
3. Confirm public TCP access to ports 80 and 443 (done).
4. Do not continue to certificate issuance while DNS returns another address or the VPS firewall blocks port 80.

There is no need to wait an arbitrary 24–48 hours. Continue when authoritative/public resolver checks return the intended record consistently.

### Step 3 — Prepare the single-origin VPS deployment

This is deployment work, not a change to the application architecture:

1. Complete the documented SSH hardening while preserving the existing root session until the non-root sudo session is proven.
2. Add the planned 2 GB swap and default-deny firewall; allow the organizer-assigned external SSH port, internal 22/tcp (the provider's forwarding target), 80, and 443. Do not expose PostgreSQL or Express.
3. Run PostgreSQL, Express, and Nginx with Docker Compose. Do not publish PostgreSQL or Express directly to the internet.
4. Let GitHub Actions build `ghcr.io/abdrahman-dev/trio-server` and `ghcr.io/abdrahman-dev/trio-client` after the checks pass. Make both GHCR packages public after their first publication, or authenticate the VPS with a locally stored read-only registry credential; never commit that credential.
5. Copy `docker-compose.yml`, `docker-compose.prod.yml`, and the production `.env` to the VPS. Set `FRONTEND_ORIGIN=https://trio-icpc.cloud-ip.cc`, use the Compose service name `postgres` as the database host in `DATABASE_URL` (not `localhost`), and retain `TRUST_PROXY_HOPS=1` as supplied by the production override.
6. Pull the published images, start PostgreSQL, and apply migrations deliberately before starting the application:

   ```sh
   docker compose -f docker-compose.yml -f docker-compose.prod.yml pull postgres server client
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d postgres
   docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm --no-deps server npm exec --workspace server -- prisma migrate deploy
   ```

7. Issue the initial certificate as described below, then start Express and Nginx. Do not start `client` before its certificate files exist.

No serverless migration, managed database, new runtime dependency, or second public API origin is introduced. There is no automatic VPS deployment from CI: after verifying an Actions run, the operator pulls its published images and runs Compose deliberately.

### Step 4 — Issue and verify TLS

**Actual Dec 18 deployment:** manual **DNS-01** replaced standalone HTTP-01 because the provider returned its own 404 on public port 80. The operator added the requested `_acme-challenge` TXT value in ClouDNS, completed issuance, and verified the local Nginx certificate/health endpoint. The public TXT record is not a credential.

The standalone HTTP-01 commands below remain the normal path once direct port 80 reaches the VPS:

1. Before starting Nginx, use the prepared Certbot container in standalone mode to issue the initial certificate through HTTP-01. Replace the email placeholder with the owner's email:

   ```sh
   docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile tls run --rm --no-deps --service-ports certbot certonly --standalone --non-interactive --agree-tos --no-eff-email --email <OWNER_EMAIL> -d trio-icpc.cloud-ip.cc
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d server client
   ```

   `--service-ports` publishes Certbot's temporary port 80 listener. Nginx is not running yet, so there is no port conflict and no bootstrap certificate needs to be committed.
2. If troubleshooting causes repeated attempts, avoid needless reinstallation/reissuance; use the Let's Encrypt staging environment where appropriate to avoid rate limits.
3. Confirm the certificate hostname, issuer, validity, and external HTTPS connection.
4. The prepared Nginx configuration enables HTTP → HTTPS redirect while keeping the ACME challenge available on port 80. Verify both the redirect and a deep client route.
5. Verify that HTTPS responses contain exactly:

   ```text
   Strict-Transport-Security: max-age=31536000; includeSubDomains
   ```

   Do not add `preload`.
6. Configure a twice-daily host cron or systemd timer to renew through the running Nginx webroot and reload Nginx afterward:

   ```sh
   docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile tls run --rm --no-deps certbot renew --webroot --webroot-path /var/www/certbot --quiet
   docker compose -f docker-compose.yml -f docker-compose.prod.yml kill --signal HUP client
   ```

   Do not use `--service-ports` for webroot renewal; Nginx already owns port 80. Run Certbot's dry-run renewal check as deployment evidence when direct ingress works. The current manual DNS-01 certificate instead needs a ClouDNS authentication hook for unattended renewal; without that hook, webroot autorenewal is not considered functional. Its 90-day lifetime covers judging and the Dec 23 VPS wipe, so this limitation does not block the current demo.
7. Run the existing catalogue import deliberately after migration and startup when the production database needs its initial problem catalogue:

   ```sh
   docker compose -f docker-compose.yml -f docker-compose.prod.yml exec server npm run catalogue:import --workspace server
   ```

### Step 5 — Verify authentication and the deployed application

1. Open the public URL in a fresh browser profile and check that there are no mixed-content requests.
2. Verify `GET /api/v1/health` through the same public origin.
3. Complete register → login → authenticated page reload → logout.
4. Confirm the session cookie is host-only and has `HttpOnly`, `Secure`, `SameSite=Strict`, and `Path=/`; no token should appear in browser storage.
5. Exercise a mutating endpoint to prove the `X-Requested-With` header and exact-origin checks still pass.
6. Run the deployed demo path, including Codeforces verification/sync, coaching, and Team Builder, without manual database edits.
7. Check HTTP redirect, HSTS, certificate, SPA deep links, API errors, and the page on a mobile connection outside the VPS network.

These checks provide the SEC-8.4.1 / ST-INF-02 evidence; no TLS item is marked complete merely because Certbot reported success locally.

## 5. Fallback Rules

### Fallback A — DuckDNS

Use this if the ClouDNS account does not offer a suitable available Free Zone hostname or its DNS path becomes blocked.

1. Sign in to DuckDNS and reserve an available name such as `<team-name>.duckdns.org`.
2. Set its A record explicitly to the VPS public IPv4 address through the dashboard or HTTPS update API.
3. Store the DuckDNS token locally as a secret if the update API is used; never commit it or place a token-bearing URL in public logs.
4. Use the same Nginx, Certbot HTTP-01, redirect, HSTS, origin, and verification process.
5. No periodic updater is needed while the VPS IP remains fixed.

`duckdns.org` is in the Public Suffix List, which Let's Encrypt uses when calculating registered-domain rate limits. This gives each DuckDNS subdomain its own registered-domain boundary instead of treating every DuckDNS customer as one site.

### Fallback B — sslip.io / nip.io

Use this if both ClouDNS and DuckDNS are unavailable or certificate issuance is unexpectedly limited.

1. Construct `https://<SERVER_IPV4_WITH_DASHES>.sslip.io`; no account or record creation is needed.
2. Confirm the hostname resolves to the VPS IP.
3. Use the same Nginx, Certbot HTTP-01, redirect, HSTS, origin, and verification process.
4. If Let's Encrypt reports a shared-domain rate limit, try the equivalent `nip.io` hostname rather than repeatedly submitting the same failing order.
5. Keep the real IP-based URL in local deployment configuration and the local-only handoff; committed files use a placeholder because the server address must not be committed.

### Emergency — Cloudflare Quick Tunnel (active since Dec 18)

Normal inbound HTTP/HTTPS did not reach the VPS in time, so this documented emergency path is now the active public ingress.

1. The `trio-cloudflared` Docker container runs on the VPS and points at the Nginx HTTP listener on the Compose network.
2. The generated URL **https://family-duke-posted-overcome.trycloudflare.com** is the exact `FRONTEND_ORIGIN` in the VPS-only `.env`; Express was recreated after that change. Browser and API stay on this one origin, preserving the Strict session-cookie model.
3. Register → login → authenticated reload → logout, `/api/v1/health`, and Problem Hub were verified through this URL. Keep `cloudflared` and the application containers running throughout judging.
4. Expect the hostname to change if the Quick Tunnel is recreated. In that case, update `FRONTEND_ORIGIN`, recreate Express, and repeat the authentication/health checks before sharing the new URL. Closing the operator's local PowerShell window does not stop the remote containers.
5. Replace it with repaired ClouDNS ingress, DuckDNS, sslip.io, or gen.xyz before judging if a stable inbound path becomes available; Quick Tunnel has no uptime guarantee. Do not disrupt the working tunnel merely to retry the provider connection.

### Optional — Vercel frontend

Use Vercel only if the team specifically wants a `vercel.app` frontend or a separately deployed frontend preview.

- Keep Express, PostgreSQL, and all sync workers on the VPS.
- Give the VPS API a working ClouDNS, DuckDNS, or sslip.io HTTPS name first.
- Proxy browser API calls through Vercel rather than calling the API cross-site directly. The rewrite must preserve the existing path, for example `/api/:path*` → `https://<vps-host>/api/:path*`.
- Set `FRONTEND_ORIGIN` to the exact Vercel production origin.
- Recheck forwarded client IPs/rate limits, Origin validation, cookies, and response caching before adopting it.

This is deliberately not the primary plan: it adds another proxy and platform while ClouDNS already satisfies the requirement.

## 6. Migrating to gen.xyz Later

1. Leave the working ClouDNS Free Zone deployment untouched until the gen.xyz domain is active.
2. Create a **Master Zone** for the gen.xyz domain in the same ClouDNS account.
3. At gen.xyz, configure the domain to use the nameservers shown by ClouDNS, then add the domain's A record pointing at the VPS. Add AAAA only after IPv6 is verified.
4. Verify public DNS, add the gen.xyz hostname to Nginx, and issue its certificate.
5. Update the production frontend origin and run the same HTTPS/authentication checks.
6. Make the gen.xyz URL the submitted canonical URL only after the deployed demo passes.
7. Either keep the fallback hostname as a working backup or redirect it to the canonical HTTPS hostname. Users may need to log in again after a hostname change because the cookie is host-only.
8. Do not remove the fallback zone or configuration until gen.xyz is proven stable.

## 7. Security and Repository Rules

- The VPS address, ClouDNS API credentials if used, DuckDNS token if needed, Certbot account material, and any tunnel credentials stay out of committed files.
- `trio-icpc.cloud-ip.cc` is the active Free Zone hostname created for this deployment; the remaining example hostnames are placeholders, not claimed registrations.
- No `www` hostname, wildcard certificate, extra subdomain, or new application service is added without a need.
- Do not expose PostgreSQL or Express to make the fallback work.
- Do not disable `Secure`, relax `SameSite=Strict`, or introduce cross-origin cookies to accommodate a hosting provider.
- Do not enable additional ClouDNS Premium features unless they solve a demonstrated deployment need.
- Export and verify a database dump before the provider wipes the VPS on Dec 23; GitHub remains the durable code copy.

## 8. Approved Implementation Order

1. **Owner — done Dec 17:** created the Free Zone and configured `trio-icpc.cloud-ip.cc` in the existing ClouDNS account.
2. **Agent — done Dec 17:** verified the public A record, prepared Docker/Nginx/Compose and GHCR CI, and confirmed successful publication of both application images.
3. **Owner and agent — done Dec 18:** hardened SSH/UFW, added persistent swap, installed Docker/Compose, configured `/opt/trio`, pulled images, applied migrations, issued the DNS-01 certificate, started healthy application containers, imported the catalogue, and enabled the Quick Tunnel.
4. **Agent — core smoke checks done Dec 18:** verified the public health endpoint, register/login/reload/logout, and populated Problem Hub. Codeforces verification/sync, coaching, and Team Builder remain public smoke checks.
5. **Both — before/through judging:** keep the tunnel running, complete remaining smoke checks and forms, and replace the ingress only if a stable direct path is proven. Export and verify a database dump before the Dec 23 wipe; gen.xyz remains a later canonical-domain option.

## 9. Sources

Official sources reviewed on Dec 17, 2026:

- ClouDNS, [Free Zone](https://www.cloudns.net/wiki/article/31/), [A records](https://www.cloudns.net/wiki/article/10/), [Dynamic DNS setup](https://www.cloudns.net/wiki/article/364/), and [Premium DNS](https://www.cloudns.net/premium/).
- DuckDNS, [About](https://www.duckdns.org/about.jsp), [HTTP API specification](https://www.duckdns.org/spec.jsp), and [FAQs](https://www.duckdns.org/faqs.jsp).
- Public Suffix List, [current list](https://www.publicsuffix.org/list/public_suffix_list.dat) (`duckdns.org` entry) and [guidance on Let's Encrypt usage](https://publicsuffix.org/learn/).
- Let's Encrypt, [HTTP-01 challenge requirements](https://letsencrypt.org/docs/challenge-types/), [rate limits](https://letsencrypt.org/docs/rate-limits/), and [renewal guidance](https://letsencrypt.org/docs/integration-guide/).
- nip.io / sslip.io, [official service documentation and TLS notes](https://nip.io/).
- Vercel, [external rewrites](https://vercel.com/docs/routing/rewrites).
- Cloudflare, [Quick Tunnels and limitations](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).
