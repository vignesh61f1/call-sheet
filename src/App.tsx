import { useEffect, useMemo, useState } from "react";
import type { CallSheet, Scene, CastMember } from "./types";
import { loadSheet, saveSheet } from "./storage";
import { parseScenes, sceneTags } from "./parser";
import { fetchAiStatus, aiParseScenes, aiGenerateSheet } from "./ai";
import { formatTime, timeKey } from "./time";

/* ----------------------------- small helpers ----------------------------- */

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

function weekday(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { weekday: "long" });
}

/* --------- share: encode the whole sheet into a copy-able URL hash -------- */

function encodeSheet(s: CallSheet): string {
  const json = JSON.stringify(s);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeSheet(hash: string): CallSheet | null {
  try {
    const b64 = hash.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(escape(atob(b64)));
    const obj = JSON.parse(json) as CallSheet;
    if (obj && typeof obj === "object" && Array.isArray(obj.scenes) && Array.isArray(obj.cast)) return obj;
    return null;
  } catch {
    return null;
  }
}

function shareUrl(s: CallSheet): string {
  return `${location.origin}${location.pathname}#s=${encodeSheet(s)}`;
}

/* --------------------------------- app ----------------------------------- */

type View = "edit" | "sheet";

type GeneratedSheet = { title: string; location: string; scenes: Scene[]; cast: CastMember[] };

export default function App() {
  const [sheet, setSheet] = useState<CallSheet>(() => {
    // A shared link (#s=...) wins over local storage on first load.
    if (location.hash.startsWith("#s=")) {
      const imported = decodeSheet(location.hash.slice(3));
      if (imported) return imported;
    }
    return loadSheet();
  });
  const [view, setView] = useState<View>(() => (location.hash.startsWith("#s=") ? "sheet" : "edit"));
  const [toast, setToast] = useState<string>("");

  useEffect(() => {
    saveSheet(sheet);
  }, [sheet]);

  function patch(p: Partial<CallSheet>) {
    setSheet((s) => ({ ...s, ...p }));
  }

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2200);
  }

  /* scene ops */
  function addScene() {
    patch({ scenes: [...sheet.scenes, { id: uid("sc"), number: "", description: "", time: "" }] });
  }
  function updateScene(id: string, p: Partial<Scene>) {
    patch({ scenes: sheet.scenes.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  }
  function removeScene(id: string) {
    patch({ scenes: sheet.scenes.filter((s) => s.id !== id) });
  }

  /* cast ops */
  function addCast() {
    patch({ cast: [...sheet.cast, { id: uid("ca"), name: "", character: "", callTime: "" }] });
  }
  function updateCast(id: string, p: Partial<CastMember>) {
    patch({ cast: sheet.cast.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  }
  function removeCast(id: string) {
    patch({ cast: sheet.cast.filter((c) => c.id !== id) });
  }

  async function copyLink() {
    const url = shareUrl(sheet);
    try {
      await navigator.clipboard.writeText(url);
      flash("Shareable link copied to clipboard");
    } catch {
      // Clipboard blocked (e.g. insecure context) — put it in the URL bar so it can be copied by hand.
      location.hash = `#s=${encodeSheet(sheet)}`;
      flash("Link is in the address bar — copy it");
    }
  }

  return (
    <div className="app">
      <Header
        view={view}
        setView={setView}
        onPrint={() => {
          setView("sheet");
          window.setTimeout(() => window.print(), 80);
        }}
        onCopyLink={copyLink}
      />

      {view === "edit" ? (
        <Editor
          sheet={sheet}
          patch={patch}
          addScene={addScene}
          updateScene={updateScene}
          removeScene={removeScene}
          addCast={addCast}
          updateCast={updateCast}
          removeCast={removeCast}
          onImportScenes={(scenes) => {
            patch({ scenes: [...sheet.scenes, ...scenes] });
            flash(`Added ${scenes.length} scene${scenes.length === 1 ? "" : "s"}`);
          }}
          onGenerated={(r) => {
            setSheet((s) => ({
              ...s,
              title: s.title && s.title !== "Untitled Shoot" ? s.title : r.title || s.title,
              location: s.location || r.location,
              scenes: [...s.scenes, ...r.scenes],
              cast: [...s.cast, ...r.cast],
            }));
            flash(`Drafted ${r.scenes.length} scene${r.scenes.length === 1 ? "" : "s"} and ${r.cast.length} cast`);
          }}
        />
      ) : (
        <SheetView sheet={sheet} />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

/* -------------------------------- header --------------------------------- */

function Header(props: {
  view: View;
  setView: (v: View) => void;
  onPrint: () => void;
  onCopyLink: () => void;
}) {
  return (
    <header className="topbar no-print">
      <div className="brand">
        <Clapper />
        <span className="brand-name">Call&nbsp;Sheet</span>
      </div>
      <div className="tabs" role="tablist">
        <button
          role="tab"
          aria-selected={props.view === "edit"}
          className={props.view === "edit" ? "tab active" : "tab"}
          onClick={() => props.setView("edit")}
        >
          Edit
        </button>
        <button
          role="tab"
          aria-selected={props.view === "sheet"}
          className={props.view === "sheet" ? "tab active" : "tab"}
          onClick={() => props.setView("sheet")}
        >
          Call Sheet
        </button>
      </div>
      <div className="actions">
        <button className="btn ghost" onClick={props.onCopyLink} title="Copy a shareable link">Copy link</button>
        <button className="btn ghost" onClick={props.onPrint} title="Print or save as PDF">Print</button>
      </div>
    </header>
  );
}

/* -------------------------------- editor --------------------------------- */

function Editor(props: {
  sheet: CallSheet;
  patch: (p: Partial<CallSheet>) => void;
  addScene: () => void;
  updateScene: (id: string, p: Partial<Scene>) => void;
  removeScene: (id: string) => void;
  addCast: () => void;
  updateCast: (id: string, p: Partial<CastMember>) => void;
  removeCast: (id: string) => void;
  onImportScenes: (scenes: Scene[]) => void;
  onGenerated: (r: GeneratedSheet) => void;
}) {
  const { sheet } = props;
  return (
    <main className="editor">
      <section className="card">
        <div className="card-bar">Shoot day</div>
        <div className="card-body">
          <div className="grid">
            <Field label="Production title" wide>
              <input
                value={sheet.title}
                onChange={(e) => props.patch({ title: e.target.value })}
                placeholder="e.g. The Long Night"
              />
            </Field>
            <Field label="Date">
              <input type="date" value={sheet.date} onChange={(e) => props.patch({ date: e.target.value })} />
            </Field>
            <Field label="General call time">
              <TimeInput value={sheet.generalCall} onCommit={(v) => props.patch({ generalCall: v })} />
            </Field>
            <Field label="Location" wide>
              <input
                value={sheet.location}
                onChange={(e) => props.patch({ location: e.target.value })}
                placeholder="e.g. Marine Drive, Mumbai"
              />
            </Field>
          </div>
        </div>
      </section>

      <AiHelper onImportScenes={props.onImportScenes} onGenerated={props.onGenerated} />

      <section className="card">
        <div className="card-bar">
          Scenes
          <button className="btn small" onClick={props.addScene}>+ Scene</button>
        </div>
        <div className="card-body">
          {sheet.scenes.length === 0 && <p className="empty">No scenes yet. Add one or use the scene importer above.</p>}
          {sheet.scenes.length > 0 && (
            <div className="editrow head scene-row">
              <span>Scene #</span><span>Description</span><span>Time</span><span></span>
            </div>
          )}
          <div className="rows">
            {sheet.scenes.map((s) => (
              <div className="editrow scene-row" key={s.id}>
                <input
                  className="num"
                  value={s.number}
                  onChange={(e) => props.updateScene(s.id, { number: e.target.value })}
                  placeholder="#"
                  aria-label="Scene number"
                />
                <input
                  className="flex"
                  value={s.description}
                  onChange={(e) => props.updateScene(s.id, { description: e.target.value })}
                  placeholder="INT. KITCHEN — DAY"
                  aria-label="Scene description"
                />
                <TimeInput value={s.time} onCommit={(v) => props.updateScene(s.id, { time: v })} />
                <button className="btn icon" onClick={() => props.removeScene(s.id)} aria-label="Remove scene">✕</button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-bar">
          Cast
          <button className="btn small" onClick={props.addCast}>+ Cast</button>
        </div>
        <div className="card-body">
          {sheet.cast.length === 0 && <p className="empty">No cast yet.</p>}
          {sheet.cast.length > 0 && (
            <div className="editrow head cast-row">
              <span>Name</span><span>Character</span><span>Call</span><span></span>
            </div>
          )}
          <div className="rows">
            {sheet.cast.map((c) => (
              <div className="editrow cast-row" key={c.id}>
                <input
                  className="flex"
                  value={c.name}
                  onChange={(e) => props.updateCast(c.id, { name: e.target.value })}
                  placeholder="Actor name"
                  aria-label="Actor name"
                />
                <input
                  className="flex"
                  value={c.character}
                  onChange={(e) => props.updateCast(c.id, { character: e.target.value })}
                  placeholder="Character"
                  aria-label="Character"
                />
                <TimeInput value={c.callTime} onCommit={(v) => props.updateCast(c.id, { callTime: v })} />
                <button className="btn icon" onClick={() => props.removeCast(c.id)} aria-label="Remove cast">✕</button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-bar">Notes</div>
        <div className="card-body">
          <textarea
            value={sheet.notes}
            onChange={(e) => props.patch({ notes: e.target.value })}
            placeholder="Weather, parking, safety, catering…"
            rows={3}
          />
        </div>
      </section>
    </main>
  );
}

/* ------------------------- scene importer + AI --------------------------- */

function AiHelper(props: {
  onImportScenes: (scenes: Scene[]) => void;
  onGenerated: (r: GeneratedSheet) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"" | "parse" | "generate">("");
  const [error, setError] = useState("");
  const preview = useMemo(() => (text.trim() ? parseScenes(text) : []), [text]);
  const [ai, setAi] = useState(false);
  const [aiLabel, setAiLabel] = useState("");
  useEffect(() => {
    let live = true;
    fetchAiStatus().then((s) => {
      if (live) { setAi(s.enabled); setAiLabel(s.label); }
    });
    return () => { live = false; };
  }, []);

  async function run(kind: "parse" | "generate") {
    if (!text.trim() || busy) return;
    setBusy(kind);
    setError("");
    try {
      if (kind === "parse") {
        const scenes = await aiParseScenes(text);
        if (!scenes.length) throw new Error("AI found no scenes in that text.");
        props.onImportScenes(scenes);
      } else {
        const result = await aiGenerateSheet(text);
        props.onGenerated(result);
      }
      setText("");
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="card ai">
      <div className="card-bar">
        <span className="bar-label"><ImportIcon /> Scene importer</span>
        <span className="ai-chip" title={ai ? aiLabel : "Set a provider key in .env (local) or your host's env vars"}>
          <span className={ai ? "dot on" : "dot"} aria-hidden />
          {ai ? `AI on · ${aiLabel}` : "AI off · local parser"}
        </span>
        <button className="btn small ghost" onClick={() => setOpen((o) => !o)}>{open ? "Hide" : "Open"}</button>
      </div>

      {open && (
        <div className="card-body ai-body">
          <ul className="cap-list">
            <li><b>Import list</b> — paste a plain-text scene list; parsed instantly, offline. Always available.</li>
            <li className={ai ? "" : "cap-off"}><b>Smart import (AI)</b> — pull scenes out of messy notes or an email, with clean sluglines and times.</li>
            <li className={ai ? "" : "cap-off"}><b>Generate day (AI)</b> — describe a premise and get a draft title, scenes and cast to edit.</li>
          </ul>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder={
              ai
                ? "Paste a scene list, OR describe the day, e.g. 'A tense one-day heist thriller in a Mumbai bank, dawn to dusk.'"
                : "1 - INT. KITCHEN - DAY - 8:00am\nScene 2: Car chase on the bridge, 14:30\n3. Rooftop confrontation @ 6pm"
            }
          />

          {preview.length > 0 && (
            <div className="ai-preview">
              <div className="ai-preview-head">Local parser sees {preview.length} scene{preview.length === 1 ? "" : "s"}:</div>
              <ul>
                {preview.map((s) => (
                  <li key={s.id}>
                    <b>#{s.number}</b> {s.description}{" "}
                    <span className="muted">{s.time ? formatTime(s.time) : "no time"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && <div className="ai-error" role="alert">{error}</div>}

          <div className="ai-actions">
            <button className="btn" disabled={!!busy || preview.length === 0} onClick={() => { props.onImportScenes(parseScenes(text)); setText(""); setOpen(false); }}>
              Import list {preview.length ? `(${preview.length})` : ""}
            </button>
            <span className="tip" title={(ai ? "" : "Enable by adding one API key to .env, then restart. ") + "Smart import (AI): reads messy pasted text — emails, prose, rough notes — and extracts clean scenes (sluglines + times) the plain parser can't."}>
              <button className="btn ghost" disabled={!ai || !!busy || !text.trim()} onClick={() => run("parse")}>
                {busy === "parse" ? "Thinking…" : "Smart import (AI)"}
              </button>
            </span>
            <span className="tip" title={(ai ? "" : "Enable by adding one API key to .env, then restart. ") + "Generate day (AI): describe the shoot in one sentence and it drafts a whole sheet — title, location, scenes and cast — for you to edit."}>
              <button className="btn ghost" disabled={!ai || !!busy || !text.trim()} onClick={() => run("generate")}>
                {busy === "generate" ? "Drafting…" : "Generate day (AI)"}
              </button>
            </span>
            <button className="btn ghost" disabled={!!busy} onClick={() => { setText(""); setError(""); }}>Clear</button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------ sheet view -------------------------------- */

function SheetView({ sheet }: { sheet: CallSheet }) {
  const scenes = [...sheet.scenes].sort((a, b) => timeKey(a.time) - timeKey(b.time));
  const cast = [...sheet.cast].sort((a, b) => timeKey(a.callTime) - timeKey(b.callTime));

  return (
    <main className="sheet" id="printable">
      <div className="cs">
        {/* masthead */}
        <div className="cs-top">
          <div className="cs-titleblock">
            <div className="cs-super">CALL SHEET</div>
            <div className="cs-title">{sheet.title || "Untitled Shoot"}</div>
          </div>
          <div className="cs-callbox">
            <div className="cs-callbox-label">CREW CALL</div>
            <div className="cs-callbox-time">{sheet.generalCall ? formatTime(sheet.generalCall) : "—"}</div>
          </div>
        </div>

        {/* info strip */}
        <div className="cs-info">
          <InfoCell label="Date" value={formatDate(sheet.date)} />
          <InfoCell label="Day" value={weekday(sheet.date)} />
          <InfoCell label="Location" value={sheet.location || "—"} grow />
          <InfoCell label="Scenes" value={String(sheet.scenes.length)} />
          <InfoCell label="Cast" value={String(sheet.cast.length)} />
        </div>

        {/* scenes */}
        <div className="cs-section-label">Shooting Schedule</div>
        {scenes.length === 0 ? (
          <div className="cs-empty">No scenes scheduled.</div>
        ) : (
          <table className="cs-table">
            <colgroup>
              <col className="c-time" />
              <col className="c-scene" />
              <col className="c-ie" />
              <col className="c-dn" />
              <col />
            </colgroup>
            <thead>
              <tr><th>Time</th><th>Sc&nbsp;#</th><th>I/E</th><th>D/N</th><th>Set / Description</th></tr>
            </thead>
            <tbody>
              {scenes.map((s) => {
                const tags = sceneTags(s.description);
                return (
                  <tr key={s.id}>
                    <td className="mono bold">{s.time ? formatTime(s.time) : "—"}</td>
                    <td className="bold center">{s.number || "—"}</td>
                    <td className="center tag">{tags.ie || "—"}</td>
                    <td className="center tag">{tags.dn || "—"}</td>
                    <td className="slug">{s.description || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* cast */}
        <div className="cs-section-label">Cast &amp; Call Times</div>
        {cast.length === 0 ? (
          <div className="cs-empty">No cast listed.</div>
        ) : (
          <table className="cs-table">
            <colgroup>
              <col className="c-num" />
              <col className="c-time" />
              <col />
              <col />
            </colgroup>
            <thead>
              <tr><th>#</th><th>Call</th><th>Cast Member</th><th>Character</th></tr>
            </thead>
            <tbody>
              {cast.map((c, i) => (
                <tr key={c.id}>
                  <td className="center muted-cell">{i + 1}</td>
                  <td className="mono bold">{c.callTime ? formatTime(c.callTime) : "—"}</td>
                  <td className="bold">{c.name || "—"}</td>
                  <td>{c.character || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {sheet.notes.trim() && (
          <>
            <div className="cs-section-label">Notes</div>
            <div className="cs-notes">{sheet.notes}</div>
          </>
        )}

        <div className="cs-foot">
          <span>{sheet.title || "Call Sheet"}</span>
          <span>Times shown in day order · Have a safe, on-time shoot</span>
        </div>
      </div>
    </main>
  );
}

/* --------------------------- tiny presentational -------------------------- */

function Field(props: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={props.wide ? "field wide" : "field"}>
      <span className="field-label">{props.label}</span>
      {props.children}
    </label>
  );
}

function InfoCell(props: { label: string; value: string; grow?: boolean }) {
  return (
    <div className={props.grow ? "cs-info-cell grow" : "cs-info-cell"}>
      <div className="cs-info-label">{props.label}</div>
      <div className="cs-info-value">{props.value}</div>
    </div>
  );
}

/* -------------------------------- icons ---------------------------------- */

function Clapper() {
  return (
    <svg className="logo-mark" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="2.5" y="8.5" width="19" height="12" rx="1.6" fill="currentColor" opacity="0.12" />
      <rect x="2.5" y="8.5" width="19" height="12" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3 8.5 L7 4.2 L10 6.1 L6 10.4 Z M9 5.4 L13 3.1 L16 5 L12 7.3 Z M15 4.3 L19 2 L21.5 4 L18 6.2 Z"
        fill="currentColor" />
    </svg>
  );
}

function ImportIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12" />
      <path d="M8 11l4 4 4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

/* --------------------------------- inputs -------------------------------- */

/**
 * Native time picker bound to the internal "HH:MM" (24h) value. The browser
 * renders its own clock / spinner UI; the sheet view re-labels it in 12h.
 */
function TimeInput(props: { value: string; onCommit: (v: string) => void }) {
  return (
    <input
      type="time"
      className="time"
      aria-label="Time"
      value={props.value}
      onChange={(e) => props.onCommit(e.target.value)}
    />
  );
}
