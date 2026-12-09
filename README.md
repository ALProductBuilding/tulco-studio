# Tulco Studio · Landing Page

Landing page d'Antoine Luizet / Tulco Studio : j'outille les marques sur Shopify pour gagner du temps et grandir (produit, ventes, pilotage).

## Live

Publiée via GitHub Pages : <https://alproductbuilding.github.io/tulco-studio/>

## Structure

- `index.html` : la page en français (composants React via `support.js`, design system local).
- `en/index.html` : la version anglaise (chemins relatifs en `../`), à garder alignée à chaque modification de la page FR.
- `og-card.html` / `og-card-en.html` : sources des images de partage `og.png` / `og-en.png`.
- `tulco-prefs.js` : bandeau cookies (FR/EN, conforme CNIL) ; charge Google Tag Manager (GTM-55KFWB5S) uniquement après « Tout accepter ». Lien « Gestion des cookies » en pied de page pour revenir sur son choix.
- `confidentialite.html` / `en/privacy.html` : politique de confidentialité (à mettre à jour si un outil de suivi est ajouté dans GTM).
- `support.js` : runtime DC (charge React 18 depuis unpkg, monte `<x-dc>`).
- `_ds/` : design system Tulco Studio (tokens, fonts, bundle JS, styles).
- `assets/` : images utilisées dans la page (photo, logos clients).
- `ressources/` : centre de ressources (HTML statique, sans React) : `index.html` (liste), `calculateur-outils-shopify/` (ressource phare : 3 flux × 3 contrôles, coût annuel du temps perdu, orientation par type d'outil), `diagnostic-shopify-erp-pim/` (diagnostic interactif en 10 questions), `checklist-catalogue-shopify/` (audit en 29 points, progression en stockage local), `guide-catalogue-shopify/` (guide des 8 piliers). Styles et outils partagés dans `ressources/assets/` ; la constante `LEAD_ENDPOINT` de `ressources.js` active le formulaire « Recevoir mon analyse » (masqué tant qu'elle est vide, aperçu avec `?form=1`).
- `workers/notion-lead/` : Worker Cloudflare qui relaie ce formulaire vers le CRM Notion (mise en service décrite dans son README).
- `uploads/` : sources et brief de rédaction (`landing-tulco-studio-v3.md`, la V2 `landing-tulco-studio.md` est archivée).

## Lancer en local

Aucun build. Servir le dossier en HTTP suffit (les chemins relatifs requièrent un serveur, pas `file://`).

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000/
```

## Déploiement

GitHub Pages sert la branche `main` à la racine du repo. Tout push sur `main` met la prod à jour.
