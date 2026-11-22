---
title: Nachspielzeit – Betrieb
parent: Nachspielzeit – Übersicht
---

# Nachspielzeit – Betrieb

- **Backup:** Workflow „Supabase Backup“ im Repo `nachspielzeit-backup`, täglich (geplant 05:17 Uhr, GitHub startet den Lauf oft Stunden später). Er sichert Schema, Daten und verlinkte Bilder, bricht bei unplausiblen Dumps ab und meldet fehlende Bilder als Fehler. Stände älter als 90 Tage werden zu einem zusammengefasst.
- **Löschkonzept:** Austritt oder Widerruf führt in den Papierkorb, nach 30 Tagen kommt eine Erinnerung zum endgültigen Löschen (von Hand, Frist einstellbar). Aus dem Backup verschwinden gelöschte Daten nach spätestens ca. 90 Tagen.
- **Fehlerprotokoll:** anonyme Fehlermeldungen (ohne Namen und Codes) unter Administration → Fehler.
- **Datenschutz:** Einwilligung der Eltern, Verträge mit Dienstleistern und Hinweise für Eltern gehören dem Verein. Arbeitsunterlagen liegen nicht im Repo.
- **Prüfungen:** GitHub-Workflow „Prüfen“ (Syntax, Lint, Design-Check, Build-Prüfung, Tests) bei jedem Push auf `main`.

Zurück zur [Übersicht](index.md).
