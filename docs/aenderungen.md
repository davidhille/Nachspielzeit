---
title: Nachspielzeit – Änderungsprotokoll
parent: Nachspielzeit – Übersicht
---

# Nachspielzeit – Änderungsprotokoll

Neueste Einträge oben. Wird am Ende jeder Aufgabe ergänzt.

## 2026-12-07

- Trainer-App, Kopfzeile: Ist die Eltern-Seite eingerichtet (Link vorhanden, Funktion „Eltern-Seite“ an), erscheint neben „Abmelden“ ein Symbol, das die Eltern-Seite in einem neuen Tab öffnet. Bisher kam man nur über Setup → Eltern-Seite dorthin. Keine Datenbank-Änderung.

## 2026-11-27

- Trainer-App, Home: Die Saison-Auswahl sitzt jetzt direkt im Titel der Karte „Saison …“ (Drop-down rechts, nur bei Daten aus mehr als einer Saison). Die bisherige Auswahl in der Filterzeile entfällt, der Monat bleibt dort.

- Saison-Anzeige in der Trainer-App einheitlich als „2026/27“ (vorher teils „2026/2027“). Eltern-Seite und Sammelkarten-Bilder unverändert.

- Namensplan je Team (Zweig `feature/namensplan`, noch nicht auf `main`): In den Team-Einstellungen unter „Teamname je Saison“ lässt sich je Saison ein Name eintragen (z. B. „U9 (1)“). Die App zeigt den Namen der Saison, die gerade angezeigt wird (in der Sommerpause bleibt der alte stehen); vor dem ersten Eintrag gilt der Teamname aus der Teamverwaltung. „Nächste Saison vorschlagen“ zählt die Klasse hoch („U9 (1)“ → „U10 (1)“). Gilt für Trainer-App, Karten und Eltern-Seite. Die Team-ID bleibt unverändert. Neue Funktionen `teamNameFuerSaison` und `naechsterTeamName` in `js/logik.js` mit Tests. In der Übersicht der Trainer-App zeigen Saison-Titel, Saison-Auswahl und Mannschaftsbild den Namen der gewählten Saison, auch bei alten Saisons.

- Saison mit genauem Datum (Zweig `feature/saison-daten`, noch nicht auf `main`): In den Team-Einstellungen unter „Saison“ lassen sich Saisons mit Beginn und Ende als Datum eintragen. Für diese Saisons gelten die Daten, für alle anderen weiter der Zeitraum in Monaten. Trainings, Spieltage, Bilanz und Karten richten sich nach dem Datum; die Monatsentwicklung gehört zu der Saison, in der der 15. des Monats liegt. Außerhalb einer so festgelegten Saison ist Pause, die Eltern sehen dann die zuletzt beendete Saison. Ohne Einträge ändert sich nichts. Neue Zuordnung `seasonKeyOf` (Datum oder Monat) in `js/logik.js`, mit Tests. Gespeichert in den Team-Einstellungen (`config.saisons`), keine Datenbank-Änderung.

- Admin → Zugänge: Bei jedem Trainer-Code lässt sich das Team ändern (Button „Team ändern“ mit Teamliste je Verein, danach Rückfrage). Der Code bleibt gleich, der Trainer öffnet danach das neue Team. Vereins-Admins können nur Teams des eigenen Vereins wählen. Keine Datenbank-Änderung nötig.

- Admin: Teams lassen sich jetzt direkt löschen („Löschen“, ohne vorher zu archivieren; das Archivieren bleibt als eigene Funktion). Vereine lassen sich auch mit Teams löschen: erst Rückfrage mit der Liste der Teams, dann Vereinsname eintippen. Das Team u8 bleibt geschützt, ein Verein mit u8 lässt sich nicht löschen. Keine Datenbank-Änderung nötig.

- Adressen: Das Team einer Trainer-Anmeldung kommt jetzt aus dem Zugangscode, nicht mehr aus der Adresse. Dadurch öffnet jede Adresse unter `*.nachspielzeit.app` (Vereinsadresse wie `svh.…`, neutrale Adresse wie `app.…`, bisherige Team-Adressen wie `u8.…`) das richtige Team; die Fehlermeldung „Dieser Code gehört zu einem anderen Team“ entfällt. Admin-Codes ändern das Team nicht (weiter `?team=…` bzw. Team-Auswahl), Admin-Codes gehören auf `admin.nachspielzeit.app`. Die Anmeldeseite zeigt „Trainer-Anmeldung“ statt „Team U8“. Die kurz vorher eingeführte Zuordnung `u9` → `u8` ist wieder entfernt. Cloudflare: Platzhalter-DNS-Eintrag und Route `*.nachspielzeit.app/*` sind eingerichtet. Admin-Codes auf einer Adresse ohne echtes Team (z. B. `svh.…`) öffnen das erste vorhandene Team statt eines leeren Phantom-Teams.

- Saisonwechsel vorbereitet: Die Elternseite zeigt nur noch die aktuelle Saison (in der Sommerpause die zuletzt beendete). Spieltagskarten, Bilanz und Sammelkarten richten sich danach, der Umschalter „Gesamt“ bei der Bilanz pro Gegner entfällt. Spieltage, Turniere usw. werden pro Saison neu ab 1 nummeriert. Neue Funktion `anzeigeSaison` in `js/logik.js`, mit Test. Heute ohne sichtbare Änderung, weil alle Spieltage in der Saison 2026/27 liegen.

- Offenen Punkt „U8-Übungsfilter“ gestrichen (Bedeutung nicht mehr bekannt, kein Wunschfilter).

## 2026-11-26

- Eltern-Seite (Vorschau): Spieltagskarten zeigen kein „U8“ mehr neben dem Vereinslogo auf dem Foto. Inzwischen auch auf der freigegebenen Seite übernommen.

## 2026-11-22

- Doku-Sync eingeführt: Seiten in Confluence entstehen aus `docs/**` per Script und GitHub-Workflow, siehe [Wie diese Doku entsteht](doku-sync.md). Die Confluence-URL ist als Standard im Workflow hinterlegt.
