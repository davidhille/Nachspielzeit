// Sitzung: Teamermittlung (Hostname, ?team=) und Code-Speicher, auch wenn localStorage nicht nutzbar ist.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const quelle = fs.readFileSync(path.join(__dirname, "..", "..", "js", "sitzung.js"), "utf8");

function lade({ host = "u8.nachspielzeit.app", suche = "", speicher = {}, speicherKaputt = false } = {}) {
  const ls = speicherKaputt
    ? { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); }, removeItem() { throw new Error("gesperrt"); } }
    : { getItem: (k) => (k in speicher ? speicher[k] : null), setItem: (k, v) => { speicher[k] = String(v); }, removeItem: (k) => { delete speicher[k]; } };
  const ctx = vm.createContext({ window: { location: { hostname: host, search: suche } }, localStorage: ls, URLSearchParams });
  return vm.runInContext(quelle + "\n;Sitzung", ctx);
}

test("Team kommt aus dem Hostnamen, admin/www und fremde Hosts ergeben u8", () => {
  assert.equal(lade({ host: "u8.nachspielzeit.app" }).team, "u8");
  assert.equal(lade({ host: "u12.nachspielzeit.app" }).team, "u12");
  assert.equal(lade({ host: "admin.nachspielzeit.app" }).team, "u8");
  assert.equal(lade({ host: "localhost" }).team, "u8");
});

test("?team=… hat Vorrang, ungültige Werte werden ignoriert", () => {
  assert.equal(lade({ host: "localhost", suche: "?team=U10" }).team, "u10");
  assert.equal(lade({ host: "u12.nachspielzeit.app", suche: "?team=a/b" }).team, "u12");
});

test("Code wird gemerkt und beim Abmelden vergessen", () => {
  const speicher = { nsz_access_code: "abc" };
  const s = lade({ speicher });
  assert.equal(s.code, "abc");
  s.merkeCode("neu");
  assert.equal(speicher.nsz_access_code, "neu");
  s.info = { ok: true };
  s.vergiss();
  assert.equal(s.code, "");
  assert.equal(s.info, null);
  assert.equal("nsz_access_code" in speicher, false);
});

test("Ohne nutzbaren Speicher bleibt der Code bis zum Neuladen erhalten", () => {
  const s = lade({ speicherKaputt: true });
  assert.equal(s.code, "");
  s.merkeCode("x1");
  assert.equal(s.code, "x1");
  s.vergiss();
  assert.equal(s.code, "");
});

// Trainer-Codes bestimmen das Team selbst, damit jede Adresse (Team-, Vereins- oder neutrale Adresse) funktioniert.
test("Trainer-Code setzt das Team, Admin-Codes und der Admin-Host ändern es nicht", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "..", "src", "app.jsx"), "utf8");
  const fn = app.match(/function uebernehmeTeamAusCode[\s\S]*?\n}\n/);
  assert.ok(fn, "uebernehmeTeamAusCode nicht gefunden");
  const lauf = (info, admin) => {
    const ctx = vm.createContext({ IS_ADMIN_HOST: admin, Sitzung: { team: "svh" }, info });
    vm.runInContext(fn[0] + "\nuebernehmeTeamAusCode(info);", ctx);
    return ctx.Sitzung.team;
  };
  assert.equal(lauf({ ok: true, team_id: "svh-u9", verein_id: null }, false), "svh-u9");
  assert.equal(lauf({ ok: true, team_id: null, verein_id: "svh" }, false), "svh"); // Vereins-Admin
  assert.equal(lauf({ ok: true, team_id: null, verein_id: null }, false), "svh"); // Haupt-Admin
  assert.equal(lauf({ ok: true, team_id: "svh-u9", verein_id: null }, true), "svh"); // Admin-Host
});

test("Admin-Code auf einer Adresse ohne echtes Team öffnet das erste vorhandene Team", async () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "..", "src", "app.jsx"), "utf8");
  const fn = app.match(/async function waehleTeamFuerAdmin[\s\S]*?\n}\n/);
  assert.ok(fn, "waehleTeamFuerAdmin nicht gefunden");
  const teams = [
    { id: "u8", archived: false, created_at: "2026-01-01" },
    { id: "test", archived: false, created_at: "2026-06-01" },
    { id: "alt", archived: true, created_at: "2025-01-01" },
  ];
  const lauf = async ({ info, admin = false, suche = "", team = "svh", rows = teams, fehler = false }) => {
    const ctx = vm.createContext({
      IS_ADMIN_HOST: admin,
      Sitzung: { team },
      window: { location: { search: suche } },
      dbSelect: async () => { if (fehler) throw new Error("offline"); return rows; },
      info,
    });
    await vm.runInContext(fn[0] + "\nwaehleTeamFuerAdmin(info);", ctx);
    return ctx.Sitzung.team;
  };
  const haupt = { ok: true, team_id: null, verein_id: null };
  assert.equal(await lauf({ info: haupt }), "u8"); // Phantom-Team svh -> erstes aktives Team
  assert.equal(await lauf({ info: haupt, team: "test" }), "test"); // echtes Team bleibt
  assert.equal(await lauf({ info: haupt, suche: "?team=svh" }), "svh"); // ausdrückliches ?team= bleibt
  assert.equal(await lauf({ info: { ok: true, team_id: "x", verein_id: null } }), "svh"); // Trainer: nicht zuständig
  assert.equal(await lauf({ info: haupt, admin: true }), "svh"); // Admin-Host: nicht zuständig
  assert.equal(await lauf({ info: haupt, fehler: true }), "svh"); // Fehler: bleibt beim bisherigen Team
  assert.equal(await lauf({ info: haupt, rows: [] }), "svh"); // keine Teams: unverändert
});
