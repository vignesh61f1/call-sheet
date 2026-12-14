import { useEffect, useMemo, useState } from "react";
import type { CallSheet, Scene, CastMember } from "./types";
import { loadSheet, saveSheet } from "./storage";
import { parseScenes } from "./parser";
import { formatTime, normalizeTime, timeKey } from "./time";

/* ----------------------------- small helpers ----------------------------- */

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatDate(iso: string): string {
  if (!iso) return "Date not set";
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Build a plain-text version of the sheet for share / copy. */
function sheetToText(s: CallSheet): string {
  const scenes = [...s.scenes].sort((a, b) => timeKey(a.time) - timeKey(b.time));
  const cast = [...s.cast].sort((a, b) => timeKey(a.callTime) - timeKey(b.callTime));
  const L: string[] = [];
  L.push(s.title.toUpperCase());
  L.push("CALL SHEET");
  L.push("");
  L.push(`Date:     ${formatDate(s.date)}`);
  L.push(`Location: ${s.location || "—"}`);
  L.push(`Call:     ${s.generalCall ? formatTime(s.generalCall) : "—"}`);
  if (scenes.length) {
    L.push("", "SCENES");
    for (const sc of scenes) {
      L.push(`  ${sc.time ? formatTime(sc.time) : "—"}  #${sc.number}  ${sc.description}`);
    }
  }
  if (cast.length) {
    L.push("", "CAST");
    for (const c of cast) {
      L.push(`  ${c.callTime ? formatTime(c.callTime) : "—"}  ${c.name} as ${c.character}`);
    }
  }
  if (s.notes.trim()) L.push("", "NOTES", s.notes.trim());
  return L.join("\n");
}

/* --------------------------------- app ----------------------------------- */

type View = "edit" | "sheet";

export default function App() {
  const [sheet, setSheet] = useState<CallSheet>(() => loadSheet());
  const [view, setView] = useState<View>("edit");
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

  async function share() {
    const text = sheetToText(sheet);
    const nav = navigator as Navigator & { share?: (d: { title: string; text: string }) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ title: `${sheet.title} — Call Sheet`, text });
        return;
      } catch {
        /* user cancelled — fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      flash("Call sheet copied to clipboard");
    } catch {
      flash("Could not share on this device");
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
        onShare={share}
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
          onImport={(scenes) => {
            patch({ scenes: [...sheet.scenes, ...scenes] });
            flash(`Added ${scenes.length} scene${scenes.length === 1 ? "" : "s"}`);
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
  onShare: () => void;
}) {
  return (
    <header className="topbar no-print">
      <div className="brand">
        <span className="clap" aria-hidden>🎬</span>
        <span className="brand-name">Call Sheet</span>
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
        <button className="btn ghost" onClick={props.onShare} title="Share or copy">Share</button>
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
  onImport: (scenes: Scene[]) => void;
}) {
  const { sheet } = props;
  return (
    <main className="editor">
      <section className="card">
        <h2 className="card-title">Shoot day</h2>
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
      </section>

      <AiHelper onImport={props.onImport} />

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Scenes</h2>
          <button className="btn small" onClick={props.addScene}>+ Scene</button>
        </div>
        {sheet.scenes.length === 0 && <p className="empty">No scenes yet. Add one or use the AI helper above.</p>}
        <div className="rows">
          {sheet.scenes.map((s) => (
            <div className="row scene-row" key={s.id}>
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
                placeholder="Scene description"
                aria-label="Scene description"
              />
              <TimeInput value={s.time} onCommit={(v) => props.updateScene(s.id, { time: v })} />
              <button className="btn icon" onClick={() => props.removeScene(s.id)} aria-label="Remove scene">✕</button>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Cast</h2>
          <button className="btn small" onClick={props.addCast}>+ Cast</button>
        </div>
        {sheet.cast.length === 0 && <p className="empty">No cast yet.</p>}
        <div className="rows">
          {sheet.cast.map((c) => (
            <div className="row cast-row" key={c.id}>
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
      </section>

      <section className="card">
        <h2 className="card-title">Notes</h2>
        <textarea
          value={sheet.notes}
          onChange={(e) => props.patch({ notes: e.target.value })}
          placeholder="Weather, parking, safety, catering…"
          rows={3}
        />
      </section>
    </main>
  );
}

/* ------------------------------- AI helper -------------------------------- */

function AiHelper(props: { onImport: (scenes: Scene[]) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const preview = useMemo(() => (text.trim() ? parseScenes(text) : []), [text]);

  return (
    <section className="card ai">
      <div className="card-head">
        <h2 className="card-title">
          <span className="spark" aria-hidden>✨</span> AI helper — paste a scene list
        </h2>
        <button className="btn small ghost" onClick={() => setOpen((o) => !o)}>
          {open ? "Hide" : "Open"}
        </button>
      </div>
      {open && (
        <div className="ai-body">
          <p className="hint">
            Paste scenes as plain text, one per line. It reads the number, description and time
            automatically — e.g. <code>1 - INT. KITCHEN - DAY - 8:00am</code>.
          </p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder={"1 - INT. KITCHEN - DAY - 8:00am\nScene 2: Car chase on the bridge, 14:30\n3. Rooftop confrontation @ 6pm"}
          />
          {preview.length > 0 && (
            <div className="ai-preview">
              <div className="ai-preview-head">Detected {preview.length} scene{preview.length === 1 ? "" : "s"}:</div>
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
          <div className="ai-actions">
            <button
              className="btn"
              disabled={preview.length === 0}
              onClick={() => {
                props.onImport(parseScenes(text));
                setText("");
                setOpen(false);
              }}
            >
              Add {preview.length || ""} to sheet
            </button>
            <button className="btn ghost" onClick={() => setText("")}>Clear</button>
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
      <div className="sheet-paper">
        <div className="sheet-head">
          <div>
            <div className="sheet-kicker">CALL SHEET</div>
            <h1 className="sheet-title">{sheet.title || "Untitled Shoot"}</h1>
          </div>
          <div className="call-badge">
            <span className="call-label">GENERAL CALL</span>
            <span className="call-time">{sheet.generalCall ? formatTime(sheet.generalCall) : "—"}</span>
          </div>
        </div>

        <div className="sheet-meta">
          <Meta label="Date" value={formatDate(sheet.date)} />
          <Meta label="Location" value={sheet.location || "—"} />
          <Meta label="Scenes" value={String(sheet.scenes.length)} />
          <Meta label="Cast" value={String(sheet.cast.length)} />
        </div>

        <SheetBlock title="Scenes">
          {scenes.length === 0 ? (
            <p className="empty">No scenes added.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr><th className="t-time">Time</th><th className="t-num">Scene</th><th>Description</th></tr>
              </thead>
              <tbody>
                {scenes.map((s) => (
                  <tr key={s.id}>
                    <td className="t-time">{s.time ? formatTime(s.time) : "—"}</td>
                    <td className="t-num">#{s.number || "—"}</td>
                    <td>{s.description || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SheetBlock>

        <SheetBlock title="Cast">
          {cast.length === 0 ? (
            <p className="empty">No cast added.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr><th className="t-time">Call</th><th>Name</th><th>Character</th></tr>
              </thead>
              <tbody>
                {cast.map((c) => (
                  <tr key={c.id}>
                    <td className="t-time">{c.callTime ? formatTime(c.callTime) : "—"}</td>
                    <td>{c.name || "—"}</td>
                    <td>{c.character || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SheetBlock>

        {sheet.notes.trim() && (
          <SheetBlock title="Notes">
            <p className="notes">{sheet.notes}</p>
          </SheetBlock>
        )}

        <div className="sheet-foot">Have a safe, on-time shoot. Made with the Call Sheet app.</div>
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

function Meta(props: { label: string; value: string }) {
  return (
    <div className="meta-item">
      <div className="meta-label">{props.label}</div>
      <div className="meta-value">{props.value}</div>
    </div>
  );
}

function SheetBlock(props: { title: string; children: React.ReactNode }) {
  return (
    <section className="sheet-block">
      <h2 className="block-title">{props.title}</h2>
      {props.children}
    </section>
  );
}

/**
 * Time input that accepts loose typing ("7pm", "730", "14:30") and normalizes
 * to "HH:MM" on blur/Enter. Shows the friendly label while not focused.
 */
function TimeInput(props: { value: string; onCommit: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(props.value);

  function commit() {
    const norm = normalizeTime(draft);
    props.onCommit(norm);
    setDraft(norm);
    setEditing(false);
  }

  return (
    <input
      className="time"
      aria-label="Time"
      value={editing ? draft : props.value ? formatTime(props.value) : ""}
      placeholder="Time"
      onFocus={() => {
        setDraft(props.value);
        setEditing(true);
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
    />
  );
}
