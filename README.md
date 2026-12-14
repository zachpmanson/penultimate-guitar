# Penultimate Guitar

An alternate frontend for Ultimate Guitar that can import public Spotify playlists. More information on this project can be found [here](https://notes.zachmanson.com/penultimate-guitar/).

This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

To run it locally run:

```bash
pnpm install
pnpm dev
```

## NixOS deployment

Import the flake's `nixosModules.default` and set:

```nix
services.penultimate-guitar = {
  enable = true;
  environmentFile = "/etc/penultimate.env";
  postgresql.enable = true;
};
```

For the managed local database, put this line in the environment file (outside
the Nix store). Both services use PostgreSQL peer authentication over the socket:

```dotenv
DATABASE_URL=postgresql://penultimate_guitar@localhost/penultimate_guitar?host=/run/postgresql
```

The app waits for `penultimate-guitar-migrate.service` to apply pending migrations.
With `postgresql.enable = false` (the default), provide your own `DATABASE_URL`
and manage the database and migrations yourself.

Keep the app behind a trusted reverse proxy that strips any incoming `X-Auth-User`
and sets it only for authenticated users. The app trusts this header for identity.

**Upgrading from Spotify login:** the historical edge-auth cutover deletes
unmapped users, their folders and saved tabs. Automatic migration stops on a
populated pre-cutover database. Back it up and review the [account mapping](prisma/migrations/20260827100000_stage1_add_edge_identity_columns/migration.sql)
and [deletion](prisma/migrations/20260827100001_stage2_cutover_to_edge_auth/migration.sql)
before completing that upgrade manually.

Run the NixOS integration test with `nix build .#checks.x86_64-linux.migrations`.
