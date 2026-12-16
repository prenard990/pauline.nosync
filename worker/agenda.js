// Réservation automatique : les créneaux libres sont calculés à partir de l'agenda Google de Pauline.
// Un petit script Google (Apps Script, installé par Pauline et affiché par l'application « Mes bilans »)
// renvoie seulement les moments occupés des prochaines semaines, sans titre ni détail :
//   { ok: 1, ev: [{ d: 'AAAA-MM-JJTHH:MM', f: 'AAAA-MM-JJTHH:MM', t: 's' | 'a' | 'e', j: 0 | 1 }] }
//   t : s = service en restauration (couleur rouge-orangé dans l'agenda) · a = appel · e = autre événement · j = journée entière
// Clés KV : cfg:agenda (adresse du script, jeton, règles) · cfg:occupe (séances prévues dans l'application,
// date et durée seulement) · cfg:confirmes (créneaux réservés en ligne puis confirmés).
// Toutes les heures sont des heures de Paris, comparées en minutes (« heure murale »).

export const REGLES = {
  jours: [1, 2, 3, 4, 5, 6],   // lundi → samedi
  debut: '09:00', fin: '19:00', // la séance commence au plus tôt à 9h et se termine au plus tard à 19h
  duree: 60,                    // durée d'une séance réservée en ligne
  pas: 30,                      // un départ proposé toutes les 30 minutes
  route: 30,                    // trajet avant chaque service et chaque séance
  retard: 30,                   // retard possible à la fin d'un service
  pause: 30,                    // pause après chaque séance (un service a déjà son retard possible)
  semaines: 4,                  // jusqu'où l'on peut réserver
  delai: 48,                    // au plus tard … heures avant
};
const borne = (v, min, max, def) => { const n = Math.round(+v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def; };
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function nettoyerRegles(r) {
  r = r && typeof r === 'object' ? r : {};
  const D = REGLES;
  const jours = Array.isArray(r.jours) ? [...new Set(r.jours.map(Number).filter((j) => j >= 0 && j <= 6))].sort() : D.jours;
  return {
    jours, debut: HM.test(r.debut) ? r.debut : D.debut, fin: HM.test(r.fin) ? r.fin : D.fin,
    duree: borne(r.duree, 15, 240, D.duree), pas: borne(r.pas, 15, 120, D.pas),
    route: borne(r.route, 0, 120, D.route), retard: borne(r.retard, 0, 120, D.retard), pause: borne(r.pause, 0, 120, D.pause),
    semaines: borne(r.semaines, 1, 12, D.semaines), delai: borne(r.delai, 0, 336, D.delai),
  };
}

// « AAAA-MM-JJTHH:MM » ⇄ minutes
const enMin = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13) || 0, +s.slice(14, 16) || 0) / 60000;
const deMin = (m) => new Date(m * 60000).toISOString().slice(0, 16);
const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
export function maintenantParis() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export async function lireConfig(env) { return (await env.DEMANDES.get('cfg:agenda', 'json')) || null; }
export const agendaActif = (cfg) => !!(cfg && cfg.on && cfg.url && cfg.k);

// moments occupés de l'agenda Google : gardés 5 minutes en cache pour ne pas interroger Google à chaque visite ;
// relus en direct (frais) au moment où un client envoie sa demande, pour qu'un service ajouté entre-temps soit compté
async function occupationGoogle(cfg, frais = false) {
  const R = nettoyerRegles(cfg.regles);
  const url = `${cfg.url}?k=${encodeURIComponent(cfg.k)}&j=${(R.semaines * 7) + 2}`;
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cle = new Request('https://agenda.cache/' + encodeURIComponent(cfg.url) + '/' + R.semaines);
  if (cache && !frais) { const hit = await cache.match(cle); if (hit) return hit.json(); }
  let data;
  try {
    const r = await fetch(url, { redirect: 'follow', headers: { Accept: 'application/json' } });
    data = await r.json();
  } catch { throw new Error('L’agenda Google ne répond pas (adresse du script incorrecte ou script non déployé « Tout le monde »).'); }
  if (!data || !data.ok || !Array.isArray(data.ev)) throw new Error(data && data.erreur ? 'Script Google : ' + data.erreur : 'Réponse inattendue du script Google.');
  const ev = data.ev.filter((e) => e && LOCAL.test(e.d) && LOCAL.test(e.f)).slice(0, 2000)
    .map((e) => ({ d: e.d, f: e.f, t: ['s', 'a', 'e'].includes(e.t) ? e.t : 'e', j: e.j ? 1 : 0 }));
  if (cache) await cache.put(cle, new Response(JSON.stringify(ev), { headers: { 'Cache-Control': 'max-age=300', 'Content-Type': 'application/json' } }));
  return ev;
}

// calcule les créneaux libres. demandes = demandes en attente (r:…), toujours comptées comme occupées
export async function creneauxAuto(env, cfg, demandes = [], frais = false) {
  const R = nettoyerRegles(cfg.regles);
  const [ev, occupe, confirmes] = await Promise.all([
    occupationGoogle(cfg, frais),
    env.DEMANDES.get('cfg:occupe', 'json'), env.DEMANDES.get('cfg:confirmes', 'json'),
  ]);
  // service : [début − route, fin + retard] · séance : [début − route, fin + pause] · appel ou autre : sa durée
  const blocs = [];
  const jours = new Set();
  for (const e of ev) {
    if (e.j) { for (let d = enMin(e.d.slice(0, 10) + 'T00:00'); d < enMin(e.f); d += 1440) jours.add(deMin(d).slice(0, 10)); continue; }
    const route = e.t === 's' ? R.route : 0, apres = e.t === 's' ? R.retard : 0;
    blocs.push([enMin(e.d) - route, enMin(e.f) + apres]);
  }
  const seance = (start, duree) => { if (LOCAL.test(start)) blocs.push([enMin(start) - R.route, enMin(start) + (+duree || 60) + R.pause]); };
  (occupe || []).forEach((s) => seance(s.start, s.duree));
  (confirmes || []).forEach((s) => seance(s.start, s.duree));
  demandes.forEach((r) => r.slot && seance(r.slot.start, r.slot.duree));

  const now = maintenantParis();
  const auPlusTot = enMin(now) + R.delai * 60;
  const [h1, m1] = R.debut.split(':').map(Number), [h2, m2] = R.fin.split(':').map(Number);
  const out = [];
  for (let i = 0; i <= R.semaines * 7; i++) {
    const jour = deMin(enMin(now.slice(0, 10) + 'T00:00') + i * 1440).slice(0, 10);
    if (!R.jours.includes(new Date(jour + 'T12:00Z').getUTCDay()) || jours.has(jour)) continue;
    const j0 = enMin(jour + 'T00:00');
    for (let s = j0 + h1 * 60 + m1; s + R.duree <= j0 + h2 * 60 + m2; s += R.pas) {
      if (s < auPlusTot) continue;
      const a = s - R.route, b = s + R.duree + R.pause;
      if (blocs.some(([x, y]) => a < y && x < b)) continue;
      const start = deMin(s);
      out.push({ id: 'a' + start.replace(/\D/g, ''), start, duree: R.duree, lieu: '' });
    }
  }
  return out;
}

// --- côté application (clé secrète) ---
const URL_SCRIPT = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/;
export async function putAgenda(request, env, readJson, json, CORS) {
  const body = await readJson(request, 5000);
  if (!body) return json({ message: 'Format invalide' }, 400, CORS);
  const old = (await lireConfig(env)) || {};
  const url = body.url === undefined ? old.url : String(body.url || '').trim();
  if (body.url !== undefined && url && !URL_SCRIPT.test(url)) return json({ message: 'L’adresse doit être celle de l’application Web du script, qui commence par https://script.google.com/macros/s/ et se termine par /exec.' }, 400, CORS);
  const k = body.k === undefined ? old.k : String(body.k || '').slice(0, 80);
  const cfg = { on: body.on === undefined ? !!old.on : !!body.on, url: url || '', k: k || '', regles: nettoyerRegles(body.regles || old.regles) };
  if (agendaActif(cfg)) {
    try { await creneauxAuto(env, cfg, [], true); } catch (err) { return json({ message: err.message }, 400, CORS); }
  }
  await env.DEMANDES.put('cfg:agenda', JSON.stringify(cfg));
  return json({ success: true }, 200, CORS);
}
export async function getAgenda(env, demandes, json, CORS) {
  const cfg = await lireConfig(env);
  const regles = nettoyerRegles(cfg && cfg.regles);
  let creneaux = [], erreur = '';
  if (agendaActif(cfg)) { try { creneaux = await creneauxAuto(env, { ...cfg, regles }, demandes, true); } catch (err) { erreur = err.message; } }
  return json({ on: !!(cfg && cfg.on), url: (cfg && cfg.url) || '', regles, creneaux, erreur }, 200, CORS);
}
// séances prévues dans l'application (date, heure, durée : rien d'autre)
export async function putOccupe(request, env, readJson, json, CORS) {
  const body = await readJson(request, 60_000);
  if (!body || !Array.isArray(body.seances)) return json({ message: 'Format invalide' }, 400, CORS);
  const now = maintenantParis().slice(0, 10);
  const L = body.seances.slice(0, 500).map((s) => ({ start: String(s.start || '').slice(0, 16), duree: borne(s.duree, 15, 480, 60) }))
    .filter((s) => LOCAL.test(s.start) && s.start.slice(0, 10) >= now);
  await env.DEMANDES.put('cfg:occupe', JSON.stringify(L));
  return json({ success: true, seances: L.length }, 200, CORS);
}
// un créneau automatique confirmé reste occupé (même si la séance n'est pas encore dans l'agenda Google)
export async function noterConfirme(env, slot) {
  const now = maintenantParis().slice(0, 10);
  const L = ((await env.DEMANDES.get('cfg:confirmes', 'json')) || []).filter((s) => s.start.slice(0, 10) >= now);
  if (!L.some((s) => s.start === slot.start)) L.push({ start: slot.start, duree: slot.duree });
  await env.DEMANDES.put('cfg:confirmes', JSON.stringify(L.slice(-300)));
}
