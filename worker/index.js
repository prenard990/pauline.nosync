// Petit serveur Cloudflare devant le site statique.
// Il ne s'occupe que des adresses /api/* (voir run_worker_first dans wrangler.jsonc) ; tout le reste
// est servi tel quel depuis dist/.
//
//   POST   /api/demande        ← le formulaire de contact y enregistre chaque demande
//   GET    /api/demandes       → l'application « Mes bilans » relève les demandes (clé secrète requise)
//   DELETE /api/demandes/:id   → l'application supprime une demande une fois importée (clé secrète requise)
//
// Espace client (/espace-client/) :
//   PUT    /api/espaces             → l'application publie ou met à jour l'espace d'un client (clé secrète)
//   DELETE /api/espaces/:cle        → l'application retire l'espace d'un client (clé secrète)
//   GET/PUT /api/creneaux           → l'application lit / publie ses créneaux libres (clé secrète)
//   GET    /api/reservations        → l'application relève les demandes de réservation (clé secrète)
//   DELETE /api/reservations/:id    → … puis les efface une fois traitées (?liberer=1 : le créneau redevient libre)
//   POST   /api/espace/connexion    ← le client se connecte : nom de famille + nom du chien + code personnel
//   GET    /api/espace              → contenu de son espace (jeton de session)
//   POST   /api/espace/deconnexion
//   POST   /api/espace/reservation  ← le client demande un créneau ; DELETE /api/espace/reservation/:id l'annule
//   POST   /api/espace/suivi        ← entraînements faits et actions du plan cochées par le client
//   GET    /api/suivis              → l'application relève ces entraînements (clé secrète)
//   POST   /api/espace/journal      ← le foyer ajoute une note au journal de bord de son chien
//   DELETE /api/espace/journal/:id  ← le foyer retire une note
//   GET    /api/journaux            → l'application relève les journaux de bord (clé secrète)
//   GET/PUT /api/agenda             → réservation automatique d'après l'agenda Google : réglages et aperçu (clé secrète, voir agenda.js)
//   PUT    /api/agenda/occupe       → l'application envoie ses séances prévues (date et durée), comptées comme occupées
//
// Rédaction par l'IA (voir redaction-ia.js) :
//   POST   /api/redaction           → l'application fait rédiger le plan d'un bilan par Claude (clé secrète)
//
// Les demandes sont gardées au plus 90 jours, puis effacées automatiquement.

import { rediger, recuperer } from './redaction-ia.js';
import { lireConfig, agendaActif, creneauxAuto, putAgenda, getAgenda, putOccupe, noterConfirme } from './agenda.js';
import { estSpam } from '../src/lib/spam.js';

const KEEP_SECONDS = 60 * 60 * 24 * 90;
const MAX_BODY = 20_000;
const FIELDS = ['nom', 'email', 'tel', 'chien_nom', 'chien_age', 'chien_race', 'motif', 'offre', 'msg'];
// adresses autorisées à envoyer le formulaire (le site et le serveur de test local)
const ALLOWED_ORIGINS = [/^https:\/\/(www\.)?paulinerenard-educateurcanin\.fr$/, /^https:\/\/pauline-renard\.[\w-]+\.workers\.dev$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const allowedOrigin = (request) => {
  const o = request.headers.get('Origin') || '';
  return ALLOWED_ORIGINS.some((r) => r.test(o)) ? o : null;
};
// le formulaire est sur un autre domaine (Netlify) : autorisations d'envoi pour ce domaine seulement
const formCors = (origin) => ({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' });

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function isOwner(request, env) {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  return Boolean(env.DEMANDES_TOKEN) && token.length >= 24 && sameText(token, env.DEMANDES_TOKEN);
}

async function saveDemande(request, env) {
  const origin = allowedOrigin(request);
  if (!origin) return json({ success: false, message: 'Origine refusée' }, 403);
  const h = formCors(origin);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ success: false, message: 'Message trop long' }, 413, h);
  let body;
  try { body = JSON.parse(text); } catch { return json({ success: false, message: 'Format invalide' }, 400, h); }
  // anti-robots (on fait semblant d'accepter, pour ne pas les aider à s'adapter) :
  // - champ caché rempli, ou formulaire envoyé sans mesure du temps passé sur la page (dépôt direct) ou en moins de 3 secondes
  if (body._honey || !(+body._e >= 3000)) return json({ success: true }, 200, h);
  // - 5 demandes par heure au plus depuis la même adresse
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const nIp = +(await env.DEMANDES.get('rd:' + ip)) || 0;
  if (nIp >= 5) return json({ success: false, message: 'Trop de demandes envoyées : réessayez dans une heure ou écrivez-moi directement.' }, 429, h);
  await env.DEMANDES.put('rd:' + ip, String(nIp + 1), { expirationTtl: 3600 });
  const fields = {};
  for (const k of FIELDS) {
    const v = typeof body[k] === 'string' ? body[k].trim().slice(0, 5000) : '';
    if (v) fields[k] = v;
  }
  // téléphone obligatoire (au moins 10 chiffres) ; e-mail facultatif, mais valide s'il est donné
  const telOk = (fields.tel || '').replace(/\D/g, '').length >= 10;
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) delete fields.email;
  if (!telOk || !fields.msg) {
    return json({ success: false, message: 'Téléphone et message obligatoires' }, 400, h);
  }
  // - lien dans le message, le nom ou les champs du chien : publicité déposée directement sur le serveur par un robot
  //   (le 07/12/2026, « tarifs … à retrouver ici : https://… » arrivé dans Mes bilans sans e-mail). Un vrai visiteur
  //   passe par la page : son e-mail part quand même, seul l'enregistrement pour l'application est écarté.
  //   Aussi : faux numéro (1000000000) ou message en anglais (voir src/lib/spam.js, partagé avec la page).
  if (estSpam(fields)) return json({ success: true }, 200, h);
  // - même téléphone (ou e-mail) et même message dans les 24 h : gardé une seule fois
  const qui = (fields.tel || '').replace(/\D/g, '') || (fields.email || '').toLowerCase();
  const dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(qui + '|' + fields.msg.replace(/\s+/g, ' ').toLowerCase()));
  const dk = 'dh:' + [...new Uint8Array(dig)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (await env.DEMANDES.get(dk)) return json({ success: true }, 200, h);
  await env.DEMANDES.put(dk, '1', { expirationTtl: 60 * 60 * 24 });
  const now = new Date();
  // clé triable par date + partie aléatoire
  const id = `d:${now.getTime().toString().padStart(15, '0')}:${crypto.randomUUID().slice(0, 8)}`;
  await env.DEMANDES.put(id, JSON.stringify({ id, receivedAt: now.toISOString(), fields }), { expirationTtl: KEEP_SECONDS });
  return json({ success: true }, 200, h);
}

async function listDemandes(env, prefix = 'd:', name = 'demandes') {
  const keys = [];
  let cursor;
  do {
    const page = await env.DEMANDES.list({ prefix, cursor });
    keys.push(...page.keys.map((k) => k.name));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor && keys.length < 2000);
  const values = await Promise.all(keys.map((k) => env.DEMANDES.get(k, 'json')));
  return json({ [name]: values.filter(Boolean) }, 200, CORS);
}

/* ======================= Espace client ======================= */
// Clés KV : p:<cle> espace publié · s:<jeton> session · r:<date>:<id> demande de réservation · rl:<ip> essais de connexion
// cfg:creneaux créneaux libres · cfg:pris créneaux déjà demandés ({ idCréneau: idDemande })
// La clé d'un espace est calculée à partir des identifiants (HMAC avec la clé secrète) : rien ne se devine
// en lisant le stockage, et seul quelqu'un qui connaît les trois identifiants retrouve l'espace.
const ESPACE_SECONDS = 60 * 60 * 24 * 400;    // un espace non mis à jour pendant ~13 mois s'efface tout seul
const SESSION_SECONDS = 60 * 60 * 24 * 30;
const RL_SECONDS = 60 * 15, RL_MAX = 8;        // 8 essais ratés par quart d'heure et par adresse
const MAX_ESPACE = 400_000;
const normId = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const normCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const validKey = (k) => typeof k === 'string' && /^[0-9a-f]{64}$/.test(k);
const validToken = (t) => typeof t === 'string' && /^[\w-]{24,64}$/.test(t);

async function espaceKey(env, nom, chien, code) {
  const n = normId(nom), c = normId(chien), k = normCode(code);
  if (!n || !c || k.length < 6) return null;
  const mac = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.DEMANDES_TOKEN), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', mac, new TextEncoder().encode(`espace|${n}|${c}|${k}`));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function newToken() { const a = new Uint8Array(24); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function readJson(request, max = MAX_BODY) {
  const text = await request.text();
  if (text.length > max) return null;
  try { return JSON.parse(text); } catch { return null; }
}
async function listValues(env, prefix) {
  const keys = []; let cursor;
  do {
    const page = await env.DEMANDES.list({ prefix, cursor });
    keys.push(...page.keys.map((k) => k.name));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor && keys.length < 2000);
  return (await Promise.all(keys.map((k) => env.DEMANDES.get(k, 'json')))).filter(Boolean);
}
const nowLocal = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16); // marge d'une heure (heure de Paris approchée)
// créneau calculé depuis l'agenda Google (identifiant « a » + date et heure)
const estAuto = (id) => /^a\d{12}$/.test(id || '');
async function creneauxLibres(env, frais = false) {
  const cfg = await lireConfig(env);
  if (agendaActif(cfg)) { try { return await creneauxAuto(env, cfg, await listValues(env, 'r:'), frais); } catch (err) { console.error('agenda', err.message); return []; } }
  const [list, pris] = await Promise.all([env.DEMANDES.get('cfg:creneaux', 'json'), env.DEMANDES.get('cfg:pris', 'json')]);
  const now = nowLocal();
  return (list || []).filter((c) => c.start > now && !(pris || {})[c.id]).sort((a, b) => a.start.localeCompare(b.start));
}
async function setPris(env, fn) {
  const pris = (await env.DEMANDES.get('cfg:pris', 'json')) || {};
  fn(pris);
  await env.DEMANDES.put('cfg:pris', JSON.stringify(pris));
}

// --- côté application (clé secrète) ---
async function publishEspace(request, env) {
  const body = await readJson(request, MAX_ESPACE);
  if (!body || typeof body.contenu !== 'object' || !body.contenu) return json({ message: 'Format invalide' }, 400, CORS);
  const key = await espaceKey(env, body.nom, body.chien, body.code);
  if (!key) return json({ message: 'Identifiants incomplets (nom, chien, code de 6 caractères)' }, 400, CORS);
  if (typeof body.ref !== 'string' || !/^[\w-]{4,40}$/.test(body.ref)) return json({ message: 'Référence invalide' }, 400, CORS);
  await env.DEMANDES.put('p:' + key, JSON.stringify({ ref: body.ref, publishedAt: new Date().toISOString(), contenu: body.contenu }), { expirationTtl: ESPACE_SECONDS });
  // identifiants changés : l'ancien espace est retiré
  if (validKey(body.remplace) && body.remplace !== key) {
    await env.DEMANDES.delete('p:' + body.remplace);
    const t = await env.DEMANDES.get('t:' + body.remplace);     // les entraînements suivent le nouveau code
    if (t) { await env.DEMANDES.put('t:' + key, t, { expirationTtl: ESPACE_SECONDS }); await env.DEMANDES.delete('t:' + body.remplace); }
    // le journal de bord et ses photos aussi
    const j = await env.DEMANDES.get('j:' + body.remplace);
    if (j) { await env.DEMANDES.put('j:' + key, j, { expirationTtl: ESPACE_SECONDS }); await env.DEMANDES.delete('j:' + body.remplace); }
    for (let c, p; (p = await env.DEMANDES.list({ prefix: 'jp:' + body.remplace + ':', cursor: c })); c = p.cursor) {
      for (const x of p.keys) {
        const v = await env.DEMANDES.get(x.name, 'arrayBuffer');
        if (v) await env.DEMANDES.put('jp:' + key + x.name.slice(('jp:' + body.remplace).length), v, { expirationTtl: ESPACE_SECONDS });
        await env.DEMANDES.delete(x.name);
      }
      if (p.list_complete) break;
    }
  }
  return json({ success: true, cle: key }, 200, CORS);
}
async function putCreneaux(request, env) {
  const body = await readJson(request, 100_000);
  if (!body || !Array.isArray(body.creneaux)) return json({ message: 'Format invalide' }, 400, CORS);
  const creneaux = body.creneaux.slice(0, 300).map((c) => ({
    id: String(c.id || '').slice(0, 40), start: String(c.start || '').slice(0, 16),
    duree: Math.max(15, Math.min(480, +c.duree || 60)), lieu: String(c.lieu || '').slice(0, 120),
  })).filter((c) => /^[\w-]{4,40}$/.test(c.id) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(c.start));
  await env.DEMANDES.put('cfg:creneaux', JSON.stringify(creneaux));
  const ids = new Set(creneaux.map((c) => c.id));
  await setPris(env, (p) => { for (const k of Object.keys(p)) if (!ids.has(k)) delete p[k]; });
  return json({ success: true, creneaux: creneaux.length }, 200, CORS);
}

// --- côté client ---
async function getSession(request, env) {
  const t = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!validToken(t)) return null;
  const s = await env.DEMANDES.get('s:' + t, 'json');
  return s ? { ...s, token: t } : null;
}
async function connexion(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const rlKey = 'rl:' + ip;
  const essais = +(await env.DEMANDES.get(rlKey)) || 0;
  if (essais >= RL_MAX) return json({ message: 'Trop d’essais. Patientez un quart d’heure avant de réessayer.' }, 429);
  const body = await readJson(request, 2000);
  const key = body && await espaceKey(env, body.nom, body.chien, body.code);
  const espace = key && await env.DEMANDES.get('p:' + key, 'json');
  if (!espace) {
    await env.DEMANDES.put(rlKey, String(essais + 1), { expirationTtl: RL_SECONDS });
    return json({ message: 'Identifiants non reconnus. Vérifiez l’orthographe et le code reçu par e-mail.' }, 401);
  }
  const token = newToken();
  await env.DEMANDES.put('s:' + token, JSON.stringify({ key, ref: espace.ref }), { expirationTtl: SESSION_SECONDS });
  return json({ success: true, session: token });
}
async function lireEspace(env, s) {
  const espace = await env.DEMANDES.get('p:' + s.key, 'json');
  if (!espace) return null;
  const demandes = (await listValues(env, 'r:')).filter((r) => r.key === s.key)
    .map((r) => ({ id: r.id, start: r.slot.start, duree: r.slot.duree, lieu: r.slot.lieu, message: r.message, createdAt: r.createdAt }));
  const resa = espace.contenu.reservation !== false;
  const suivi = (await env.DEMANDES.get('t:' + s.key, 'json')) || { pratique: {}, plan: {} };
  const journal = (await journalDe(env, s.key)).entries || [];
  return { ...espace.contenu, publishedAt: espace.publishedAt, demandes, creneaux: resa ? await creneauxLibres(env) : [], suivi: { pratique: suivi.pratique, plan: suivi.plan, etapes: suivi.etapes || {} }, journal };
}
async function reserver(request, env, s) {
  const body = await readJson(request, 3000);
  if (!body || typeof body.creneau !== 'string') return json({ message: 'Format invalide' }, 400);
  const espace = await env.DEMANDES.get('p:' + s.key, 'json');
  if (!espace) return json({ message: 'Espace introuvable' }, 401);
  if (espace.contenu.reservation === false) return json({ message: 'La réservation en ligne n’est pas ouverte pour vous : contactez-moi directement.' }, 403);
  const mine = (await listValues(env, 'r:')).filter((r) => r.key === s.key);
  if (mine.length >= 3) return json({ message: 'Vous avez déjà 3 demandes en attente : je reviens vers vous très vite.' }, 429);
  const slot = (await creneauxLibres(env, true)).find((c) => c.id === body.creneau);
  if (!slot) return json({ message: 'Ce créneau vient d’être pris ou n’est plus disponible. Choisissez-en un autre.' }, 409);
  const c = espace.contenu;
  const now = new Date();
  const id = `r:${now.getTime().toString().padStart(15, '0')}:${crypto.randomUUID().slice(0, 8)}`;
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1000) : '';
  await env.DEMANDES.put(id, JSON.stringify({ id, key: s.key, ref: s.ref, slot, message, chien: c.chien || '', client: c.client || '', createdAt: now.toISOString() }), { expirationTtl: KEEP_SECONDS });
  if (!estAuto(slot.id)) await setPris(env, (p) => { p[slot.id] = id; });
  return json({ success: true });
}
// entraînements à la maison : t:<cle> = { ref, pratique: { idExercice: [dates] }, plan: { case: true },
//   etapes: { idExercice: { v: étapes validées, at: moment de la dernière validation, h: [jour de validation de chaque étape] } }, updatedAt }
const isDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
async function saveSuivi(request, env, s) {
  const body = await readJson(request, 40_000);
  if (!body) return json({ message: 'Format invalide' }, 400);
  const pratique = {}, plan = {}, etapes = {};
  for (const [k, v] of Object.entries(body.pratique || {}).slice(0, 60)) {
    if (/^[\w-]{1,60}$/.test(k) && Array.isArray(v)) { const d = [...new Set(v.filter(isDay))].sort().slice(-400); if (d.length) pratique[k] = d; }
  }
  for (const [k, v] of Object.entries(body.plan || {}).slice(0, 300)) if (/^[as]\d{1,4}$/.test(k) && v === true) plan[k] = true;
  for (const [k, v] of Object.entries(body.etapes || {}).slice(0, 60)) {
    if (!/^[\w-]{1,60}$/.test(k) || !v || typeof v !== 'object') continue;
    const n = Math.max(0, Math.min(40, Math.floor(+v.v || 0)));
    etapes[k] = { v: n, at: typeof v.at === 'string' ? v.at.slice(0, 30) : '', h: Array.isArray(v.h) ? v.h.filter(isDay).slice(0, 40) : [] };
  }
  const rec = { ref: s.ref, pratique, plan, etapes, updatedAt: new Date().toISOString() };
  await env.DEMANDES.put('t:' + s.key, JSON.stringify(rec), { expirationTtl: ESPACE_SECONDS });
  return json({ success: true });
}
// journal de bord du foyer : j:<cle> = { ref, entries: [{ id, at, day, mood, text, exo, exoT, who }], updatedAt }
// partagé par tous ceux qui ont le code (garde alternée), lu par Pauline dans l'application
const MOODS = ['top', 'ok', 'dur'];
const journalDe = async (env, key) => (await env.DEMANDES.get('j:' + key, 'json')) || { entries: [] };
const PH_MAX = 800_000, PH_ID = /^[a-f0-9]{16}$/;
const photoKey = (key, id) => `jp:${key}:${id}`;
async function noterJournal(request, env, s) {
  const body = await readJson(request, 3_500_000);
  if (!body) return json({ message: 'Note trop lourde ou illisible : essayez avec moins de photos.' }, 400);
  const mood = MOODS.includes(body.mood) ? body.mood : '';
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 2000) : '';
  const imgs = (Array.isArray(body.photos) ? body.photos : []).slice(0, 3).map((p) => typeof p === 'string' && p.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/)).filter(Boolean);
  if (!mood && !text && !imgs.length) return json({ message: 'Choisissez comment ça s’est passé, écrivez quelques mots ou ajoutez une photo.' }, 400);
  const avant = await journalDe(env, s.key);
  if (imgs.length && (avant.entries || []).reduce((n, e) => n + (e.photos || []).length, 0) + imgs.length > 120) return json({ message: 'Le journal a atteint le nombre maximum de photos : supprimez d’anciennes notes avec photos pour en ajouter.' }, 400);
  const photos = [];
  for (const m of imgs) {
    const bin = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
    if (bin.length > PH_MAX) continue;
    const pid = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    await env.DEMANDES.put(photoKey(s.key, pid), bin, { expirationTtl: ESPACE_SECONDS }); photos.push(pid);
  }
  const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const now = new Date();
  const e = { id: now.getTime().toString(36) + crypto.randomUUID().slice(0, 6), at: now.toISOString(), day: isDay(body.day) ? body.day : now.toISOString().slice(0, 10),
    mood, text, exo: /^[\w-]{1,60}$/.test(body.exo || '') ? body.exo : '', exoT: str(body.exoT, 120), who: str(body.who, 40), photos };
  const entries = [e, ...(avant.entries || [])].slice(0, 400);
  await env.DEMANDES.put('j:' + s.key, JSON.stringify({ ref: s.ref, entries, updatedAt: now.toISOString() }), { expirationTtl: ESPACE_SECONDS });
  return json({ success: true, journal: entries });
}
async function retirerJournal(env, s, id) {
  const j = await journalDe(env, s.key);
  const entries = (j.entries || []).filter((e) => e.id !== id);
  for (const e of (j.entries || []).filter((x) => x.id === id)) for (const p of e.photos || []) await env.DEMANDES.delete(photoKey(s.key, p));
  await env.DEMANDES.put('j:' + s.key, JSON.stringify({ ref: s.ref, entries, updatedAt: new Date().toISOString() }), { expirationTtl: ESPACE_SECONDS });
  return json({ success: true, journal: entries });
}
async function lirePhoto(env, key, id, h = {}) {
  if (!PH_ID.test(id || '')) return json({ message: 'Photo introuvable' }, 404, h);
  const v = await env.DEMANDES.get(photoKey(key, id), 'arrayBuffer');
  if (!v) return json({ message: 'Photo introuvable' }, 404, h);
  return new Response(v, { headers: { ...h, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' } });
}
async function annulerDemande(env, s, id) {
  const r = id.startsWith('r:') && await env.DEMANDES.get(id, 'json');
  if (!r || r.key !== s.key) return json({ message: 'Demande introuvable' }, 404);
  await env.DEMANDES.delete(id);
  await setPris(env, (p) => { if (p[r.slot.id] === id) delete p[r.slot.id]; });
  return json({ success: true });
}

async function handleEspace(request, env, path) {
  const m = request.method;
  // application (clé secrète)
  const owner = path.match(/^\/api\/(espaces|creneaux|reservations|suivis|journaux|agenda)(\/.*)?$/);
  if (owner) {
    const [, area, rest] = owner;
    if (m === 'OPTIONS') return new Response(null, { status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' } });
    if (!isOwner(request, env)) return json({ message: 'Clé secrète manquante ou incorrecte' }, 401, CORS);
    if (area === 'espaces' && m === 'PUT' && !rest) return publishEspace(request, env);
    if (area === 'espaces' && m === 'DELETE' && rest) {
      const k = decodeURIComponent(rest.slice(1));
      if (!validKey(k)) return json({ message: 'Clé invalide' }, 400, CORS);
      await env.DEMANDES.delete('p:' + k);
      await env.DEMANDES.delete('t:' + k);
      await env.DEMANDES.delete('j:' + k);
      for (let c, p; (p = await env.DEMANDES.list({ prefix: 'jp:' + k + ':', cursor: c })); c = p.cursor) { await Promise.all(p.keys.map((x) => env.DEMANDES.delete(x.name))); if (p.list_complete) break; }
      return json({ success: true }, 200, CORS);
    }
    if (area === 'creneaux' && m === 'PUT' && !rest) return putCreneaux(request, env);
    if (area === 'agenda' && m === 'GET' && !rest) return getAgenda(env, await listValues(env, 'r:'), json, CORS);
    if (area === 'agenda' && m === 'PUT' && !rest) return putAgenda(request, env, readJson, json, CORS);
    if (area === 'agenda' && m === 'PUT' && rest === '/occupe') return putOccupe(request, env, readJson, json, CORS);
    if (area === 'creneaux' && m === 'GET' && !rest) {
      const [list, pris] = await Promise.all([env.DEMANDES.get('cfg:creneaux', 'json'), env.DEMANDES.get('cfg:pris', 'json')]);
      return json({ creneaux: list || [], pris: pris || {} }, 200, CORS);
    }
    if (area === 'reservations' && m === 'GET' && !rest) return json({ reservations: await listValues(env, 'r:') }, 200, CORS);
    if (area === 'suivis' && m === 'GET' && !rest) return json({ suivis: await listValues(env, 't:') }, 200, CORS);
    if (area === 'journaux' && m === 'GET' && !rest) return json({ journaux: await listValues(env, 'j:') }, 200, CORS);
    const ph = area === 'journaux' && m === 'GET' && (rest || '').match(/^\/photo\/([^/]+)\/([^/]+)$/);
    if (ph) { const k = decodeURIComponent(ph[1]); if (!validKey(k)) return json({ message: 'Clé invalide' }, 400, CORS); return lirePhoto(env, k, ph[2], CORS); }
    if (area === 'reservations' && m === 'DELETE' && rest) {
      const id = decodeURIComponent(rest.slice(1));
      if (!id.startsWith('r:')) return json({ message: 'Identifiant invalide' }, 400, CORS);
      const r = await env.DEMANDES.get(id, 'json');
      await env.DEMANDES.delete(id);
      const liberer = new URL(request.url).searchParams.get('liberer') === '1';
      if (r && estAuto(r.slot.id)) { if (!liberer) await noterConfirme(env, r.slot); return json({ success: true }, 200, CORS); }
      if (r) await setPris(env, (p) => { if (p[r.slot.id] === id) { if (new URL(request.url).searchParams.get('liberer') === '1') delete p[r.slot.id]; else p[r.slot.id] = 'confirme'; } });
      return json({ success: true }, 200, CORS);
    }
    return json({ message: 'Introuvable' }, 404, CORS);
  }
  // client (même adresse que le site : pas besoin d'autorisation CORS)
  if (path === '/api/espace/connexion' && m === 'POST') return connexion(request, env);
  const s = await getSession(request, env);
  if (!s) return json({ message: 'Session expirée : reconnectez-vous.' }, 401);
  if (path === '/api/espace' && m === 'GET') {
    const e = await lireEspace(env, s);
    if (!e) { await env.DEMANDES.delete('s:' + s.token); return json({ message: 'Cet espace n’est plus disponible.' }, 401); }
    return json(e);
  }
  if (path === '/api/espace/deconnexion' && m === 'POST') { await env.DEMANDES.delete('s:' + s.token); return json({ success: true }); }
  if (path === '/api/espace/reservation' && m === 'POST') return reserver(request, env, s);
  if (path === '/api/espace/suivi' && m === 'POST') return saveSuivi(request, env, s);
  if (path === '/api/espace/journal' && m === 'POST') return noterJournal(request, env, s);
  if (path.startsWith('/api/espace/photo/') && m === 'GET') return lirePhoto(env, s.key, path.slice('/api/espace/photo/'.length));
  if (path.startsWith('/api/espace/journal/') && m === 'DELETE') return retirerJournal(env, s, decodeURIComponent(path.slice('/api/espace/journal/'.length)));
  if (path.startsWith('/api/espace/reservation/') && m === 'DELETE') return annulerDemande(env, s, decodeURIComponent(path.slice('/api/espace/reservation/'.length)));
  return json({ message: 'Introuvable' }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');    // http → https, et www.paulinerenard-educateurcanin.fr → adresse principale (une seule adresse pour Google)
    // en test local (.dev.vars : LOCAL_DEV=1), pas de redirection vers https
    const local = env.LOCAL_DEV === '1' || url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (!local && (url.protocol === 'http:' || url.hostname.startsWith('www.'))) {
      url.protocol = 'https:';
      if (url.hostname.startsWith('www.')) url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }
    // fichier de vérification Google Search Console : servi tel quel (sans la redirection automatique des .html)
    if (/^\/google[0-9a-f]+\.html$/.test(url.pathname)) {
      const res = await env.ASSETS.fetch(new Request(new URL(url.pathname.slice(0, -5), url), request));
      return new Response(res.body, { status: res.status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    if (path === '/api/demande') {
      if (request.method === 'OPTIONS') {
        const origin = allowedOrigin(request);
        return origin ? new Response(null, { status: 204, headers: formCors(origin) }) : new Response(null, { status: 403 });
      }
      if (request.method === 'POST') return saveDemande(request, env);
    }

    // relève (application « Mes bilans », clé secrète) : /api/demandes
    const area = path.match(/^\/api\/(demandes)(\/.*)?$/);
    if (area) {
      const [, name, rest] = area; const prefix = 'd:';
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (!isOwner(request, env)) return json({ message: 'Clé secrète manquante ou incorrecte' }, 401, CORS);
      if (request.method === 'GET' && !rest) return listDemandes(env, prefix, name);
      if (request.method === 'DELETE' && rest) {
        const id = decodeURIComponent(rest.slice(1));
        if (!id.startsWith(prefix)) return json({ message: 'Identifiant invalide' }, 400, CORS);
        await env.DEMANDES.delete(id);
        return json({ success: true }, 200, CORS);
      }
    }

    // rédaction du plan d'un bilan par l'IA (application « Mes bilans », clé secrète)
    if (path === '/api/redaction') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (!isOwner(request, env)) return json({ message: 'Clé secrète manquante ou incorrecte' }, 401, CORS);
      if (request.method === 'POST') return rediger(request, env, json, CORS, ctx);
      if (request.method === 'GET') return recuperer(new URL(request.url).searchParams.get('id'), env, json, CORS);
    }

    if (/^\/api\/(espaces|creneaux|reservations|suivis|journaux|agenda|espace)(\/|$)/.test(path)) return handleEspace(request, env, path);

    if (path.startsWith('/api/')) return json({ message: 'Introuvable' }, 404);
    const res = await env.ASSETS.fetch(request);
    // l'adresse de test workers.dev ne doit pas être indexée par Google
    if (url.hostname.endsWith('.workers.dev')) {
      const r = new Response(res.body, res);
      r.headers.set('X-Robots-Tag', 'noindex');
      return r;
    }
    return res;
  },
};
