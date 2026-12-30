# Penultimate Guitar

An alternate frontend for Ultimate Guitar that can import public Spotify playlists. More information on this project can be found [here](https://notes.zachmanson.com/penultimate-guitar/).

This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

To run it locally run:

```bash
pnpm install
pnpm dev
```

## Import a Spotify playlist

Paste a Spotify playlist link into Search. Public playlists work without signing in. For private playlists, sign in and connect Spotify on **Profile** first. The connected account must have access. Spotify may withhold the songs in curated or personalised playlists even if the link opens in Spotify. If so, try a copy you own or **Import CSV**. An unavailable playlist shows a dismissible message and leaves the link ready to retry.

## Import songs without Spotify

Sign in and open **Profile**. **Import local songs** copies this browser’s saves into matching account folders without deleting the originals.

In the header, open **⋯** beside Shuffle and choose **Import CSV**. Signed-out imports save to this browser; signed-in imports save to your account. Choose a UTF-8 CSV or text file (up to 500 songs). The header and artist are optional. Quote fields containing commas:

```csv
title,artist
"Example, Part Two",Example Band
Another Title
```

Tick one or more folders or choose **New**, then click **Browse files**. Selecting a file locks the destinations and starts searching. Each matching title and artist saves immediately. **Stop** keeps songs already saved. Both imports skip tabs already in the destination folder.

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

`migrations.enable` defaults to `postgresql.enable`. With both off (the default),
you manage the database and migrations yourself. To apply migrations to an
existing database without provisioning PostgreSQL, set:

```nix
services.penultimate-guitar.migrations.enable = true;
```

The migration service uses the app's `DATABASE_URL`. It runs `prisma migrate deploy`
before startup and on app restarts. Failure blocks startup; it does not roll back
SQL. Before enabling it, check the migration history, back up the database and
review pending SQL. The database role needs permission to apply the migrations.
If another local service prepares the database or credentials, add it to `after`
and `requires` on `systemd.services.penultimate-guitar-migrate`.

Keep the app behind a trusted reverse proxy that strips any incoming `X-Auth-User`
and sets it only for authenticated users. The app trusts this header for identity.

**Upgrading from Spotify login:** the historical edge-auth cutover deletes
unmapped users, their folders and saved tabs. Automatic migration stops on a
populated pre-cutover database. Back it up and review the [account mapping](prisma/migrations/20260827100000_stage1_add_edge_identity_columns/migration.sql)
and [deletion](prisma/migrations/20260827100001_stage2_cutover_to_edge_auth/migration.sql)
before completing that upgrade manually.

Run the NixOS integration test with `nix build .#checks.x86_64-linux.migrations`.
