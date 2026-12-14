self: { config, lib, pkgs, ... }:

let
  cfg = config.services.penultimate-guitar;
  sourceInfo = self.sourceInfo or {};
  rev = sourceInfo.shortRev or "";
  buildTime = toString (sourceInfo.lastModified or 0);
  prisma = lib.getExe pkgs.prisma_6;
  schema = "${cfg.package}/prisma/schema.prisma";
  dbUser = "penultimate_guitar";
  localDatabase = lib.optional cfg.postgresql.enable "postgresql.target";
  appDependencies = if cfg.migrations.enable then [ "penultimate-guitar-migrate.service" ] else localDatabase;
in {
  options.services.penultimate-guitar = {
    enable = lib.mkEnableOption "penultimate-guitar Next.js service";

    package = lib.mkOption {
      type = lib.types.package;
      default = self.packages.${pkgs.stdenv.hostPlatform.system}.default.override {
        inherit rev buildTime;
      };
      description = "The penultimate-guitar package to use.";
    };

    port = lib.mkOption {
      type = lib.types.port;
      default = 3000;
      description = "Port the app listens on.";
    };

    hostname = lib.mkOption {
      type = lib.types.str;
      default = "127.0.0.1";
      description = "Hostname the app binds to.";
    };

    environmentFile = lib.mkOption {
      type = lib.types.path;
      description = ''
        Path to a file containing secrets as environment variables.
        Keep this outside the Nix store. Systemd reads it for both the app
        and migrations. Set DATABASE_URL and, for Spotify integration,
        SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET.
      '';
    };

    postgresql = {
      enable = lib.mkEnableOption "local PostgreSQL instance managed by this module";
    };

    migrations.enable = lib.mkOption {
      type = lib.types.bool;
      default = cfg.postgresql.enable;
      defaultText = lib.literalExpression "config.services.penultimate-guitar.postgresql.enable";
      description = ''
        Apply pending Prisma migrations using DATABASE_URL before starting
        the app. A failed migration blocks startup. Enable this explicitly
        for a separately managed database only after reviewing its history.
      '';
    };
  };

  config = lib.mkIf cfg.enable {
    services.postgresql = lib.mkIf cfg.postgresql.enable {
      enable = true;
      ensureDatabases = [ dbUser ];
      ensureUsers = [{
        name = dbUser;
        ensureDBOwnership = true;
      }];
    };

    systemd.services.penultimate-guitar-migrate = lib.mkIf cfg.migrations.enable {
      description = "penultimate-guitar Prisma migrations";
      # The app pulls this in. Recheck on an app restart, not on unrelated switches.
      partOf = [ "penultimate-guitar.service" ];
      wants = lib.optional (!cfg.postgresql.enable) "network-online.target";
      after = localDatabase ++ lib.optional (!cfg.postgresql.enable) "network-online.target";
      requires = localDatabase;

      serviceConfig = {
        Type = "oneshot";
        RemainAfterExit = true;
        EnvironmentFile = cfg.environmentFile;
        User = lib.mkIf cfg.postgresql.enable dbUser;
        ExecStartPre = "${prisma} db execute --schema=${schema} --file=${./check-edge-auth.sql}";
        ExecStart = "${prisma} migrate deploy --schema=${schema}";
        WorkingDirectory = cfg.package;
        DynamicUser = true;
        PrivateTmp = true;
        ProtectSystem = "strict";
        NoNewPrivileges = true;
      };
    };

    systemd.services.penultimate-guitar = {
      description = "penultimate-guitar Next.js app";
      wantedBy = [ "multi-user.target" ];
      after = [ "network.target" ] ++ appDependencies;
      requires = appDependencies;

      environment = {
        PORT = toString cfg.port;
        HOSTNAME = cfg.hostname;
        NODE_ENV = "production";
        PRISMA_QUERY_ENGINE_LIBRARY = "${pkgs.prisma-engines_6}/lib/libquery_engine.node";
        # Writable root for the ISR prerender cache (custom cache handler).
        # systemd StateDirectory (below) provisions /var/lib/penultimate-guitar
        # as a persistent, DynamicUser-owned dir that survives restarts.
        NEXT_ISR_CACHE_DIR = "/var/lib/penultimate-guitar";
      };

      serviceConfig = {
        # Both units must match the managed role for local peer authentication.
        User = lib.mkIf cfg.postgresql.enable dbUser;
        ExecStart = "${pkgs.nodejs_22}/bin/node ${cfg.package}/server.js";
        WorkingDirectory = cfg.package;
        EnvironmentFile = cfg.environmentFile;
        DynamicUser = true;
        # Persistent, auto-owned directory for the ISR cache.
        StateDirectory = "penultimate-guitar";
        PrivateTmp = true;
        ProtectSystem = "strict";
        NoNewPrivileges = true;
        Restart = "on-failure";
        RestartSec = "5s";
      };
    };
  };
}