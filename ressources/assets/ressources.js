/*
 * Tulco Studio · Ressources : outils partagés
 *
 * 1. LEAD_ENDPOINT : adresse du Worker Cloudflare qui écrit dans le CRM Notion
 *    (voir workers/notion-lead/README.md). Tant qu'elle est vide, le formulaire
 *    « recevoir mon analyse » reste masqué. Ajouter ?form=1 à l'URL pour le voir
 *    en aperçu (rien n'est alors envoyé).
 * 2. track() : pousse un événement dans dataLayer. Google Tag Manager ne le lit
 *    que si le visiteur a accepté les cookies (voir tulco-prefs.js).
 */
(function () {
  var LEAD_ENDPOINT = ''; // ex. 'https://tulco-notion-lead.<compte>.workers.dev'

  var preview = /[?&]form=1\b/.test(window.location.search);

  function track(event, params) {
    try {
      window.dataLayer = window.dataLayer || [];
      var payload = { event: event };
      if (params) for (var k in params) if (Object.prototype.hasOwnProperty.call(params, k)) payload[k] = params[k];
      window.dataLayer.push(payload);
    } catch (e) { /* mesure facultative */ }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /**
   * Branche un formulaire de contact optionnel.
   * opts.section   : élément <section class="lead"> à afficher ou masquer
   * opts.form      : élément <form>
   * opts.resource  : identifiant court de la ressource (ex. 'diagnostic-shopify-erp-pim')
   * opts.label     : nom lisible de la ressource
   * opts.getResult : fonction qui renvoie { summary: string, details: string[] }
   */
  function initLeadForm(opts) {
    var section = opts.section, form = opts.form;
    if (!section || !form) return;
    var enabled = !!LEAD_ENDPOINT || preview;
    if (!enabled) { section.hidden = true; return; }
    section.hidden = false;

    var msg = form.querySelector('.form-msg');
    var submit = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (msg) { msg.textContent = ''; msg.className = 'form-msg'; }
      if (!form.checkValidity()) { form.reportValidity(); return; }

      var data = new FormData(form);
      var result = (opts.getResult && opts.getResult()) || { summary: '', details: [] };
      var body = {
        resource: opts.resource,
        resourceLabel: opts.label,
        prenom: (data.get('prenom') || '').toString().trim(),
        nom: (data.get('nom') || '').toString().trim(),
        email: (data.get('email') || '').toString().trim(),
        entreprise: (data.get('entreprise') || '').toString().trim(),
        site: (data.get('site') || '').toString().trim(),
        website: (data.get('website') || '').toString(), // pot de miel anti-robots
        consent: data.get('consent') === 'on',
        summary: result.summary || '',
        details: result.details || [],
        page: window.location.origin + window.location.pathname + window.location.hash
      };

      function done() {
        track('tulco_lead_submit', { resource: opts.resource });
        var first = escapeHtml(body.prenom || '');
        form.outerHTML =
          '<div class="form-done" role="status">' +
          '<strong>C’est noté' + (first ? ', ' + first : '') + '.</strong>' +
          '<p>Je relis vos réponses et vous écris sous 48 h ouvrées à <b>' + escapeHtml(body.email) + '</b>. ' +
          'Si rien n’arrive, pensez à regarder vos indésirables.</p>' +
          (preview && !LEAD_ENDPOINT ? '<p style="margin-top:10px"><b>Mode aperçu :</b> aucun point de réception n’est configuré, rien n’a été envoyé.</p>' : '') +
          '</div>';
      }

      if (!LEAD_ENDPOINT) { done(); return; }

      if (submit) { submit.disabled = true; submit.dataset.label = submit.textContent; submit.textContent = 'Envoi…'; }
      fetch(LEAD_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        done();
      }).catch(function () {
        if (submit) { submit.disabled = false; submit.textContent = submit.dataset.label || 'Envoyer'; }
        if (msg) {
          msg.className = 'form-msg err';
          msg.innerHTML = 'L’envoi n’a pas abouti. Écrivez-moi directement à <a href="mailto:contact@tulcostudio.fr">contact@tulcostudio.fr</a>.';
        }
      });
    });
  }

  window.Tulco = { track: track, initLeadForm: initLeadForm, escapeHtml: escapeHtml };
})();
