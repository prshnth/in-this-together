# Deploying *In This Together* to a $4 DigitalOcean droplet

**The model:** the droplet is too small to compile a Next.js app, so nothing is built on
it. GitHub Actions builds the image and pushes it to ghcr.io; the server only pulls and
runs it.

```
laptop ──git push──▶ GitHub Actions ──build amd64 + push──▶ ghcr.io
                                                              │ (server pulls)
                                                              ▼
   droplet ▸ Caddy :443 ──▶ web ─┐
                          worker ┤── wired by docker-compose.deploy.yml ──▶ Postgres
                         migrate ┘
```

The production stack runs **Postgres + migrate + web + worker + Caddy**. The worker handles
Telegram polling, mirrored chat commands, and the daily family rhythm scheduler.

## What you need

- A **GitHub repo** with this code pushed (CI lives in `.github/workflows/publish-image.yml`).
- A **DigitalOcean** account (this app gets its **own isolated droplet**, separate from my-journal).
- The **domain** `together.prshnthrddy.com` (or any host you control) for HTTPS.

| Pick | Recommendation | Cost |
| --- | --- | --- |
| Server | DigitalOcean **$4** (512 MB, +swap) | ~$4/mo |
| OS | Ubuntu 24.04 LTS | — |
| Registry | GitHub Container Registry (`ghcr.io`) — free, built into CI | free |

---

## Phase A — Build the image (CI)

**1. Create the GitHub repo and push.** (No `gh` CLI on this machine — create it in the
browser under the **prshnth** account, named `in-this-together`.)

```bash
git add -A
git commit -m "Finish household app phases"
git branch -M main
git remote add origin https://github.com/prshnth/in-this-together.git
git push -u origin main
```

> The default branch **must be `main`** — the workflow triggers on `main`.

**2. Watch it build.** Repo → **Actions** → "Publish image" (~2–4 min). Produces
`ghcr.io/prshnth/in-this-together:latest` (+ the commit SHA).

**3. Make the image pullable.** Repo → **Packages** → `in-this-together` → Package settings →
**Change visibility → Public** (the image holds no secrets — they're injected at runtime).
*Or* keep it private and `docker login ghcr.io` on the server in Phase C.

---

## Phase B — Provision the droplet

**4. Create it.** DO console → **Create Droplet** → **Ubuntu 24.04** → **Basic / Regular $4**
(512 MB) → **add your SSH key** → create. Copy the **public IP**.
*(No SSH key? `ssh-keygen -t ed25519`, then paste `~/.ssh/id_ed25519.pub`.)*

**5. Point the domain at it.** At your DNS provider for `prshnthrddy.com`, add an **A record**:
host `together` → the droplet IP. Confirm:

```bash
dig +short together.prshnthrddy.com    # must print the droplet IP
```

**6. SSH in, open the firewall** (port 80 must stay open or Caddy can't get a cert):

```bash
ssh root@DROPLET_IP
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

**7. Install Docker + add swap** (512 MB needs swap headroom):

```bash
curl -fsSL https://get.docker.com | sh
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
docker --version && docker compose version
```

---

## Phase C — Configure & launch

**8. Copy the two stack files** (from your **laptop** — no source code goes to the server):

```bash
ssh root@DROPLET_IP 'mkdir -p /root/in-this-together'
scp docker-compose.deploy.yml Caddyfile root@DROPLET_IP:/root/in-this-together/
```

**9. Create `.env` on the server:**

```bash
ssh root@DROPLET_IP
cd /root/in-this-together
nano .env
```

```ini
# Internal DB connection (compose overrides this to the `db` host anyway):
DATABASE_URL=postgres://together:together@db:5432/together
# Generate once with: openssl rand -base64 32
AUTH_SECRET=paste-a-32-byte-random-string
# Required when running behind the Caddy reverse proxy:
AUTH_URL=https://together.prshnthrddy.com
AUTH_TRUST_HOST=true
# Caddy uses this for the certificate + routing:
DOMAIN=together.prshnthrddy.com
# All-lowercase key:
IMAGE=ghcr.io/prshnth/in-this-together:latest
# Required for Telegram chat, bot commands, and daily rhythm briefings:
TELEGRAM_BOT_TOKEN=paste-token-from-BotFather
```

Save: `Ctrl+O`, `Enter`, `Ctrl+X`.

**10. Pull and start:**

```bash
docker login ghcr.io -u prshnth      # skip if you made the package public
docker compose -f docker-compose.deploy.yml pull
docker compose -f docker-compose.deploy.yml up -d
docker compose -f docker-compose.deploy.yml logs -f
```

Healthy startup: `migrate` runs and **exits 0** → `web` starts on :3000 → `worker` starts
Telegram polling/scheduler → `caddy` logs `certificate obtained`. `Ctrl+C` stops following
logs (containers keep running).

---

## Phase D — Use it

**11.** Visit **`https://together.prshnthrddy.com`** → **Create account** → "Start a household".
**12.** Open **Settings**, copy the **invite code**, and send it to your wife — she signs up
and picks "Join with a code" to land in the same household.
**13.** Add the Telegram bot to your family group and send `/link <invite-code>` in the group.
**14.** Each app user can privately message the bot `/linkuser your@email.com` to connect
Telegram messages and rhythm assignments to their app account.

Useful Telegram commands:

```text
/spent <amount> <category> [note]
/todo [task]
/done <number|task>
/today
/recipes
/skip <task>
/swap <task> <name-or-email>
```

---

## Operating it

**Ship an update** — CI rebuilds on push; the server just re-pulls:

```bash
git push                                                            # laptop → CI builds
docker compose -f docker-compose.deploy.yml pull && \
docker compose -f docker-compose.deploy.yml up -d                   # on the droplet
```

**Back up the database** (lives in the `together_pgdata` volume):

```bash
docker compose -f docker-compose.deploy.yml exec db \
  pg_dump -U together together > together-$(date +%F).sql
```

**Common commands:**

```bash
docker compose -f docker-compose.deploy.yml ps
docker compose -f docker-compose.deploy.yml logs -f web
docker compose -f docker-compose.deploy.yml logs -f worker
docker compose -f docker-compose.deploy.yml restart web
docker compose -f docker-compose.deploy.yml restart worker
docker compose -f docker-compose.deploy.yml down        # add -v to also wipe the DB
```

## Troubleshooting

| Symptom | Cause → fix |
| --- | --- |
| Actions fails 403 on push | Repo → Settings → Actions → General → **Workflow permissions → Read and write** |
| Workflow never ran | Default branch isn't `main` → rename it or edit `branches:` in the workflow |
| Server pull: `denied`/`unauthorized` | Package is private → `docker login ghcr.io` on the server, or make it public |
| Container exits / `exec format error` | Image built for the wrong CPU → CI uses `linux/amd64`; rebuild |
| No HTTPS; caddy ACME error | DNS not pointing at the droplet, or port 80 blocked → fix the A record / `ufw allow 80` |
| Login/signup fails or loops | `AUTH_SECRET` missing, or `AUTH_TRUST_HOST=true` not set behind the proxy |
| `migrate` exits non-zero | Check `logs migrate` — usually a bad `DATABASE_URL`; the compose value should win |
| Telegram commands do nothing | Check `TELEGRAM_BOT_TOKEN`, `logs worker`, and that the group was linked with `/link <invite-code>` |
| Daily rhythm briefing does not arrive | Confirm the worker is running, the household has a Telegram chat id, and the household time zone/briefing time are correct |
| Container OOM-killed | Confirm swap is on (Step 7), or move to the $6 / 1 GB droplet |
