// Codex (search page): header, search box, section chips and results.
// Boss features follow the reader's per-game spoiler settings from the Bestiary
// (localStorage "bossSpoilerSettings"; same rules as public/js/boss-spoiler-filter.js).
import Fuse from "fuse.js";
import { useEffect, useMemo, useState, useDeferredValue } from "react";

const SPOILER_STORAGE_KEY = "bossSpoilerSettings";
const DEFAULT_SPOILER_SETTING = 0; // Hide all, same default as the Bestiary

// `type` values stay the same as before so old ?type= links keep working
const SECTIONS = [
  { type: "All", label: "All" },
  { type: "Review", label: "Save Files" },
  { type: "Boss Feature", label: "Bestiary" },
  { type: "I'm Excited", label: "Now Loading" },
];

function loadSpoilerSettings() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SPOILER_STORAGE_KEY));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function ResultTab({ entry }) {
  if (entry.kind === "boss") {
    return (
      <span className="cx-tab">
        <span className="cx-tab-label">Bestiary</span>
        <span className="cx-tab-value">Boss</span>
      </span>
    );
  }
  if (entry.kind === "excited") {
    return (
      <span className="cx-tab">
        <span className="cx-tab-label">Loading</span>
        <span className="cx-tab-value" aria-hidden="true">&#9654;</span>
      </span>
    );
  }
  return (
    <span className="cx-tab">
      <span className="cx-tab-label">File</span>
      <span className="cx-tab-value">{entry.tab}</span>
    </span>
  );
}

export default function SearchFilters({ searchIndex }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("All");
  const [initialized, setInitialized] = useState(false);
  // server render uses the default (Light only); the reader's saved settings load after mount
  const [spoilerSettings, setSpoilerSettings] = useState({});
  // defers re-rendering the results list so the input stays responsive while results catch up
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get("q");
    const initialType = params.get("type");

    if (initialQuery) setQuery(initialQuery);
    if (SECTIONS.some((s) => s.type === initialType)) setKind(initialType);
    setSpoilerSettings(loadSpoilerSettings());
    setInitialized(true);
  }, []);

  // what this reader is allowed to see: boss features above their level for that game are left out
  const allowed = useMemo(
    () =>
      searchIndex.filter((entry) => {
        if (entry.kind !== "boss") return true;
        const setting = typeof spoilerSettings[entry.game] === "number" ? spoilerSettings[entry.game] : DEFAULT_SPOILER_SETTING;
        return entry.level <= setting;
      }),
    [searchIndex, spoilerSettings]
  );

  const counts = useMemo(() => {
    const c = { All: allowed.length };
    for (const s of SECTIONS.slice(1)) c[s.type] = allowed.filter((e) => e.type === s.type).length;
    return c;
  }, [allowed]);

  const pool = useMemo(() => (kind === "All" ? allowed : allowed.filter((e) => e.type === kind)), [kind, allowed]);

  const fuse = useMemo(
    () =>
      new Fuse(pool, {
        keys: [
          { name: "title", weight: 3 },
          { name: "game", weight: 2 },
          { name: "genres", weight: 2 },
          { name: "platforms", weight: 2 },
          { name: "blurb", weight: 1 },
          { name: "description", weight: 1 },
        ],
        threshold: 0.35,
        ignoreLocation: true,
        minMatchCharLength: 2,
      }),
    [pool]
  );

  const q = deferredQuery.trim();
  const results = q ? fuse.search(q).map((r) => r.item) : pool;

  useEffect(() => {
    if (!initialized) return;

    const params = new URLSearchParams(window.location.search);
    if (query.trim()) params.set("q", query.trim());
    else params.delete("q");
    if (kind !== "All") params.set("type", kind);
    else params.delete("type");

    const next = params.toString();
    window.history.replaceState({}, "", next ? `${window.location.pathname}?${next}` : window.location.pathname);
  }, [query, kind, initialized]);

  return (
    <>
      <header className="kk-head">
        <div>
          <h1 className="kk-title">Codex</h1>
          <p className="kk-subtitle">Search the archive.</p>
        </div>
        <p className="kk-count" aria-live="polite">
          {results.length} {results.length === 1 ? "result" : "results"}
        </p>
      </header>

      <section className="kk-panel cx-panel" aria-label="Search">
        <label className="kk-label" htmlFor="codex-search">Search</label>
        <div className="cx-search">
          <span className="cx-search-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor"></circle>
              <path d="M20 20L16.65 16.65" stroke="currentColor" strokeLinecap="round"></path>
            </svg>
          </span>
          <input
            id="codex-search"
            className="cx-search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title, genre, platform..."
            autoFocus
          />
        </div>
        <div className="cx-chips" role="group" aria-label="Section">
          {SECTIONS.map((section) => (
            <button
              key={section.type}
              type="button"
              className={`cx-chip${kind === section.type ? " is-active" : ""}`}
              aria-pressed={kind === section.type}
              onClick={() => setKind(section.type)}
            >
              {section.label} &middot; {counts[section.type]}
            </button>
          ))}
        </div>
      </section>

      {results.length > 0 ? (
        <ul className="cx-results">
          {results.map((entry) => (
            <li key={entry.url}>
              <a href={entry.url} className={`cx-result cx-${entry.kind}`}>
                <ResultTab entry={entry} />
                <span className="cx-body">
                  <span className="cx-head">
                    <span className="cx-title">{entry.title}</span>
                    <span className="cx-date">{entry.date}</span>
                  </span>
                  {entry.meta.length > 0 && <span className="cx-meta">{entry.meta.join(" · ")}</span>}
                  {entry.blurb && <span className="cx-blurb">{entry.blurb}</span>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="cx-empty">
          <p className="cx-empty-title">No matches</p>
          <p className="cx-empty-text">
            {q ? "Try a broader title or genre, or switch the section above." : "Nothing in this section yet."}
          </p>
        </div>
      )}
    </>
  );
}
