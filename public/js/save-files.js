// Save Files (reviews index): preview selection, filter chips and sorting.
// Filters: OR within a type (genre/platform/year), AND across types. Slots stay real links,
// so without JS the list still works and the first preview stays visible.
(function () {
  var list = document.querySelector("[data-slot-list]");
  if (!list) return;

  var slots = Array.prototype.slice.call(list.querySelectorAll("[data-slot]"));
  var emptySlot = list.querySelector(".sf-slot-empty");
  var noMatch = list.querySelector("[data-no-match]");
  var count = document.querySelector("[data-files-count]");
  var buttons = Array.prototype.slice.call(document.querySelectorAll("[data-filter-btn]"));
  var allButton = document.querySelector("[data-filter-btn][data-filter-type='all']");
  var sortSelect = document.querySelector("[data-sort-select]");
  var previews = document.querySelectorAll("[data-preview-for]");

  var active = { genre: [], platform: [], year: [] };

  // ---- preview selection ----

  function select(slot) {
    if (!slot || slot.classList.contains("is-selected")) return;
    var slug = slot.getAttribute("data-slot");
    slots.forEach(function (s) { s.classList.toggle("is-selected", s === slot); });
    for (var i = 0; i < previews.length; i++) {
      previews[i].hidden = previews[i].getAttribute("data-preview-for") !== slug;
    }
  }

  slots.forEach(function (slot) {
    slot.addEventListener("mouseenter", function () { select(slot); });
    slot.addEventListener("focus", function () { select(slot); });
    // iOS Safari only applies :active (the phone tap highlight) when a touch listener exists
    slot.addEventListener("touchstart", function () {}, { passive: true });
  });

  // ---- filtering ----

  function listOf(slot, key) {
    return (slot.getAttribute("data-" + key) || "").split(",").filter(Boolean);
  }

  function anyIn(values, wanted) {
    return wanted.length === 0 || wanted.some(function (w) { return values.indexOf(w) !== -1; });
  }

  function matches(slot) {
    return anyIn(listOf(slot, "genres"), active.genre)
      && anyIn(listOf(slot, "platforms"), active.platform)
      && anyIn([slot.getAttribute("data-year") || ""], active.year);
  }

  function isFiltered() {
    return active.genre.length + active.platform.length + active.year.length > 0;
  }

  // File options go by the FILE number on the slots (default: 01 → 99); Oldest/Newest by publish date
  function sorted() {
    var mode = sortSelect ? sortSelect.value : "file-asc";
    return slots.slice().sort(function (a, b) {
      var ta = a.getAttribute("data-title"), tb = b.getAttribute("data-title");
      var fa = Number(a.getAttribute("data-file")), fb = Number(b.getAttribute("data-file"));
      var da = new Date(a.getAttribute("data-date")), db = new Date(b.getAttribute("data-date"));
      if (mode === "oldest") return da - db;
      if (mode === "newest") return db - da;
      if (mode === "file-desc") return fb - fa;
      if (mode === "az") return ta.localeCompare(tb);
      if (mode === "za") return tb.localeCompare(ta);
      return fa - fb; // "file-asc", the default
    });
  }

  function render() {
    var ordered = sorted();
    var visible = [];
    ordered.forEach(function (slot) {
      var show = matches(slot);
      slot.hidden = !show;
      if (show) visible.push(slot);
      list.insertBefore(slot, emptySlot); // keep the empty slot last
    });

    if (count) {
      var wip = visible.filter(function (s) { return s.hasAttribute("data-in-progress"); }).length;
      var done = visible.length - wip;
      count.textContent = done + (done === 1 ? " file" : " files") + (wip ? " · " + wip + " in progress" : "");
    }
    if (noMatch) noMatch.hidden = visible.length > 0;
    if (emptySlot) emptySlot.hidden = visible.length === 0;

    // keep the preview in sync with what's actually listed
    var current = list.querySelector(".is-selected");
    if (visible.length > 0 && (!current || current.hidden)) select(visible[0]);
  }

  function setPressed(btn, on) {
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var type = btn.getAttribute("data-filter-type");
      if (type === "all") {
        active = { genre: [], platform: [], year: [] };
        buttons.forEach(function (b) { setPressed(b, b === btn); });
      } else {
        var value = btn.getAttribute("data-filter-value");
        var values = active[type];
        var i = values.indexOf(value);
        if (i === -1) values.push(value);
        else values.splice(i, 1);
        setPressed(btn, i === -1);
        if (allButton) setPressed(allButton, !isFiltered());
      }
      render();
    });
  });

  if (sortSelect) {
    sortSelect.addEventListener("change", render);
    // browsers restore a changed <select> on Back; re-apply it so the list matches the dropdown
    if (sortSelect.value !== "file-asc") render();
  }
})();
