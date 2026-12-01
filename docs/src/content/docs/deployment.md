---
title: Deployment
description: Deploy Cryply with Docker, Railway, or manually
---

## Docker

### docker-compose (recommended)

```bash
cp .env.example .env
# Fill in .env

docker-compose up -d
docker-compose logs -f cryply
```

The compose file mounts a persistent volume at `/app/data` for SQLite and runs health checks on `/health`.

> Upgrading from Hodlr: the SQLite file is now `cryply.db`. The bot copies an existing
> `hodlr.db` (and its `-wal`/`-shm` sidecars) to the new name on startup, so a volume
> that already contains `hodlr.db` keeps its data. If your old stack used a differently
> named Docker volume, mount it at `/app/data` here — the file at `/app/data/hodlr.db`
> is picked up automatically.

### Dockerfile only

```bash
docker build -t cryply .
docker run -d \
  --name cryply \
  --env-file .env \
  -e DATABASE_URL=file:/app/data/cryply.db \
  -v cryply-data:/app/data \
  -p 3000:3000 \
  cryply
```

---

## Railway

1. Push to GitHub and connect to [Railway](https://railway.app)
2. Set environment variables:
   - `DISCORD_TOKEN`
   - `DISCORD_CLIENT_ID`
   - `ALCHEMY_API_KEY`
   - `ENCRYPTION_SECRET` — generate: `openssl rand -hex 32`
3. For persistence: add a Volume mounted at `/app/data` (SQLite), or add the **PostgreSQL** plugin and set `DATABASE_URL`
4. Deploy — Railway uses `railway.toml` and the included `Dockerfile` automatically

### Using PostgreSQL on Railway

1. Add the PostgreSQL plugin
2. Railway injects `DATABASE_URL` automatically
3. Update `prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

4. Run `npx prisma migrate deploy` in a Railway pre-deploy command

---

## Manual

```bash
npm ci
npm run build
npx prisma migrate deploy
npm run deploy-commands
node dist/index.js
```

### PM2

```bash
npm i -g pm2
pm2 start dist/index.js --name cryply
pm2 save && pm2 startup
```

---

## Deposit Detection

Deposits are detected automatically via polling — no Alchemy webhook setup required. The bot queries `getAssetTransfers` for all registered wallet addresses every 60 seconds and credits any new inbound transactions.

If you want real-time detection (sub-60s), you can optionally configure Alchemy webhooks:

1. Go to [Alchemy Dashboard](https://dashboard.alchemy.com/) → Webhooks
2. Create an **Address Activity** webhook pointing to `https://your-domain/webhooks/alchemy`
3. Set `ALCHEMY_WEBHOOK_SIGNING_KEY` in your env

---

## Verify Deployment

```bash
curl http://localhost:3000/health
# {"status":"ok","timestamp":"...","uptime":42.0}

curl http://localhost:3000/stats
# {"users":5,"wallets":40,"transactions":{"mainnet":20,"testnet":5,"total":25}}
```

## Panel hosting (Pterodactyl, Pelican, Visihost)

Panel hosts give you a container, a console and a startup command — no shell script
step in between. The repository ships `start.sh` for exactly that:

1. Upload the repository so `package.json` sits in the server root (`/home/container`),
   or use the panel's GitHub/Software deployment tab.
2. Create `.env` with `DATABASE_URL=file:/home/container/cryply.db` (absolute path) and
   `API_PORT` set to the port allocated in the panel.
3. Set the startup to one of these, whichever your panel asks for:
   - **startup file** (a field that only accepts `something.js` / `something.ts`): `index.js`
   - **startup command** (free text): `bash start.sh`

   Both end up in the same launcher: `start.sh` simply `exec`s `node index.js`.

`index.js` installs dependencies on first boot (with `--include=dev`, because panels
usually set `NODE_ENV=production`), generates the Prisma client, runs `prisma db push`,
rebuilds when sources change, registers the slash commands, then spawns the compiled bot
in the foreground and forwards stop signals to it. It refuses to start with a one-line
explanation when Node is older than 20, `package.json` is missing, or `.env` is absent.

| Symptom | Cause and fix |
|---|---|
| `Creating SQLite database parent directory. Read-only file system (os error 30)` | `DATABASE_URL` still holds the Docker path `/app/data`. The launcher detects this, warns, and uses `file:/home/container/cryply.db` for the run — make it permanent by editing `.env`. |
| `ERR_MODULE_NOT_FOUND … /src/database/client.js` | The startup file is a `.ts` file being run by `ts-node`. Point the panel at `index.js`. |
| `SyntaxError: Unexpected token ':'` | Plain `node` executing TypeScript. Same fix: startup file `index.js`. |
| `npm warn install-scripts … node-gyp rebuild` | Harmless: `utf-8-validate` is an optional native module with a pure-JS fallback. |

Requirements: **Node 20 or newer** and roughly 1 GB of memory. Panels typically expose
only the allocated port, so leave the Alchemy webhook unset — the built-in deposit
poller covers every chain without it.
