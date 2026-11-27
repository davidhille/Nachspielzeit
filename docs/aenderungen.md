---
title: Nachspielzeit – Änderungsprotokoll
parent: Nachspielzeit – Übersicht
---

# Nachspielzeit – Änderungsprotokoll

Neueste Einträge oben. Wird am Ende jeder Aufgabe ergänzt.

## 2026-11-27

- Admin: Teams lassen sich jetzt direkt löschen („Löschen“, ohne vorher zu archivieren; das Archivieren bleibt als eigene Funktion). Vereine lassen sich auch mit Teams löschen: erst Rückfrage mit der Liste der Teams, dann Vereinsname eintippen. Das Team u8 bleibt geschützt, ein Verein mit u8 lässt sich nicht löschen. Keine Datenbank-Änderung nötig.

- Adressen vorbereitet: In `js/sitzung.js` ordnet `ADRESSEN` zusätzliche Adressen einem Team zu (`u9` → Team `u8`). Die Team-Kennung bleibt unverändert, `u8.nachspielzeit.app` bleibt gültig. Wirksam erst, wenn `u9.nachspielzeit.app` bei Cloudflare eingerichtet ist.

- Saisonwechsel vorbereitet: Die Elternseite zeigt nur noch die aktuelle Saison (in der Sommerpause die zuletzt beendete). Spieltagskarten, Bilanz und Sammelkarten richten sich danach, der Umschalter „Gesamt“ bei der Bilanz pro Gegner entfällt. Spieltage, Turniere usw. werden pro Saison neu ab 1 nummeriert. Neue Funktion `anzeigeSaison` in `js/logik.js`, mit Test. Heute ohne sichtbare Änderung, weil alle Spieltage in der Saison 2026/27 liegen.

- Offenen Punkt „U8-Übungsfilter“ gestrichen (Bedeutung nicht mehr bekannt, kein Wunschfilter).

## 2026-11-26

- Eltern-Seite (Vorschau): Spieltagskarten zeigen kein „U8“ mehr neben dem Vereinslogo auf dem Foto. Inzwischen auch auf der freigegebenen Seite übernommen.

## 2026-11-22

- Doku-Sync eingeführt: Seiten in Confluence entstehen aus `docs/**` per Script und GitHub-Workflow, siehe [Wie diese Doku entsteht](doku-sync.md). Die Confluence-URL ist als Standard im Workflow hinterlegt.
