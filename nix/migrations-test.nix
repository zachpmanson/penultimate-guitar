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
  '';
}
