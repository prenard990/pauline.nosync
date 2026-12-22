// Fiche de présentation en texte simple pour les assistants IA (ChatGPT, Claude, Perplexity…) : /llms.txt
// Construite à partir des mêmes données que le site : rien à tenir à jour à la main.
import { getCollection } from 'astro:content';
import { site, prices, faq, conditions } from '../data/site';
import { pagesLyon } from '../data/lyon';

export async function GET({ site: base }: { site: URL }) {
  const u = (p: string) => new URL(p, base).toString();
  const conseils = (await getCollection('conseils')).sort((a, b) => a.data.order - b.data.order);
  const t = `# ${site.name}

> ${site.description}

- Professionnelle : ${site.person}, éducatrice canine et comportementaliste, diplômée éducateur comportementaliste canin par EFM Métiers Animaliers, titulaire de l’ACACED et du TAV
- Zone : ${site.location}, à domicile et en extérieur
- Méthode : bienveillante, sans violence ni outil coercitif
- Contact : ${u('/contact/')} · ${site.email}
- Appel découverte gratuit de 30 min : ${site.bookingUrl}

## Tarifs
${prices.map((p) => `- ${p.name} : ${p.price} € (${p.unit})`).join('\n')}
- ${conditions.deplacement}

## Pages principales
- [Prestations et tarifs](${u('/prestations/')})
- [Approche et diplômes](${u('/mon-approche/')})
${pagesLyon.map((p) => `- [${p.title}](${u(`/${p.slug}/`)}) : ${p.description}`).join('\n')}

## Conseils
${conseils.map((c) => `- [${c.data.title}](${u(`/conseils/${c.id}/`)}) : ${c.data.description}`).join('\n')}

## Questions fréquentes
${faq.map((f) => `### ${f.q}\n${f.a}`).join('\n\n')}
`;
  return new Response(t, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
