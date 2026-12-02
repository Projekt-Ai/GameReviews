// Spoiler settings for the boss features index ("Bestiary"). The page is built with every game at
// DEFAULT_SETTING, so this only re-renders games whose saved setting differs.
// Each game has a card in the Spoiler Settings panel [data-spoiler-select] that opens a menu of levels;
// the panel footer's "Set all to" pills [data-spoiler-all-value] set every game at once.
// Settings: 0 = hide all, 1-4 = highest level shown (Light, Mild, Heavy, Finale).
// The same storage key is read by BossFeatureLayout.astro on article pages.
(function () {
  var STORAGE_KEY = "bossSpoilerSettings";
  var DEFAULT_SETTING = 0; // "Hide all" until the reader picks a level (keep in sync with bossfeatures/index.astro)
  var SETTING_NAMES = ["Hide all", "Light", "Mild", "Heavy", "Finale"];

  function loadSettings() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveSettings(s) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch (e) {}
  }

  function settingFor(game) {
    var v = settings[game];
    return typeof v === "number" ? v : DEFAULT_SETTING;
  }

  function stateFor(level, setting) {
    if (setting === 0) return "hidden";
    if (level <= setting) return "shown";
    if (level === setting + 1) return "covered";
    return "hidden";
  }

  function setContent(card, on) {
    var content = card.querySelector("[data-spoiler-content]");
    var tpl = card.querySelector("[data-spoiler-template]");
    if (!content || !tpl) return;
    content.innerHTML = "";
    if (on) content.appendChild(tpl.content.cloneNode(true));
  }

  function setRevealed(card, on) {
    var btn = card.querySelector("[data-spoiler-reveal]");
    setContent(card, on);
    card.classList.toggle("bf-gate-revealed", on);
    if (btn) {
      btn.setAttribute("aria-expanded", on ? "true" : "false");
      btn.textContent = on ? "Hide" : "Reveal";
    }
  }

  function renderCard(card, setting) {
    var level = parseInt(card.getAttribute("data-spoiler-level"), 10);
    var state = stateFor(level, setting);
    var cover = card.querySelector("[data-spoiler-cover]");

    card.hidden = state === "hidden";
    if (!cover) return; // Light cards have no cover; their content is always in the page
    cover.hidden = state !== "covered";
    setRevealed(card, false);
    setContent(card, state === "shown");
  }

  function renderGame(game) {
    var setting = settingFor(game);
    var cards = document.querySelectorAll("[data-spoiler-card]");
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute("data-spoiler-game") === game) renderCard(cards[i], setting);
    }
  }

  function updateCounts() {
    var cards = document.querySelectorAll("[data-spoiler-card]");
    var visible = 0;
    for (var i = 0; i < cards.length; i++) {
      if (!cards[i].hidden) visible++;
    }

    var count = document.querySelector("[data-spoiler-count]");
    if (count) count.textContent = visible + (visible === 1 ? " essay" : " essays");

    // per game: hide the entry grid when nothing shows, and count what's above the reader's level
    var games = document.querySelectorAll("[data-spoiler-game-section]");
    for (var g = 0; g < games.length; g++) {
      var gameCards = games[g].querySelectorAll("[data-spoiler-card]");
      var hiddenCount = 0;
      for (var c = 0; c < gameCards.length; c++) {
        if (gameCards[c].hidden) hiddenCount++;
      }
      var entries = games[g].querySelector("[data-spoiler-entries]");
      if (entries) entries.hidden = hiddenCount === gameCards.length;
      var beyond = games[g].querySelector("[data-spoiler-beyond]");
      if (beyond) {
        beyond.hidden = hiddenCount === 0;
        beyond.textContent = "+" + hiddenCount + (hiddenCount === 1 ? " entry" : " entries") + " beyond your reveal level";
      }
    }

    var empty = document.querySelector("[data-spoiler-empty]");
    if (empty) empty.hidden = visible > 0 || cards.length === 0;
  }

  function setPressed(btn, on) {
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  // update a game's panel card (level name, bars, menu) and the level label in its section header
  function syncPanelCard(panelCard, value) {
    var game = panelCard.getAttribute("data-spoiler-select");
    var name = SETTING_NAMES[value] || SETTING_NAMES[DEFAULT_SETTING];
    panelCard.setAttribute("data-comfort", String(value));

    var levelEl = panelCard.querySelector("[data-spoiler-card-level]");
    if (levelEl) levelEl.textContent = name;

    var bars = panelCard.querySelectorAll(".bx-bar");
    for (var i = 0; i < bars.length; i++) bars[i].classList.toggle("active", i < value);

    var options = panelCard.querySelectorAll(".spoiler-option");
    for (var k = 0; k < options.length; k++) {
      setPressed(options[k], options[k].getAttribute("data-spoiler-value") === String(value));
    }

    var headers = document.querySelectorAll("[data-spoiler-level-for]");
    for (var h = 0; h < headers.length; h++) {
      if (headers[h].getAttribute("data-spoiler-level-for") !== game) continue;
      headers[h].setAttribute("data-comfort", String(value));
      var text = headers[h].querySelector("[data-spoiler-level-text]");
      if (text) text.textContent = name;
    }
  }

  function applySetting(panelCard, value) {
    var game = panelCard.getAttribute("data-spoiler-select");
    if (value === DEFAULT_SETTING) delete settings[game];
    else settings[game] = value;
    syncPanelCard(panelCard, value);
    renderGame(game);
  }

  // "Set all to": a level deeper than a game's deepest entry means that game's deepest level
  function clampedFor(panelCard, value) {
    var max = parseInt(panelCard.getAttribute("data-max-level"), 10);
    return isNaN(max) ? value : Math.min(value, max);
  }

  // a "Set all to" pill is lit when every game sits at that level (or its own max, if lower).
  // Several can qualify at once (e.g. Heavy and Finale when no game goes past Heavy): light the lowest.
  function syncAllPills() {
    var allButtons = document.querySelectorAll("[data-spoiler-all-value]");
    var lit = false;
    for (var j = 0; j < allButtons.length; j++) {
      var value = parseInt(allButtons[j].getAttribute("data-spoiler-all-value"), 10);
      var matchesAll = panelCards.length > 0;
      for (var i = 0; i < panelCards.length; i++) {
        var game = panelCards[i].getAttribute("data-spoiler-select");
        if (settingFor(game) !== clampedFor(panelCards[i], value)) { matchesAll = false; break; }
      }
      setPressed(allButtons[j], matchesAll && !lit);
      if (matchesAll) lit = true;
    }
  }

  function setMenu(panelCard, open) {
    var toggle = panelCard.querySelector("[data-spoiler-toggle]");
    var menu = panelCard.querySelector(".bx-setting-menu");
    if (!toggle || !menu) return;
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    panelCard.classList.toggle("is-open", open);
  }

  function closeAllMenus() {
    for (var i = 0; i < panelCards.length; i++) setMenu(panelCards[i], false);
  }

  var settings = loadSettings();
  var panelCards = document.querySelectorAll("[data-spoiler-select]");

  for (var p = 0; p < panelCards.length; p++) {
    var game = panelCards[p].getAttribute("data-spoiler-select");
    if (settingFor(game) !== DEFAULT_SETTING) {
      syncPanelCard(panelCards[p], settingFor(game));
      renderGame(game);
    }
  }
  updateCounts();
  syncAllPills();

  for (var q = 0; q < panelCards.length; q++) {
    (function (panelCard) {
      var toggle = panelCard.querySelector("[data-spoiler-toggle]");
      toggle.addEventListener("click", function () {
        var open = toggle.getAttribute("aria-expanded") !== "true";
        closeAllMenus();
        setMenu(panelCard, open);
        if (open) {
          var current = panelCard.querySelector(".spoiler-option.active") || panelCard.querySelector(".spoiler-option");
          if (current) current.focus();
        }
      });

      var options = panelCard.querySelectorAll(".spoiler-option");
      for (var j = 0; j < options.length; j++) {
        options[j].addEventListener("click", function () {
          applySetting(panelCard, parseInt(this.getAttribute("data-spoiler-value"), 10));
          saveSettings(settings);
          updateCounts();
          syncAllPills();
          setMenu(panelCard, false);
          toggle.focus();
        });
      }
    })(panelCards[q]);
  }

  var resetBtn = document.querySelector("[data-spoiler-reset]");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      settings = {};
      saveSettings(settings);
      closeAllMenus();
      for (var i = 0; i < panelCards.length; i++) {
        syncPanelCard(panelCards[i], DEFAULT_SETTING);
        renderGame(panelCards[i].getAttribute("data-spoiler-select"));
      }
      updateCounts();
      syncAllPills();
    });
  }

  var allButtons = document.querySelectorAll("[data-spoiler-all-value]");
  for (var a = 0; a < allButtons.length; a++) {
    allButtons[a].addEventListener("click", function () {
      var value = parseInt(this.getAttribute("data-spoiler-all-value"), 10);
      closeAllMenus();
      for (var i = 0; i < panelCards.length; i++) {
        applySetting(panelCards[i], clampedFor(panelCards[i], value));
      }
      saveSettings(settings);
      updateCounts();
      syncAllPills();
    });
  }

  document.addEventListener("click", function (e) {
    // Reveal / Hide on covered cards
    var btn = e.target.closest("[data-spoiler-reveal]");
    if (btn) {
      var card = btn.closest("[data-spoiler-card]");
      setRevealed(card, btn.getAttribute("aria-expanded") !== "true");
      return;
    }
    // clicking anywhere outside a game card closes its menu
    if (!e.target.closest("[data-spoiler-select]")) closeAllMenus();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var open = document.querySelector(".bx-setting.is-open");
    if (!open) return;
    setMenu(open, false);
    open.querySelector("[data-spoiler-toggle]").focus();
  });
})();
