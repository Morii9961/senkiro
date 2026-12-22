# @senkiro/api

The SENKIRO sync server: accounts, the per-account operation log, data export and account
deletion. Hono, Drizzle on PostgreSQL and Better Auth. The app works without it; an account only
adds sync between devices.

- **What it stores:** the operation log exactly as clients sent it, a device list (random ID,
  first and last use) and accounts (e-mail address, password hash or OAuth/passkey credentials,
  sessions). No names, IP addresses or browser identification.
- **What it logs:** one JSON line per request with method, route, status and duration. No
  payloads, addresses, tokens or URLs.
- **Contract:** [`packages/contracts/src/sync.ts`](../../packages/contracts/src/sync.ts).
- **Client:** [`@senkiro/sync-client`](../../packages/sync-client/README.md).

## Self-hosting

You need Docker with Compose, an amd64 machine (the PostGIS image has no other build) and, for
anything but a trial on your own computer, a domain and a reverse proxy that adds TLS.

> The Docker files have not been run yet: the machine they were written on has no Docker. The
> bundle, the migrations and the server itself were run directly on Node 24 with PostgreSQL 17.

### Start from nothing

1. Get the source and create the configuration.

   ```sh
   git clone https://github.com/Morii9961/senkiro.git && cd senkiro
   cp apps/api/.env.example apps/api/.env
   ```

2. Fill in `apps/api/.env`; the file explains every value. `POSTGRES_PASSWORD` and `AUTH_SECRET`
   have to be random and different. This prints one:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"
   ```

3. Start it. The server creates its tables itself.

   ```sh
   docker compose --env-file apps/api/.env up --detach --build
   curl http://localhost:8787/healthz
   ```

   `{"ok":true}` means that it runs. Otherwise `docker compose --env-file apps/api/.env logs api`
   names the variable that is missing or wrong.

4. Put a reverse proxy in front that forwards `PUBLIC_URL` to `127.0.0.1:8787`, and set
   `TRUST_PROXY=true`. Web app and API must be on the same site (`app.example.org` and
   `api.example.org`, or one host for both), because the session cookie is `SameSite=Lax`. The
   proxy has to accept request bodies of 8 MiB.

There is no mail server involved, so a forgotten password cannot be reset. Suggest a passkey as a
second way in.

### Upgrade

1. Make a backup (below).
2. ```sh
   git pull
   docker compose --env-file apps/api/.env up --detach --build
   ```

Migrations run at start, one server at a time. If one fails, its transaction is rolled back and
the server stops; the previous version keeps working on the unchanged database. An older version
is not guaranteed to run on a database that a newer one has migrated: go back with the backup.

`postgis/postgis:17-3.5` stays on PostgreSQL 17. For another major version, make a backup, remove
the volume, change the image and restore.

### Back up

```sh
docker compose --env-file apps/api/.env exec db pg_dump --username=senkiro --format=custom --file=/tmp/senkiro.dump senkiro
docker compose --env-file apps/api/.env cp db:/tmp/senkiro.dump ./senkiro.dump
docker compose --env-file apps/api/.env exec db rm /tmp/senkiro.dump
```

This runs while the server is in use. The file holds everyone's travel history: encrypt it, and
keep it and `apps/api/.env` in different places. Without the `AUTH_SECRET` from the time of the
backup everybody has to sign in again, and passwords and passkeys still work.

A deleted account lives on in older backups. Delete backups after a fixed time and tell your
users how long that is.

### Restore

```sh
docker compose --env-file apps/api/.env stop api
docker compose --env-file apps/api/.env cp ./senkiro.dump db:/tmp/senkiro.dump
docker compose --env-file apps/api/.env exec db dropdb --username=senkiro --force senkiro
docker compose --env-file apps/api/.env exec db createdb --username=senkiro --template=template0 --encoding=UTF8 senkiro
docker compose --env-file apps/api/.env exec db pg_restore --username=senkiro --dbname=senkiro --exit-on-error /tmp/senkiro.dump
docker compose --env-file apps/api/.env exec db psql --username=senkiro --dbname=senkiro --command="UPDATE sync_accounts SET log_epoch = gen_random_uuid()::text"
docker compose --env-file apps/api/.env start api
```

**Do not skip the `UPDATE`.** Devices remember how far they have read, and which operations the
server has confirmed. The new `log_epoch` makes them forget both, so each one uploads everything
that was written after the backup was made. Without it, those operations could be missing on the
server for good.

Accounts deleted after the backup was made are back as well. Delete them again.

## Development

```sh
pnpm --filter @senkiro/api check
pnpm --filter @senkiro/api test
```

Tests run on PGlite, which has a single connection. Whether a reader can miss an operation while
two writers commit only shows on a real server, so `tests/sync-log.postgres.test.ts` is skipped
without one. Give it an empty database that it may fill:

```sh
TEST_DATABASE_URL=postgres://user:password@localhost:5432/senkiro_test pnpm --filter @senkiro/api test
```

To run the server without Docker, build it and set the variables from `.env.example`, with
`DATABASE_URL` in place of `POSTGRES_PASSWORD`; `HOST` and `PORT` are optional:

```sh
pnpm --filter @senkiro/api build
node --env-file=apps/api/.env apps/api/dist/main.js
```

After a change to `src/db/schema.ts`, run `drizzle-kit generate` in `apps/api` and commit the new
file in `drizzle/`. Never edit one that has been released. The kit is not a dependency;
`pnpm dlx drizzle-kit@0.31.11 generate` fails on some Windows machines, where a separately
installed copy works.

| Route | |
| --- | --- |
| `GET /healthz` | is the server up |
| `GET /api/auth-config` | sign-in methods this server offers |
| `/api/auth/*` | Better Auth: e-mail and password, passkeys, OAuth, sessions |
| `GET /api/account` | the signed-in account |
| `POST /api/sync/push`, `POST /api/sync/pull` | the sync contract |
| `POST /api/account/export`, `POST /api/account/delete` | everything about the account; remove it |

Errors have the shape `{ error: { code, message } }`. Rate limits answer 429 with `Retry-After`
and the code `INTERNAL`, because the contract has none for them. `@senkiro/api/rpc` exports the
type `SyncApi` for Hono's `hc` client.
