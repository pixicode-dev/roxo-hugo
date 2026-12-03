/* Panneau « Paramètres d'accessibilité ».
   Markup : layouts/partials/a11y-panel.html — styles : assets/css/_a11y.scss.

   Chaque préférence se traduit par une classe sur <html> :
     a11y-text-115 | a11y-text-130   taille du texte
     a11y-contrast, a11y-font, a11y-spacing, a11y-links, a11y-motion
   Le script en ligne de head.html relit la même clé localStorage et pose les
   classes avant le premier rendu ; ce fichier gère l'interface et la
   sauvegarde. Un évènement `pixi:a11y` (detail = préférences) est émis à
   chaque changement pour les composants qui doivent réagir en JS (ex. arrêt
   du défilement automatique des carrousels). */
(function () {
  "use strict";

  var STORAGE_KEY = "pixicode_a11y";
  var TOGGLES = ["contrast", "font", "spacing", "links", "motion"];
  var TEXT_SIZES = ["100", "115", "130"];
  var root = document.documentElement;

  function defaults() {
    var prefs = { text: "100" };
    TOGGLES.forEach(function (key) { prefs[key] = false; });
    return prefs;
  }

  function load() {
    var prefs = defaults();
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (TEXT_SIZES.indexOf(saved.text) !== -1) prefs.text = saved.text;
        TOGGLES.forEach(function (key) { prefs[key] = saved[key] === true; });
      }
    } catch (e) { /* stockage indisponible ou valeur corrompue : défauts */ }
    return prefs;
  }

  function isDefault(prefs) {
    return prefs.text === "100" && TOGGLES.every(function (key) { return !prefs[key]; });
  }

  function save(prefs) {
    try {
      if (isDefault(prefs)) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (e) { /* navigation privée stricte : réglage valable pour la page */ }
  }

  function apply(prefs) {
    TEXT_SIZES.forEach(function (size) {
      root.classList.toggle("a11y-text-" + size, size !== "100" && prefs.text === size);
    });
    TOGGLES.forEach(function (key) {
      root.classList.toggle("a11y-" + key, prefs[key]);
    });
    var event;
    try {
      event = new CustomEvent("pixi:a11y", { detail: prefs });
    } catch (e) {
      event = document.createEvent("CustomEvent");
      event.initCustomEvent("pixi:a11y", false, false, prefs);
    }
    document.dispatchEvent(event);
  }

  /* Expose l'état courant aux autres scripts (lecture seule). */
  window.pixiA11y = {
    get: function () { return load(); }
  };

  function init() {
    var dialog = document.getElementById("a11y-dialog");
    var form = document.getElementById("a11y-form");
    var toggle = document.getElementById("a11y-toggle");
    var status = document.getElementById("a11y-status");
    if (!dialog || !form || !toggle) return;

    /* <dialog> non pris en charge (navigateur très ancien) : on ne propose
       pas un bouton qui ne ferait rien. */
    if (typeof dialog.showModal !== "function") return;

    var opener = null;

    function syncForm(prefs) {
      Array.prototype.forEach.call(form.elements.text, function (radio) {
        radio.checked = radio.value === prefs.text;
      });
      TOGGLES.forEach(function (key) {
        if (form.elements[key]) form.elements[key].checked = prefs[key];
      });
    }

    function readForm() {
      var prefs = defaults();
      Array.prototype.forEach.call(form.elements.text, function (radio) {
        if (radio.checked) prefs.text = radio.value;
      });
      TOGGLES.forEach(function (key) {
        prefs[key] = !!(form.elements[key] && form.elements[key].checked);
      });
      return prefs;
    }

    function announce(message) {
      if (!status) return;
      /* Vider puis remplir : le même message est ré-annoncé s'il se répète. */
      status.textContent = "";
      window.setTimeout(function () { status.textContent = message; }, 100);
    }

    function open(trigger) {
      opener = trigger || toggle;
      syncForm(load());
      if (status) status.textContent = "";
      dialog.showModal();
    }

    function close() {
      if (dialog.open) dialog.close();
    }

    toggle.hidden = false;
    Array.prototype.forEach.call(document.querySelectorAll("[data-a11y-open]"), function (btn) {
      btn.hidden = false;
    });

    document.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-a11y-open], #a11y-toggle");
      if (trigger) {
        event.preventDefault();
        open(trigger);
      }
    });

    dialog.addEventListener("click", function (event) {
      if (event.target.closest("[data-a11y-close]")) {
        close();
        return;
      }
      /* Clic sur le fond (::backdrop) : la cible est le <dialog> lui-même,
         tout son contenu étant dans .a11y-dialog-inner. */
      if (event.target === dialog) close();
    });

    /* Échap ferme nativement le dialog ; on rend le focus au déclencheur. */
    dialog.addEventListener("close", function () {
      var target = opener && document.contains(opener) ? opener : toggle;
      target.focus();
    });

    form.addEventListener("change", function () {
      var prefs = readForm();
      save(prefs);
      apply(prefs);
    });

    form.addEventListener("submit", function (event) { event.preventDefault(); });

    dialog.querySelector("[data-a11y-reset]").addEventListener("click", function () {
      var prefs = defaults();
      syncForm(prefs);
      save(prefs);
      apply(prefs);
      announce("Paramètres d'affichage réinitialisés.");
    });

    /* Réaligne les classes sur la valeur stockée (elles ont normalement déjà
       été posées par head.html) et notifie les composants. */
    apply(load());

    /* Synchronise les onglets ouverts en parallèle. */
    window.addEventListener("storage", function (event) {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      var prefs = load();
      apply(prefs);
      syncForm(prefs);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
