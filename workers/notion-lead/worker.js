/**
 * Tulco Studio · Relais « formulaire des ressources » vers le CRM Notion
 *
 * Reçoit en POST le formulaire optionnel des pages /ressources/ et crée (ou complète)
 * une fiche dans la base Notion « CRM ». Le jeton Notion reste ici, côté serveur :
 * il ne doit jamais apparaître dans le code du site.
 *
 * Variables (wrangler.toml) : ALLOWED_ORIGINS, NOTION_DATABASE_ID, NOTION_STATUS
 * Secret (wrangler secret put) : NOTION_TOKEN
 */

const NOTION_VERSION = '2022-06-28';
const MAX_BODY = 20000; // octets
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const originOk = allowed.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': originOk ? origin : (allowed[0] || ''),
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };

    if (request.method === 'OPTIONS') return new Response(null, { status: originOk ? 204 : 403, headers: cors });
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405, cors);
    if (!originOk) return json({ ok: false, error: 'origin' }, 403, cors);
    if (!env.NOTION_TOKEN || !env.NOTION_DATABASE_ID) return json({ ok: false, error: 'config' }, 500, cors);

    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ ok: false, error: 'too_large' }, 413, cors);
    let b;
    try { b = JSON.parse(raw); } catch { return json({ ok: false, error: 'json' }, 400, cors); }

    // Pot de miel : un robot remplit le champ caché, on répond « ok » sans rien écrire.
    if (b.website) return json({ ok: true }, 200, cors);

    const prenom = clean(b.prenom, 80);
    const nom = clean(b.nom, 80);
    const email = clean(b.email, 160).toLowerCase();
    const entreprise = clean(b.entreprise, 120);
    const site = clean(b.site, 200);
    const resource = clean(b.resource, 80);
    const label = clean(b.resourceLabel, 120) || resource;
    const summary = clean(b.summary, 600);
    const page = clean(b.page, 300);
    const details = Array.isArray(b.details) ? b.details.slice(0, 40).map((d) => clean(d, 300)).filter(Boolean) : [];

    if (!prenom || !nom || !entreprise || !EMAIL_RE.test(email) || b.consent !== true) {
      return json({ ok: false, error: 'invalid' }, 422, cors);
    }

    const today = new Date().toISOString().slice(0, 10);
    const blocks = [
      heading(`${label} · ${today}`),
      para(summary || 'Pas de résumé transmis.'),
      ...details.map(bullet),
      para(`Page : ${page || 'inconnue'}`),
      para(`Consentement donné via le formulaire le ${today}.`),
    ];

    try {
      // Fiche existante pour cet email ? On la complète plutôt que de créer un doublon.
      const found = await notion(env, `databases/${env.NOTION_DATABASE_ID}/query`, 'POST', {
        filter: { property: 'E-mail', email: { equals: email } },
        page_size: 1,
      });
      const existing = found.results && found.results[0];
      if (existing) {
        await notion(env, `blocks/${existing.id}/children`, 'PATCH', { children: blocks });
      } else {
        const properties = {
          Nom: { title: [txt(`${prenom} ${nom}`)] },
          'E-mail': { email },
          Entreprise: { rich_text: [txt(entreprise)] },
          'Catégorie': { select: { name: 'Prospect' } },
          Statut: { select: { name: env.NOTION_STATUS || 'À contacter 📝' } },
          'Priorité': { select: { name: 'Élevée' } },
          Notes: { rich_text: [txt(`Source : site Tulco Studio, ${label}, le ${today}.`)] },
          Description: { rich_text: [txt(summary)] },
        };
        const url = normalizeUrl(site);
        if (url) properties.URL = { url };
        await notion(env, 'pages', 'POST', {
          parent: { database_id: env.NOTION_DATABASE_ID },
          properties,
          children: blocks,
        });
      }
      return json({ ok: true }, 200, cors);
    } catch (err) {
      console.error('notion_error', String(err && err.message || err));
      return json({ ok: false, error: 'notion' }, 502, cors);
    }
  },
};

async function notion(env, path, method, body) {
  const r = await fetch(`https://api.notion.com/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.NOTION_TOKEN}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function normalizeUrl(s) {
  if (!s) return null;
  const u = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try { return new URL(u).toString(); } catch { return null; }
}
const txt = (content) => ({ type: 'text', text: { content: String(content).slice(0, 2000) } });
const heading = (t) => ({ object: 'block', type: 'heading_3', heading_3: { rich_text: [txt(t)] } });
const para = (t) => ({ object: 'block', type: 'paragraph', paragraph: { rich_text: [txt(t)] } });
const bullet = (t) => ({ object: 'block', type: 'bulleted_list_item', bulleted_list_item: { rich_text: [txt(t)] } });
function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}
