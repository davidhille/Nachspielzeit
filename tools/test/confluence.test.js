// Doku-Sync: Markdown → Confluence-Format und Abgleich mit einer gefälschten Confluence-API (kein Netz).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const sync = require(path.join(__dirname, "..", "..", "scripts", "confluence-sync.js"));
const { markdownZuConfluence: md, kopfLesen } = sync;

test("Überschriften, Absätze, fett, kursiv, Code, Maskierung", () => {
  const h = md("## Titel\n\nText mit **fett**, *kursiv* und `a<b`.\nZweite Zeile & mehr");
  assert.equal(h, "<h2>Titel</h2>\n<p>Text mit <strong>fett</strong>, <em>kursiv</em> und <code>a&lt;b</code>. Zweite Zeile &amp; mehr</p>");
});

test("Code-Block mit Sprache und ]]> im Inhalt", () => {
  const h = md("```sql\nselect 1; -- ]]>\n```");
  assert.match(h, /ac:name="language">sql</);
  assert.ok(h.includes("]]]]><![CDATA[>"), "]]> im Inhalt muss aufgeteilt werden");
});

test("Listen: verschachtelt und nummeriert", () => {
  assert.equal(md("- a\n  - b\n- c"), "<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>");
  assert.equal(md("1. eins\n2. zwei"), "<ol><li>eins</li><li>zwei</li></ol>");
});

test("Tabelle mit Kopfzeile und ungleich langen Zeilen", () => {
  const h = md("| A | B |\n|---|---|\n| 1 |\n| 2 | `x` |");
  assert.equal(h, "<table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td></td></tr><tr><td>2</td><td><code>x</code></td></tr></tbody></table>");
});

test("Links: extern, intern (Seitenlink), Anker bleibt Text", () => {
  const ziel = (z, _r, t) => (z === "x.md" ? `<ac:link>${t}</ac:link>` : /^https/.test(z) ? `<a href="${z}">${t}</a>` : null);
  assert.equal(md("[a](https://e.de/?a=1&b=2)", ziel), '<p><a href="https://e.de/?a=1&b=2">a</a></p>');
  assert.equal(md("[b](x.md) [c](#anker)", ziel), "<p><ac:link>b</ac:link> c</p>");
});

test("Kopf: title und parent", () => {
  const { meta, body } = kopfLesen("---\ntitle: \"A B\"\nparent: C\n---\n# X\n");
  assert.deepEqual(meta, { title: "A B", parent: "C" });
  assert.equal(body, "# X\n");
});

/** Gefälschte Confluence-API: hält Seiten im Speicher, merkt sich Aufrufe. */
function fakeConfluence() {
  const seiten = new Map(), aufrufe = [];
  let nr = 100;
  global.fetch = async (url, opts = {}) => {
    const u = new URL(url), body = opts.body ? JSON.parse(opts.body) : null;
    aufrufe.push(`${opts.method} ${u.pathname}`);
    const antw = (j) => ({ ok: true, status: 200, json: async () => j, text: async () => "" });
    if (opts.method === "GET") return antw({ results: [...seiten.values()].filter((s) => s.title === u.searchParams.get("title")) });
    if (opts.method === "POST") { const s = { id: String(++nr), title: body.title, version: { number: 1, message: body.version.message }, parent: body.ancestors?.[0]?.id }; seiten.set(s.id, s); return antw(s); }
    const id = u.pathname.split("/").pop(), s = seiten.get(id);
    s.version = { number: body.version.number, message: body.version.message }; s.parent = body.ancestors?.[0]?.id;
    return antw(s);
  };
  return { seiten, aufrufe };
}

test("Abgleich: neu → unverändert → aktualisiert, Elternseite zuerst", async () => {
  const f = fakeConfluence();
  const cfg = { base: "https://x.atlassian.net", space: "SVH", email: "a@b.de", token: "t", repoUrl: "" };
  const eltern = { rel: "docs/index.md", title: "Start", parent: "", markdown: "Hallo" };
  const kind = { rel: "docs/k.md", title: "Kind", parent: "Start", markdown: "[Start](index.md)" };
  const log = [];
  await sync.sync([eltern, kind], cfg, (z) => log.push(z));
  assert.deepEqual(log.slice(0, 2), ["neu       Start", "neu       Kind"]);
  const start = [...f.seiten.values()].find((s) => s.title === "Start"), k = [...f.seiten.values()].find((s) => s.title === "Kind");
  assert.equal(k.parent, start.id);

  log.length = 0;
  await sync.sync([eltern, kind], cfg, (z) => log.push(z));
  assert.match(log[0], /^unverändert/);
  assert.match(log[1], /^unverändert/);
  assert.ok(!f.aufrufe.slice(-4).some((a) => a.startsWith("PUT")));

  log.length = 0;
  await sync.sync([{ ...eltern, markdown: "Neu" }, kind], cfg, (z) => log.push(z));
  assert.match(log[0], /^aktualisiert/);
  assert.equal(start.version.number, 2);
});

test("Unbekannte Elternseite bricht mit klarer Meldung ab", async () => {
  fakeConfluence();
  const cfg = { base: "https://x.atlassian.net", space: "SVH", email: "a@b.de", token: "t", repoUrl: "" };
  await assert.rejects(sync.sync([{ rel: "docs/a.md", title: "A", parent: "Gibt es nicht", markdown: "x" }], cfg, () => {}), /Elternseite "Gibt es nicht"/);
});
