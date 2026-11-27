/* Nachspielzeit – reine Rechenlogik (Punkte, Saison, Karten).
   Wird als klassisches Skript vor der App geladen und von den Tests direkt geprüft (tools/test).
   Keine Abhängigkeit zu React, Datenbank oder Sitzung. Änderungen an Gewichtungen nur nach Rückfrage. */

/* ---------- Konstanten ---------- */
const KARTEN = { keine: 0, gelb: -0.5, blau: -1.0, rot: -2.0 };

const TEILNAHME = {
  anwesend: 0.5,
  anwesend_nicht_angemeldet: 0.25, // 0,5 Anwesenheit − 0,25 Abzug
  verspaetet: 0.25, // 0,5 Anwesenheit − 0,25 Abzug
  verspaetet_nicht_angemeldet: 0, // 0,5 − 0,25 (verspätet) − 0,25 (nicht angemeldet)
  unentschuldigt: -0.25,
  entschuldigt: 0,
};

/* Saison: Standard September bis Juli, die Monate dazwischen sind Sommerpause (Einstellungen pro Team) */
let SAISON = { start: 9, ende: 7 };
/* Saisons mit genauem Datum (Einstellungen pro Team): [{ von: "JJJJ-MM-TT", bis: "JJJJ-MM-TT" }], aufsteigend nach Beginn.
   Für Saisons mit Eintrag gilt dieses Datum, für alle anderen die Monatsregel oben. Leer = nur die Monatsregel. */
let SAISONEN = [];
const saisonSchluessel = (x) => `${x.von.slice(0, 4)}-${Number(x.von.slice(0, 4)) + 1}`;

/* Saison zu einem Datum ("JJJJ-MM-TT") oder Monat ("JJJJ-MM"; ein Monat zählt zu der Saison, in der sein 15. liegt).
   Ergibt z. B. "2026-2027" oder null (Sommerpause). Liegt das Datum außerhalb einer Saison, die mit genauem Datum festgelegt ist,
   aber in deren Monatszeitraum, ist es Pause (null). */
function seasonKeyOf(datum) {
  const s = String(datum);
  const tag = s.length >= 10 ? s.slice(0, 10) : s.slice(0, 7) + "-15";
  const treffer = SAISONEN.find((x) => tag >= x.von && tag <= x.bis);
  if (treffer) return saisonSchluessel(treffer);
  const [y, m] = s.slice(0, 7).split("-").map(Number);
  let k = null;
  if (m >= SAISON.start) k = `${y}-${y + 1}`;
  else if (m <= SAISON.ende) k = `${y - 1}-${y}`;
  if (k && SAISONEN.some((x) => saisonSchluessel(x) === k)) return null;
  return k;
}

/* Saison, die die Eltern sehen: die laufende, in der Sommerpause die zuletzt beendete. Eingabe "JJJJ-MM" oder "JJJJ-MM-TT". */
function anzeigeSaison(datum) {
  const k = seasonKeyOf(datum);
  if (k) return k;
  const s = String(datum);
  const tag = s.length >= 10 ? s.slice(0, 10) : s.slice(0, 7) + "-15";
  const vorher = SAISONEN.filter((x) => x.bis < tag);
  if (vorher.length > 0) return saisonSchluessel(vorher[vorher.length - 1]);
  const [y, m] = s.slice(0, 7).split("-").map(Number);
  return m > SAISON.ende && m < SAISON.start ? `${y - 1}-${y}` : null;
}

function trainingPunkte(entry) {
  return (Number(entry.vorkommnis) || 0) + KARTEN[entry.karte] + TEILNAHME[entry.teilnahme];
}

function basisNachMonat(playerId, basis, entwicklungen, monatKey) {
  // Eine Monatsentwicklung wirkt laut UI-Hinweis "ab dem Folgemonat" — also
  // dieselbe exklusive Grenze wie aktuelleBasis, nicht inklusive des eigenen Monats.
  const grund = Number(basis[playerId]) || 0;
  const bonus = entwicklungen
    .filter((e) => e.playerId === playerId && e.month < monatKey)
    .reduce((sum, e) => sum + Number(e.punkte || 0), 0);
  return grund + bonus;
}

function aktuelleBasis(playerId, basis, entwicklungen, biMonatKeyExklusiv) {
  const grund = Number(basis[playerId]) || 0;
  const bonus = entwicklungen
    .filter((e) => e.playerId === playerId && e.month < biMonatKeyExklusiv)
    .reduce((sum, e) => sum + Number(e.punkte || 0), 0);
  return grund + bonus;
}

/* Teamname je Saison. Namensplan: [{ saison: "2027-2028", name: "U9 (1)" }].
   Es gilt der letzte Eintrag, dessen Saison nicht nach der gefragten liegt; davor (oder ohne Plan) der Grundname. */
function teamNameFuerSaison(grundName, plan, saison) {
  const liste = (Array.isArray(plan) ? plan : [])
    .filter((x) => x && typeof x.saison === "string" && typeof x.name === "string" && x.name.trim())
    .sort((a, b) => a.saison.localeCompare(b.saison));
  let treffer = null;
  if (saison) liste.forEach((x) => { if (x.saison <= saison) treffer = x; });
  return treffer ? treffer.name.trim() : grundName;
}

/* Vorschlag fürs Aufrücken: erste Zahl im Namen um 1 erhöhen, Rest bleibt ("U9 (1)" → "U10 (1)"); null ohne Zahl */
function naechsterTeamName(name) {
  const m = /^(.*?)(\d+)(.*)$/.exec(String(name || ""));
  return m ? `${m[1]}${Number(m[2]) + 1}${m[3]}` : null;
}

/* Monatsbewertung (0-100): Punkte des Monats im Verhältnis zum Maximum (0,5 je Training); null ohne Trainings */
function monatsBewertungProzent(eintraege, monatKey) {
  const im = eintraege.filter((t) => t.date.slice(0, 7) === monatKey);
  if (im.length === 0) return null;
  const punkte = im.reduce((sum, t) => sum + trainingPunkte(t), 0);
  return Math.round(Math.max(0, Math.min(1, punkte / (im.length * Math.max(0.01, TEILNAHME.anwesend)))) * 100);
}

function kartenZaehlen(eintraege) {
  const z = { gelb: 0, blau: 0, rot: 0 };
  eintraege.forEach((t) => { if (z[t.karte] !== undefined) z[t.karte]++; });
  return z;
}

/* Torprotokoll eines Spiels: Einträge in Reihenfolge, je { typ: "wir" | "eigen" | "gegner", playerId? }.
   "eigen" = Eigentor des Gegners (zählt für uns). torfolgeStand ergänzt den Spielstand nach jedem Tor (wir/gegner). */
function torfolgeStand(folge) {
  let wir = 0;
  let gegner = 0;
  return (folge || []).map((e) => {
    if (e.typ === "gegner") gegner++;
    else wir++;
    return { ...e, wir, gegner };
  });
}

/* Das Protokoll gilt nur, wenn es zum Ergebnis passt: Anzahl unserer Tore (inkl. Eigentore) und der Gegner-Tore stimmen. */
function torfolgePasst(folge, ourGoals, theirGoals) {
  const l = folge || [];
  if (l.length === 0) return false;
  const gegner = l.filter((e) => e.typ === "gegner").length;
  return l.length - gegner === (Number(ourGoals) || 0) && gegner === (Number(theirGoals) || 0);
}

/* Spielminute eines Tors aus den gespielten Sekunden: 0:00–0:59 = 1., danach "12+2'" in der Nachspielzeit.
   spielzeitMin = geplante Spielzeit des Spieltags. */
function spielminute(sek, spielzeitMin) {
  const gesamt = Math.max(1, Number(spielzeitMin) || 12);
  const m = Math.floor(Math.max(0, Number(sek) || 0) / 60) + 1;
  return m > gesamt ? `${gesamt}+${m - gesamt}'` : `${m}'`;
}

/* Bilanz pro Gegner: Punkte wie in der Liga (Sieg 3, Unentschieden 1, Niederlage 0) */
const GEGNER_PUNKTE = { sieg: 3, unentschieden: 1, niederlage: 0 };
function gegnerPunkte(siege, unentschieden) {
  return (Number(siege) || 0) * GEGNER_PUNKTE.sieg + (Number(unentschieden) || 0) * GEGNER_PUNKTE.unentschieden;
}

/* Sortiert Zeilen der Gegnerbilanz nach einer Spalte (richtung "asc" | "desc").
   Schlüssel: name, spiele, siege, unentschieden, niederlagen, toreFuer, diff, punkte. Bei Gleichstand nach Name, damit die Reihenfolge stabil bleibt. */
function sortiereGegnerBilanz(zeilen, schluessel, richtung) {
  const wert = (z) => (schluessel === "diff" ? z.toreFuer - z.toreGegen : schluessel === "punkte" ? gegnerPunkte(z.siege, z.unentschieden) : z[schluessel]);
  const f = richtung === "asc" ? 1 : -1;
  return zeilen.slice().sort((a, b) => {
    const c = schluessel === "name" ? String(a.name).localeCompare(String(b.name), "de") : wert(a) - wert(b);
    return c !== 0 ? c * f : String(a.name).localeCompare(String(b.name), "de");
  });
}

/* Wechsel-Erinnerung am Spieltag. wert = Einstellung des Spieltags (null = Teamstandard, 0 = aus, sonst Minuten),
   standard = Teamstandard (null = automatisch: Spielzeit ÷ teiler, Standard 4). Ergebnis: Intervall in Minuten, 0 = keine Erinnerung. */
function wechselIntervallMin(wert, standard, spielzeitMin, teiler) {
  const w = wert === null || wert === undefined ? standard : wert;
  if (w === 0) return 0;
  if (w === null || w === undefined) return Math.max(1, Math.round((Number(spielzeitMin) || 12) / (Number(teiler) >= 1 ? Number(teiler) : 4)));
  return Number(w);
}

/* Nächster Wechsel (in gespielten Sekunden) nach sek; null, wenn keiner mehr vor Spielende liegt oder das Intervall aus ist */
function naechsterWechselSek(sek, intervallMin, spielzeitMin) {
  const iv = Math.round(Number(intervallMin) * 60);
  if (!(iv > 0)) return null;
  const n = (Math.floor(sek / iv) + 1) * iv;
  return n < (Number(spielzeitMin) || 12) * 60 ? n : null;
}

/* Rolle eines Zugangscodes aus der Antwort von check_access: Haupt-Admin (weder Team noch Verein),
   Vereins-Admin (nur Verein) oder Trainer (Team). Ungültige Angaben ergeben null. */
function zugangsRolle(info) {
  if (!info || !info.ok) return null;
  if (info.team_id) return "trainer";
  return info.verein_id ? "verein" : "haupt";
}
