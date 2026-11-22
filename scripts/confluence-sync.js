#!/usr/bin/env node
// Erzeugt die Confluence-Seiten aus docs/**/*.md und legt sie an bzw. aktualisiert sie (Repo → Confluence, nur diese Richtung).
// Keine Abhängigkeiten, Node >= 18 (fetch). Läuft per GitHub Actions (.github/workflows/confluence.yml) oder von Hand.
//
//   node scripts/confluence-sync.js --dry-run [--out ordner]   erzeugt nur das Confluence-Format, kein Netz, keine Zugangsdaten
//   node scripts/confluence-sync.js                            synchronisiert (Umgebungsvariablen siehe unten)
//
// Umgebung: CONFLUENCE_BASE_URL (z. B. https://davidhille.atlassian.net), CONFLUENCE_SPACE (Space-Key),
//           CONFLUENCE_EMAIL, CONFLUENCE_TOKEN (Atlassian-API-Token), optional CONFLUENCE_PARENT_ID (Elternseite
//           für Seiten ohne `parent:`), GITHUB_REPOSITORY / GITHUB_SERVER_URL (nur für den Link im Hinweis).
//
// Seitenformat: optionaler Kopf `---` / `title: …` / `parent: Titel der Elternseite` / `---`. Ohne `title:` gilt die erste
// Überschrift (# …) als Seitentitel. Relative Links auf andere .md-Dateien werden zu Confluence-Seitenlinks.
// Seiten, die aus docs/ verschwinden, werden NICHT in Confluence gelöscht (bewusst, Löschen bleibt Handarbeit).
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const DOCS = path.join(__dirname, "..", "docs");

/* ---------- Markdown → Confluence-Speicherformat ---------- */

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cdata = (s) => `<![CDATA[${s.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;

/** Kopf (--- … ---) abtrennen. Gibt { meta, body } zurück. */
function kopfLesen(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const z of m[1].split(/\r?\n/)) {
    const k = /^([\w-]+):\s*(.*)$/.exec(z);
    if (k) meta[k[1]] = k[2].replace(/^["']|["']$/g, "").trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

/** Maskiert und formatiert fett/kursiv (ohne Code und Links). */
function fettKursiv(s) {
  return esc(s)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(>])\*([^*\s][^*]*)\*(?=[\s).,;:!?<]|$)/g, "$1<em>$2</em>")
    .replace(/(^|[\s(>])_([^_\s][^_]*)_(?=[\s).,;:!?<]|$)/g, "$1<em>$2</em>");
}

/** Inline-Markdown: `code`, **fett**, *kursiv*, [Text](Ziel). linkZiel(ziel, rohText, htmlText) liefert fertiges HTML oder null. */
function inline(s, linkZiel) {
  const code = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => (code.push(`<code>${esc(c)}</code>`), `\u0000${code.length - 1}\u0000`));
  const links = [];
  // Links vor dem Maskieren herausziehen, damit & in URLs nicht doppelt maskiert wird
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => (links.push([t, u]), `\u0001${links.length - 1}\u0001`));
  s = fettKursiv(s).replace(/\u0001(\d+)\u0001/g, (_, i) => {
    const [t, u] = links[+i];
    const text = fettKursiv(t);
    return linkZiel(u, t, text) ?? text;
  });
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => code[+i]);
}

/** Markdown-Text (ohne Kopf) → Speicherformat. linkZiel(ziel, rohText, htmlText) → HTML oder null (dann nur Text). */
function markdownZuConfluence(md, linkZiel = () => null) {
  const il = (t) => inline(t, linkZiel);
  const zeilen = md.replace(/\r\n?/g, "\n").split("\n");
  const aus = [];
  let i = 0;
  const leer = (z) => /^\s*$/.test(z);
  const istListe = (z) => /^\s*([-*+]|\d+[.)])\s+/.test(z);
  const istTabellenKopf = (k, n) => /^\s*\|.*\|\s*$/.test(k) && n !== undefined && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(n);
  const zellen = (z) => z.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));

  while (i < zeilen.length) {
    const z = zeilen[i];
    if (leer(z)) { i++; continue; }

    const zaun = /^\s*(`{3,}|~{3,})\s*([\w+-]*)/.exec(z);
    if (zaun) {
      const buf = [];
      i++;
      while (i < zeilen.length && !zeilen[i].trim().startsWith(zaun[1])) buf.push(zeilen[i++]);
      i++;
      const sprache = zaun[2] ? `<ac:parameter ac:name="language">${esc(zaun[2])}</ac:parameter>` : "";
      aus.push(`<ac:structured-macro ac:name="code">${sprache}<ac:plain-text-body>${cdata(buf.join("\n"))}</ac:plain-text-body></ac:structured-macro>`);
      continue;
    }

    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(z);
    if (h) { aus.push(`<h${h[1].length}>${il(h[2])}</h${h[1].length}>`); i++; continue; }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(z)) { aus.push("<hr/>"); i++; continue; }

    if (istTabellenKopf(z, zeilen[i + 1])) {
      const kopf = zellen(z);
      i += 2;
      const rows = [];
      while (i < zeilen.length && /^\s*\|/.test(zeilen[i])) rows.push(zellen(zeilen[i++]));
      aus.push(
        `<table><tbody><tr>${kopf.map((c) => `<th>${il(c)}</th>`).join("")}</tr>` +
          rows.map((r) => `<tr>${kopf.map((_, k) => `<td>${il(r[k] ?? "")}</td>`).join("")}</tr>`).join("") +
          "</tbody></table>"
      );
      continue;
    }

    if (/^\s*>/.test(z)) {
      const buf = [];
      while (i < zeilen.length && /^\s*>/.test(zeilen[i])) buf.push(zeilen[i++].replace(/^\s*>\s?/, ""));
      aus.push(`<blockquote>${markdownZuConfluence(buf.join("\n"), linkZiel)}</blockquote>`);
      continue;
    }

    if (istListe(z)) {
      const eintraege = [];
      while (i < zeilen.length && (istListe(zeilen[i]) || (/^\s{2,}\S/.test(zeilen[i]) && eintraege.length))) {
        const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(zeilen[i]);
        if (m) eintraege.push({ tiefe: Math.floor(m[1].replace(/\t/g, "  ").length / 2), nummeriert: /\d/.test(m[2]), text: m[3] });
        else eintraege[eintraege.length - 1].text += " " + zeilen[i].trim(); // Folgezeile desselben Punkts
        i++;
      }
      // Verschachtelte Liste aufbauen
      let html = "";
      const stapel = []; // offene Listen: { nummeriert }
      const schliesse = () => { const l = stapel.pop(); html += `</li></${l.nummeriert ? "ol" : "ul"}>`; };
      for (const e of eintraege) {
        while (stapel.length > e.tiefe + 1) schliesse();
        if (stapel.length === e.tiefe + 1) html += "</li>";
        else { stapel.push({ nummeriert: e.nummeriert }); html += `<${e.nummeriert ? "ol" : "ul"}>`; }
        html += `<li>${il(e.text)}`;
      }
      while (stapel.length) schliesse();
      aus.push(html);
      continue;
    }

    const buf = [];
    while (i < zeilen.length && !leer(zeilen[i]) && !/^\s*(`{3,}|~{3,}|#{1,6}\s|>)/.test(zeilen[i]) && !istListe(zeilen[i]) && !istTabellenKopf(zeilen[i], zeilen[i + 1])) buf.push(zeilen[i++].trim());
    aus.push(`<p>${il(buf.join(" "))}</p>`);
  }
  return aus.join("\n");
}

/* ---------- docs/ einlesen ---------- */

function mdDateien(ordner) {
  return fs.readdirSync(ordner, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(ordner, e.name);
    return e.isDirectory() ? mdDateien(p) : e.name.toLowerCase().endsWith(".md") ? [p] : [];
  }).sort();
}

/** Liest docs/ und liefert Seiten { datei, rel, title, parent, markdown }. Titel müssen eindeutig sein. */
function seitenLesen(docsOrdner = DOCS) {
  const seiten = mdDateien(docsOrdner).map((datei) => {
    const { meta, body } = kopfLesen(fs.readFileSync(datei, "utf8"));
    let md = body;
    let title = meta.title;
    if (!title) {
      const h1 = /^#\s+(.+?)\s*#*\s*$/m.exec(md);
      if (!h1) throw new Error(`${datei}: kein Titel (weder "title:" im Kopf noch eine Überschrift "# …")`);
      title = h1[1];
    }
    // Eine führende H1, die dem Titel entspricht, entfällt (Confluence zeigt den Titel selbst an)
    md = md.replace(/^\s*#\s+(.+?)\s*#*\s*(\r?\n|$)/, (m, t) => (t.trim() === title ? "" : m));
    return { datei, rel: path.relative(path.join(docsOrdner, ".."), datei).split(path.sep).join("/"), title, parent: meta.parent || "", markdown: md };
  });
  const gesehen = new Map();
  for (const s of seiten) {
    if (gesehen.has(s.title)) throw new Error(`Doppelter Seitentitel "${s.title}": ${gesehen.get(s.title)} und ${s.rel}`);
    gesehen.set(s.title, s.rel);
  }
  // Eltern vor Kindern; Zyklen und unbekannte Eltern (dann in Confluence suchen) sind erlaubt bzw. führen zu einem Fehler
  const nachTitel = new Map(seiten.map((s) => [s.title, s]));
  const tiefe = (s, kette = []) => {
    if (kette.includes(s.title)) throw new Error(`Zyklische Elternseiten: ${[...kette, s.title].join(" → ")}`);
    const p = s.parent && nachTitel.get(s.parent);
    return p ? 1 + tiefe(p, [...kette, s.title]) : 0;
  };
  return seiten.map((s) => ({ s, t: tiefe(s) })).sort((a, b) => a.t - b.t || a.s.rel.localeCompare(b.s.rel)).map((x) => x.s);
}

/** Speicherformat einer Seite inkl. Hinweisbox "automatisch erzeugt". */
function seiteZuHtml(seite, alle, repoUrl) {
  const nachDatei = new Map(alle.map((s) => [path.posix.normalize(s.rel), s]));
  const linkZiel = (ziel, roh, text) => {
    if (/^https?:\/\//i.test(ziel) || /^mailto:/i.test(ziel)) return `<a href="${esc(ziel)}">${text}</a>`;
    const [datei] = ziel.split("#");
    if (!datei) return null; // reiner Anker: nur Text
    const rel = path.posix.normalize(path.posix.join(path.posix.dirname(seite.rel), datei));
    const ziel2 = nachDatei.get(rel);
    if (ziel2) return `<ac:link><ri:page ri:content-title="${esc(ziel2.title)}"/><ac:link-body>${text}</ac:link-body></ac:link>`;
    return null;
  };
  const quelle = repoUrl ? `<a href="${esc(repoUrl)}/blob/main/${esc(seite.rel)}">${esc(seite.rel)}</a>` : `<code>${esc(seite.rel)}</code>`;
  const hinweis =
    `<ac:structured-macro ac:name="info"><ac:rich-text-body><p>Diese Seite wird automatisch aus dem Repository erzeugt (${quelle}). ` +
    `Änderungen bitte dort machen – manuelle Änderungen in Confluence werden beim nächsten Lauf überschrieben.</p></ac:rich-text-body></ac:structured-macro>`;
  return hinweis + "\n" + markdownZuConfluence(seite.markdown, linkZiel);
}

/* ---------- Confluence-REST ---------- */

function client({ base, email, token }) {
  const auth = "Basic " + Buffer.from(`${email}:${token}`).toString("base64");
  const api = base.replace(/\/+$/, "") + "/wiki/rest/api";
  async function anfrage(methode, pfad, body, versuch = 0) {
    const r = await fetch(api + pfad, {
      method: methode,
      headers: { Authorization: auth, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 429 && versuch < 3) {
      await new Promise((ok) => setTimeout(ok, (Number(r.headers.get("retry-after")) || 5) * 1000));
      return anfrage(methode, pfad, body, versuch + 1);
    }
    if (!r.ok) throw new Error(`${methode} ${pfad} → HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return r.status === 204 ? null : r.json();
  }
  return {
    async finde(space, title) {
      const q = new URLSearchParams({ spaceKey: space, title, type: "page", expand: "version" });
      return (await anfrage("GET", `/content?${q}`)).results[0] || null;
    },
    neu: (space, title, html, parentId, nachricht) =>
      anfrage("POST", "/content", {
        type: "page", title, space: { key: space }, ...(parentId ? { ancestors: [{ id: String(parentId) }] } : {}),
        version: { message: nachricht },
        body: { storage: { value: html, representation: "storage" } },
      }),
    aendere: (seite, html, parentId, nachricht) =>
      anfrage("PUT", `/content/${seite.id}`, {
        id: seite.id, type: "page", title: seite.title, ...(parentId ? { ancestors: [{ id: String(parentId) }] } : {}),
        version: { number: seite.version.number + 1, message: nachricht },
        body: { storage: { value: html, representation: "storage" } },
      }),
  };
}

/** Synchronisiert alle Seiten. Eine unveränderte Seite (gleicher Hash in der letzten Versionsnachricht) wird übersprungen. */
async function sync(seiten, cfg, protokoll = console.log) {
  const c = client(cfg);
  const ids = new Map(); // Titel → Confluence-ID
  const repoUrl = cfg.repoUrl;
  let neu = 0, geaendert = 0, gleich = 0;
  for (const s of seiten) {
    const html = seiteZuHtml(s, seiten, repoUrl);
    const nachricht = "Repo-Sync " + crypto.createHash("sha256").update(html).digest("hex").slice(0, 16);
    let parentId = cfg.parentId || "";
    if (s.parent) {
      parentId = ids.get(s.parent) || (await c.finde(cfg.space, s.parent))?.id;
      if (!parentId) throw new Error(`${s.rel}: Elternseite "${s.parent}" gibt es weder in docs/ noch in Space ${cfg.space}`);
    }
    const vorhanden = await c.finde(cfg.space, s.title);
    if (!vorhanden) {
      ids.set(s.title, (await c.neu(cfg.space, s.title, html, parentId, nachricht)).id);
      protokoll(`neu       ${s.title}`); neu++;
    } else {
      ids.set(s.title, vorhanden.id);
      if (vorhanden.version?.message === nachricht) { protokoll(`unverändert ${s.title}`); gleich++; continue; }
      await c.aendere(vorhanden, html, parentId, nachricht);
      protokoll(`aktualisiert ${s.title}`); geaendert++;
    }
  }
  protokoll(`Fertig: ${neu} neu, ${geaendert} aktualisiert, ${gleich} unverändert.`);
}

/* ---------- Aufruf ---------- */

async function main() {
  const args = process.argv.slice(2);
  const seiten = seitenLesen();
  if (!seiten.length) throw new Error("docs/ enthält keine .md-Dateien");
  const repoUrl = process.env.GITHUB_REPOSITORY ? `${process.env.GITHUB_SERVER_URL || "https://github.com"}/${process.env.GITHUB_REPOSITORY}` : "";
  if (args.includes("--dry-run")) {
    const o = args.indexOf("--out");
    const ordner = o >= 0 ? args[o + 1] : "";
    if (ordner) fs.mkdirSync(ordner, { recursive: true });
    for (const s of seiten) {
      const html = seiteZuHtml(s, seiten, repoUrl);
      console.log(`${s.title}${s.parent ? `  (unter "${s.parent}")` : ""}  ← ${s.rel}  [${html.length} Zeichen]`);
      if (ordner) fs.writeFileSync(path.join(ordner, s.rel.replace(/^docs\//, "").replace(/[\\/]/g, "__").replace(/\.md$/i, ".html")), html);
    }
    return;
  }
  const fehlt = ["CONFLUENCE_BASE_URL", "CONFLUENCE_SPACE", "CONFLUENCE_EMAIL", "CONFLUENCE_TOKEN"].filter((k) => !process.env[k]);
  if (fehlt.length) throw new Error(`Umgebungsvariablen fehlen: ${fehlt.join(", ")}`);
  await sync(seiten, {
    base: process.env.CONFLUENCE_BASE_URL, space: process.env.CONFLUENCE_SPACE,
    email: process.env.CONFLUENCE_EMAIL, token: process.env.CONFLUENCE_TOKEN,
    parentId: process.env.CONFLUENCE_PARENT_ID || "", repoUrl,
  });
}

module.exports = { kopfLesen, markdownZuConfluence, seitenLesen, seiteZuHtml, sync };

if (require.main === module) {
  main().catch((e) => { console.error("FEHLER:", e.message); process.exit(1); });
}
