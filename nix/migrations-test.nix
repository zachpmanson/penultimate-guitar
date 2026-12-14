self: {
  name = "penultimate-guitar-migrations";

  nodes.machine = {
    imports = [ self.nixosModules.default ];
    services.penultimate-guitar = {
      enable = true;
      postgresql.enable = true;
      environmentFile = "/etc/penultimate.env";
    };
    environment.etc."penultimate.env".text = ''
      DATABASE_URL=postgresql://penultimate_guitar@localhost/penultimate_guitar?host=/run/postgresql
    '';
  };

  # Like Naboo: PostgreSQL and its TCP login are provisioned outside the app.
  nodes.external = { pkgs, ... }: {
    imports = [ self.nixosModules.default ];
    services.postgresql = {
      enable = true;
      enableTCPIP = true;
      initialScript = pkgs.writeText "setup.sql" ''
        CREATE ROLE reader LOGIN PASSWORD 'test-only';
        CREATE DATABASE library OWNER reader;
      '';
    };
    services.penultimate-guitar = {
      enable = true;
      migrations.enable = true;
      environmentFile = "/etc/penultimate.env";
    };
    systemd.services.penultimate-guitar-migrate.after = [ "postgresql.target" ];
    environment.etc."penultimate.env".text = ''
      DATABASE_URL=postgresql://reader:test-only@127.0.0.1/library
    '';
  };

  testScript = ''
    import shlex

    def sql(query: str) -> str:
        return machine.succeed(
            "sudo -u postgres psql -XAt -v ON_ERROR_STOP=1 -d penultimate_guitar -c "
            + shlex.quote(query)
        ).strip()

    unit = "penultimate-guitar-migrate.service"
    machine.wait_for_unit(unit)
    machine.wait_for_open_port(3000)
    sql("""INSERT INTO "User" (id, username) VALUES ('test', 'reader')""")
    machine.succeed(f"systemctl restart {unit}")
    assert sql('SELECT username FROM "User"') == "reader"

    # With no completed cutover on record the preflight must stop before deploy.
    sql("DELETE FROM _prisma_migrations WHERE migration_name = '20260827100001_stage2_cutover_to_edge_auth'")
    machine.fail(f"systemctl restart {unit}")
    machine.succeed(f"journalctl -u {unit} | grep -F 'Automatic migration stopped'")
    assert sql('SELECT username FROM "User"') == "reader"
    machine.shutdown()

    app = "penultimate-guitar.service"
    external.wait_for_open_port(3000)
    external.succeed("curl -fsS 'http://127.0.0.1:3000/api/trpc/tab.getRecentTabs?input=1'")

    # Make one real, non-destructive migration pending, then restart only the app.
    def query(statement: str) -> str:
        return external.succeed(
            "sudo -u postgres psql -XAt -v ON_ERROR_STOP=1 -d library -c "
            + shlex.quote(statement)
        ).strip()

    query('DROP INDEX "PossibleSong_originalId_idx"')
    query("DELETE FROM _prisma_migrations WHERE migration_name = '20241109083835_add_index'")
    external.succeed(f"systemctl restart {app}")
    external.wait_for_open_port(3000)
    assert query("SELECT count(*) FROM pg_indexes WHERE indexname = 'PossibleSong_originalId_idx'") == "1"

    # A failed migration must prevent the app from serving against an old schema.
    query("DELETE FROM _prisma_migrations WHERE migration_name = '20241109083835_add_index'")
    external.fail(f"systemctl restart {app}")
    external.succeed(f"systemctl is-failed {unit}")
    external.fail(f"systemctl is-active {app}")
  '';
}
