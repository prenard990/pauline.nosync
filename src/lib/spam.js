// Repérage des messages publicitaires du formulaire de contact, partagé par la page (contact.astro : l'e-mail
// ne part pas) et par le serveur (worker/index.js : la demande n'est pas enregistrée). Exemples reçus en décembre 2026 :
// « We run Tourist, a travel catalogue… » avec le téléphone 1000000000, « … tarifs à retrouver ici : https://… ».

const LIEN = /https?:\/\/|www\.|\b[a-z0-9-]+\.[a-z]{2,}\/\S/i;
const EN = /\b(the|and|your|you|we|our|is|are|this|that|with|for|here|free|business|website|hi|hello|please|send|would|like)\b/gi;
const FR = /\b(le|la|les|un|une|des|du|de|et|je|j|il|elle|nous|vous|mon|ma|mes|son|sa|ses|est|pour|avec|chien|chienne|pas|qui|que|dans|sur|depuis|bonjour)\b/gi;
const CHIEN = /\b(dogs?|pupp(y|ies)|chiens?|chienne|chiots?)\b/i;

/** @param {Record<string, string | undefined>} f champs du formulaire */
export function estSpam(f) {
  // un lien dans le message, le nom ou les champs du chien
  if (['nom', 'chien_nom', 'chien_race', 'msg'].some((k) => LIEN.test(f[k] || ''))) return true;
  // un faux numéro : presque un seul chiffre répété (1000000000, 0000000000, 1111111111…)
  const tel = String(f.tel || '').replace(/\D/g, '');
  if (tel.length >= 10) {
    const n = {}; for (const c of tel) n[c] = (n[c] || 0) + 1;
    if (Math.max(...Object.values(n)) >= tel.length - 1) return true;
  }
  // un message écrit en anglais qui ne parle pas de chien (un client étranger qui parle de son chien passe)
  const txt = String(f.msg || '');
  const en = (txt.match(EN) || []).length, fr = (txt.match(FR) || []).length;
  if (en >= 4 && en > fr * 2 && !CHIEN.test(txt)) return true;
  return false;
}
