---
title: Nachspielzeit – Wie diese Doku entsteht
parent: Nachspielzeit – Übersicht
---

# Nachspielzeit – Wie diese Doku entsteht

Die Seiten in diesem Confluence-Bereich werden **automatisch aus dem Repository erzeugt**. Quelle sind die Markdown-Dateien in `docs/`. Manuelle Änderungen in Confluence werden beim nächsten Lauf überschrieben.

## Ablauf

1. Eine Änderung an `docs/**` wird auf `main` gepusht.
2. Der Workflow „Confluence-Doku“ startet `scripts/confluence-sync.js`.
3. Das Script wandelt jede Markdown-Datei ins Confluence-Format um und legt die Seite an oder aktualisiert sie. Unveränderte Seiten werden übersprungen.

## Seiten anlegen oder ändern

- Neue Seite: neue `.md`-Datei in `docs/`. Der Titel steht im Kopf (`title:`) oder ist die erste Überschrift.
- Unterseite: im Kopf `parent: Titel der Elternseite`.
- Links auf andere Seiten: relative Links auf die `.md`-Datei, zum Beispiel `[Betrieb](betrieb.md)`.
- Seiten, die aus `docs/` verschwinden, werden in Confluence **nicht** gelöscht.

## Einrichtung (einmalig)

- GitHub-Secrets `ATLASSIAN_EMAIL` und `ATLASSIAN_API_TOKEN` anlegen.
- Optional GitHub-Variablen `CONFLUENCE_BASE_URL` und `CONFLUENCE_SPACE`. Standard im Workflow: `https://davidhille.atlassian.net` und Space `SVH`.
- Lokal prüfen ohne Zugangsdaten: `node scripts/confluence-sync.js --dry-run --out /tmp/confluence`.
