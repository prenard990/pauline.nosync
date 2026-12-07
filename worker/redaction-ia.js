// Rédaction du plan d'un bilan par Claude (Anthropic), demandée par l'application « Mes bilans ».
//
//   POST /api/redaction   (clé secrète de l'application requise)
//   ← { modele: 'bis' | 'classique', donnees: texte du bilan, proposition: plan proposé par l'application, consignes: vos consignes }
//   → { plan: { contexte, observations_cr, …, plan_seances, criteres }, modele, usage }
//
// La clé Anthropic est un secret du serveur (ANTHROPIC_API_KEY, à ajouter dans Cloudflare : Workers → pauline-renard →
// Settings → Variables and secrets). Elle n'est jamais envoyée à l'application. L'application retire le nom, les
// coordonnées et le prénom du client avant l'envoi : seuls les réponses du bilan et le nom du chien partent.

import Anthropic from '@anthropic-ai/sdk';

const MODELE = 'claude-opus-5-5';
const MAX_ENTREE = 120_000;

const CHAMPS = {
  contexte: 'Contexte et motif de consultation',
  observations_cr: 'Observations lors du bilan',
  forces_cr: 'Ce qui va déjà bien',
  analyse_cr: 'Mon analyse',
  objectifs: 'Axes de travail prioritaires',
  therapie: 'La thérapie proposée : exercices expliqués',
  semaine: 'Plan d’action dès réception du bilan',
  routine: 'Plan d’action à partir de la première séance',
  plan_seances: 'Déroulé des séances',
  criteres: 'Objectifs progressifs et critères de suivi',
};

const SCHEMA = {
  type: 'object',
  properties: Object.fromEntries(Object.entries(CHAMPS).map(([k, d]) => [k, { type: 'string', description: d }])),
  required: Object.keys(CHAMPS),
  additionalProperties: false,
};

const SYSTEME = `Tu rédiges, pour Pauline Renard, éducatrice canine, le plan remis au propriétaire après un bilan comportemental de son chien. Pauline relira et corrigera ton texte avant de l'envoyer : écris-le comme si c'était elle, à la première personne (« j'ai observé », « je vous propose »), en vouvoyant le propriétaire.

Ce que tu reçois :
- les réponses du bilan : cases cochées, échelles et surtout les textes libres où Pauline a noté ce que le propriétaire raconte et ce qu'elle a observé ;
- « Ma conclusion » de Pauline : c'est son diagnostic. Il fait autorité : tu le reformules et tu l'étayes avec les observations, tu ne le contredis jamais et tu ne le juges pas ;
- une proposition faite automatiquement par l'application à partir de règles. Elle contient les exercices de la méthode de Pauline, avec leurs étapes : garde ces exercices, leur ordre et leurs critères de passage, adapte-les à ce chien et à cette famille, et ne les remplace pas par d'autres méthodes. Le reste de cette proposition (contexte, analyse) est souvent maladroit, répétitif ou en forme de liste : ne le recopie pas, réécris-le à partir des réponses du bilan ;
- parfois des consignes personnelles de Pauline : suis-les.

Comment écrire :
- Un français naturel, chaleureux et professionnel, des phrases complètes qui s'enchaînent. Pas d'énumérations de mots reliés par « et », pas de phrases qui empilent les cases cochées.
- Interprète ce que racontent les textes au lieu de les recopier : qui est concerné, où, quand, ce qui déclenche, comment la tension monte, ce qui la fait retomber. Présente un chien ou une personne nommés une seule fois (« Uriel, le chien de votre compagnon »), puis par leur nom.
- N'invente aucun fait, aucune date, aucun antécédent. Si une information manque, n'en parle pas.
- Ne dis rien deux fois d'une partie à l'autre : le contexte raconte la demande et l'histoire, les observations ce que Pauline a vu, l'analyse explique pourquoi, le plan dit quoi faire.
- Ne culpabilise jamais le propriétaire : ce qu'il fait aujourd'hui est présenté comme compréhensible, et ce qu'on va changer comme une piste.
- Explique les termes techniques en une phrase simple ou évite-les.
- Méthode bienveillante uniquement : jamais de punition physique, de collier étrangleur ou électrique, d'intimidation ni de « dominance ».
- Accorde au masculin ou au féminin selon le sexe du chien et appelle-le par son nom.
- Texte brut : pas de Markdown, pas d'astérisques, pas de titres avec #. Les retours à la ligne séparent les lignes décrites ci-dessous.

Format de chaque partie (l'application met en forme les lignes « Titre : texte » avec le titre en gras) :
- contexte : trois lignes, « Demande principale : … », « Historique : … », « Quotidien actuel : … ». Chaque ligne fait 2 à 4 phrases.
- observations_cr : « Comportement observé : … » puis « Relation et communication : … », 2 à 4 phrases chacune.
- forces_cr : un ou deux petits paragraphes (une ligne chacun), sans titre, sur ce qui va déjà bien chez le chien et dans la relation, pour encourager.
- analyse_cr : une ligne par problème retenu, « Titre court : explication en 3 à 5 phrases » (ce qui se passe, ce qui l'explique, ce que ça signifie pour le chien) ; puis, si utile, « Ce qui y contribue : … » (mode de vie, réactions des maîtres, passé du chien, dites une seule fois) et « Sa race : … » si la race éclaire le comportement.
- objectifs : 4 lignes au plus, « Titre : une phrase », par ordre de priorité.
- therapie : les exercices, chacun sous cette forme exacte, séparés par une ligne vide :
  Exercice 1 — Nom de l'exercice
  But : …
  Comment faire :
  1. …
  2. …
  Combien : …
  On passe à la suite quand …
- semaine : ce qu'il faut faire dès réception du bilan, avant la première séance, en lignes « Sécurité : … », « À éviter : … », « Matériel : … » (seulement celles qui servent).
- routine : ce qu'il faut faire à partir de la première séance et pendant toute la thérapie, en lignes « Exercices : … », « Balades : … », « Votre réaction : … » (seulement celles qui servent).
- plan_seances : une ligne par séance, « Séance 1 : … », en reprenant le nombre de séances de la proposition.
- criteres : seulement si le bilan est en version « bis » : une ligne par étape, « Étape 1 — Nom de l'exercice : ce qu'on doit observer au quotidien pour passer à la suite », puis une dernière ligne sur les progrès au quotidien. Sinon, chaîne vide.`;

export async function rediger(request, env, json, CORS) {
  if (!env.ANTHROPIC_API_KEY) return json({ message: 'La rédaction par l’IA n’est pas encore activée : la clé Anthropic n’est pas enregistrée sur le serveur.' }, 503, CORS);
  const text = await request.text();
  if (text.length > MAX_ENTREE) return json({ message: 'Bilan trop long pour la rédaction automatique' }, 413, CORS);
  let body;
  try { body = JSON.parse(text); } catch { return json({ message: 'Format invalide' }, 400, CORS); }
  const donnees = typeof body.donnees === 'string' ? body.donnees.trim() : '';
  if (donnees.length < 50) return json({ message: 'Le bilan est presque vide : remplissez-le avant de demander une rédaction.' }, 400, CORS);
  const bis = body.modele === 'bis';
  const proposition = body.proposition && typeof body.proposition === 'object'
    ? Object.keys(CHAMPS).filter((k) => typeof body.proposition[k] === 'string' && body.proposition[k].trim()).map((k) => `## ${CHAMPS[k]}\n${body.proposition[k].trim()}`).join('\n\n')
    : '';
  const consignes = typeof body.consignes === 'string' ? body.consignes.trim().slice(0, 4000) : '';

  const demande = [
    `Version du bilan : ${bis ? 'bis (remplis aussi « criteres »)' : 'classique (laisse « criteres » vide)'}.`,
    `<bilan>\n${donnees}\n</bilan>`,
    proposition ? `<proposition_automatique>\n${proposition}\n</proposition_automatique>` : '',
    consignes ? `<consignes_de_pauline>\n${consignes}\n</consignes_de_pauline>` : '',
    'Rédige le plan complet à remettre au propriétaire.',
  ].filter(Boolean).join('\n\n');

  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 2 });
  let rep;
  try {
    rep = await client.beta.messages.create({
      model: MODELE,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEME,
      messages: [{ role: 'user', content: demande }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ message: 'La clé Anthropic enregistrée sur le serveur est refusée : vérifiez-la dans la console Anthropic.' }, 502, CORS);
    if (e instanceof Anthropic.PermissionDeniedError) return json({ message: 'Le compte Anthropic refuse la demande : vérifiez qu’il reste du crédit dans la console Anthropic.' }, 502, CORS);
    if (e instanceof Anthropic.RateLimitError) return json({ message: 'Trop de demandes en même temps : réessayez dans une minute.' }, 429, CORS);
    if (e instanceof Anthropic.BadRequestError) return json({ message: 'Demande refusée par Anthropic (crédit épuisé ?) : ' + e.message }, 502, CORS);
    if (e instanceof Anthropic.APIError) return json({ message: `Anthropic est indisponible pour le moment (erreur ${e.status ?? 'réseau'}) : réessayez plus tard.` }, 502, CORS);
    throw e;
  }
  if (rep.stop_reason === 'refusal') return json({ message: 'L’IA a refusé de rédiger ce bilan. Utilisez la proposition habituelle.' }, 422, CORS);
  if (rep.stop_reason === 'max_tokens') return json({ message: 'La rédaction a été coupée avant la fin : réessayez.' }, 502, CORS);
  const texte = rep.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let plan;
  try { plan = JSON.parse(texte); } catch { return json({ message: 'Réponse de l’IA illisible : réessayez.' }, 502, CORS); }
  const propre = Object.fromEntries(Object.keys(CHAMPS).map((k) => [k, String(plan[k] || '').replace(/\*\*/g, '').replace(/\r/g, '').trim()]));
  if (!bis) propre.criteres = '';
  return json({ plan: propre, modele: rep.model, usage: { entree: rep.usage.input_tokens, sortie: rep.usage.output_tokens } }, 200, CORS);
}
