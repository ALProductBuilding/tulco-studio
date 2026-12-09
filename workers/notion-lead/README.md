# Relais formulaire → CRM Notion

Le site est statique (GitHub Pages) : il ne peut pas parler à Notion sans exposer le jeton. Ce petit Worker Cloudflare fait le relais. Le formulaire « Recevoir mon analyse » des pages `/ressources/` lui envoie les données, il crée la fiche dans la base **CRM** de Notion.

Tant que `LEAD_ENDPOINT` est vide dans `ressources/assets/ressources.js`, le formulaire reste **masqué** sur le site. Pour le voir en aperçu sans rien envoyer : ajouter `?form=1` à l'URL d'une ressource.

## Ce que le Worker écrit dans Notion

| Propriété CRM | Valeur |
|---|---|
| Nom | Prénom + nom |
| E-mail | Email saisi |
| Entreprise | Marque saisie |
| URL | Site (si renseigné) |
| Catégorie | Prospect |
| Statut | `À contacter 📝` (modifiable dans `wrangler.toml`) |
| Priorité | Élevée |
| Notes | Source : site Tulco Studio, nom de la ressource, date |
| Description | Résumé du résultat (architecture, score) |

Le contenu de la page reçoit le détail : réponses du diagnostic ou points manquants de la checklist, page d'origine, date du consentement.

**Pas de doublon** : si une fiche existe déjà avec le même email, le Worker ajoute le nouveau résultat dans cette fiche au lieu d'en créer une autre (et ne touche pas à son statut).

## Mise en service (une fois, environ 15 min)

1. **Intégration Notion.** Sur <https://www.notion.so/profile/integrations>, créer une intégration interne « Site Tulco ». Capacités : lire, mettre à jour et insérer du contenu. Copier le jeton (commence par `ntn_`).
2. **Donner accès à la base.** Ouvrir la base CRM dans Notion, menu `•••` → Connexions → ajouter « Site Tulco ».
3. **Déployer le Worker** (compte Cloudflare existant) :
   ```bash
   cd workers/notion-lead
   npx wrangler login
   npx wrangler secret put NOTION_TOKEN   # coller le jeton Notion
   npx wrangler deploy
   ```
   Wrangler affiche l'adresse, du type `https://tulco-notion-lead.<sous-domaine>.workers.dev`.
4. **Tester** :
   ```bash
   curl -X POST "https://tulco-notion-lead.<sous-domaine>.workers.dev" \
     -H "Origin: https://www.tulcostudio.fr" -H "Content-Type: application/json" \
     -d '{"prenom":"Test","nom":"Tulco","email":"test@exemple.fr","entreprise":"Marque test","consent":true,"resource":"test","resourceLabel":"Test","summary":"Essai","details":["ligne 1"]}'
   ```
   Réponse attendue : `{"ok":true}`, et une fiche « Test Tulco » dans le CRM (à supprimer ensuite).
5. **Brancher le site.** Coller l'adresse dans `LEAD_ENDPOINT` (`ressources/assets/ressources.js`), committer, pousser.

## Sécurité

- Le jeton Notion n'existe que dans les secrets Cloudflare.
- Seules les origines listées dans `ALLOWED_ORIGINS` sont acceptées.
- Champ caché anti-robots (pot de miel), validation de l'email et du consentement, taille des messages limitée.
- Si le spam devient un sujet : ajouter Cloudflare Turnstile (gratuit) devant le formulaire.

## RGPD

La politique de confidentialité (`confidentialite.html`, `en/privacy.html`) décrit ce traitement : base légale = consentement (case à cocher obligatoire), conservation 3 ans au plus après le dernier contact, Notion et Cloudflare comme prestataires. À tenir à jour si le Worker change.
