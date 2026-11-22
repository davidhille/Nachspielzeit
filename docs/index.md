---
title: Nachspielzeit – Übersicht
---

# Nachspielzeit – Übersicht

Web-App zur Spielerbewertung für Jugendmannschaften (SV Heimstetten): Spielerbewertung, Spieltage, Sammelkarten und Administration. Mehrere Teams (Mandanten) werden über `team_id` getrennt.

## Aufbau

| Teil | Ort |
|---|---|
| App | `src/app.jsx` → `app.<Hash>.js`, Gerüst `index.html` |
| Rechenlogik | `js/logik.js` (Punkte, Saison, Karten) |
| Sitzung und Datenzugriff | `js/sitzung.js`, `js/db.js` |
| Datenbank | Supabase (Postgres, REST), Schema in `supabase/` |
| Fotos | Supabase-Storage-Bucket `profilbilder` |
| Hosting | Cloudflare Workers, Deployment per `git push origin main` |

## Adressen

- Trainer-App: `u8.nachspielzeit.app` (Team aus dem Hostnamen oder `?team=`)
- Administration: `admin.nachspielzeit.app`

## Weiterführend

- [Betrieb](betrieb.md): Backup, Löschkonzept, Fehlerprotokoll, Datenschutz
- [Änderungsprotokoll](aenderungen.md): was sich wann geändert hat
- [Wie diese Doku entsteht](doku-sync.md)
