// The Deckhand window. The stage app's shell: icon rail, thread list, breadcrumb,
// and the empty-state composer. Workspace menus sit above the breadcrumb. Quark's
// screens (the open conversation, the work board, decisions, and the rest) render
// in the main column.
import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { href, Route, go } from "../nav";
import { RouteView } from "../routes";
import { ScreenBoundary } from "./ScreenBoundary";
import { WorkspaceBar } from "./WorkspaceBar";
import { useCapabilities, useStore } from "../store";
import "./deckhand-shell.css";

function age(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h`;
  const days = Math.round(hours / 24);
  return `${days}d`;
}

export function DeckhandShell({ route, banners }: { route: Route; banners: React.ReactNode }) {
  const home = route.name === "projects";
  const projects = useStore((s) => s.projects);
  const connected = useStore((s) => s.connected);
  const caps = useCapabilities();
  const [query, setQuery] = useState("");
  const [settledOpen, setSettledOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [harness, setHarness] = useState("");
  const [model, setModel] = useState("");
  const [models, setModels] = useState<{ id: string; label: string }[]>([]);
  const [file, setFile] = useState<File | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(projects)
      .filter((p) => !p.archived_at)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || (p.goal ?? "").toLowerCase().includes(q))
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  }, [projects, query]);
  const settled = useMemo(
    () => Object.values(projects).filter((p) => p.archived_at).sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)),
    [projects],
  );
  const openId = "id" in route ? route.id : "project" in route ? route.project : undefined;

  useEffect(() => {
    let stop = false;
    void api.harnesses().then(async (list) => {
      const usable = list.filter((h) => h.roles.includes("coordinator"));
      const pick = usable.find((h) => h.install.installed) ?? usable[0];
      if (!pick || stop) return;
      setHarness(pick.id);
      try {
        const catalog = await api.harnessModels(pick.id);
        if (stop) return;
        setModels(catalog.models.map((m) => ({ id: m.id, label: modelName(m.id) })));
        const preferred = catalog.models.find((m) => m.default) ?? catalog.models[0];
        if (preferred) setModel(preferred.id);
      } catch {
        if (!stop) setModels([]);
      }
    }).catch(() => { if (!stop) setModels([]); });
    return () => { stop = true; };
  }, []);

  async function startThread() {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setErr("");
    try {
      // A composer message is a thread: its own coordinator, kept out of Overview by the
      // thread glyph. It is not hidden, so a decision or a pull request from it still shows.
      // A project is the explicit form, or a ticket. Both stay gated: a draft waits for a person.
      const created = await api.createProject({
        name: text.split("\n")[0].slice(0, 80),
        goal: text,
        delivery: "gated",
        ...(harness ? { agent_config: { harness, model: model || null } } : {}),
      });
      await api.setProjectIcon(created.id, { icon: "thread" });
      if (file) await api.attach(created.id, file, file.name);
      await api.sendChat(created.id, text);
      setDraft("");
      setFile(null);
      go({ name: "project", id: created.id });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The thread did not start");
    } finally {
      setBusy(false);
    }
  }

  const editor = caps.editor_url_template?.trim();
  const editorHref = editor ? editor.replaceAll("{path}", "") : "/api/vscode/";

  return (
    <div className="dh-shell">
      <nav className="dh-rail" aria-label="Deckhand">
        <a className="dh-rail-btn" href={href({ name: "projects" })} aria-label="New thread" title="New thread">
          <RailIcon d="M4 6h16M4 12h16M4 18h10" />
        </a>
        <a className={"dh-rail-btn" + (home ? " on" : "")} href={href({ name: "projects" })} aria-label="Home" title="Home">
          <RailIcon d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
        </a>
        <a className="dh-rail-btn" href={href({ name: "board" })} aria-label="Work" title="Work">
          <RailIcon d="M5 5h4v14H5zM15 5h4v9h-4z" />
        </a>
        <a className="dh-rail-btn" href={href({ name: "inbox" })} aria-label="Decisions" title="Decisions">
          <RailIcon d="M5 6h14v10H5zM8 10h8M8 13h5" />
        </a>
        <a className="dh-rail-btn" href="/deckhand/settings" aria-label="Workspace settings" title="Workspace settings">
          <RailIcon d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2" />
        </a>
      </nav>

      <aside className="dh-side">
        <a className="dh-brand" href={href({ name: "projects" })}>
          <span className="dh-mark">D</span>
          <span>Deckhand</span>
        </a>
        <label className="dh-search">
          <span className="dh-search-icon" aria-hidden="true">
            <RailIcon d="M10 4a6 6 0 1 0 3.9 10.6L19 19.7 20.4 18l-5.1-5.1A6 6 0 0 0 10 4z" />
          </span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search threads" />
        </label>
        <div className="dh-threads">
          <a className={"dh-thread" + (home ? " on" : "")} href={href({ name: "projects" })}>
            <span className="dh-thread-line">
              <ThreadMark />
              <span className="dh-thread-title">Deckhand</span>
            </span>
          </a>
          {rows.map((p) => (
            <a key={p.id} className={"dh-thread" + (openId === p.id ? " on" : "")} href={href({ name: "project", id: p.id })}>
              <span className="dh-thread-line">
                <ThreadMark />
                <span className="dh-thread-title">{p.name}</span>
                <span className="dh-thread-age">{age(p.updated_at)}</span>
              </span>
            </a>
          ))}
        </div>
        <button type="button" className="dh-settled" aria-expanded={settledOpen} onClick={() => setSettledOpen((v) => !v)}>
          <span>Settled</span>
          <span className="dh-settled-n">{settled.length}</span>
        </button>
        {settledOpen && settled.map((p) => (
          <a key={p.id} className="dh-thread settled" href={href({ name: "project", id: p.id })}>
            <span className="dh-thread-line">
              <ThreadMark />
              <span className="dh-thread-title">{p.name}</span>
              <span className="dh-thread-age">{age(p.updated_at)}</span>
            </span>
          </a>
        ))}
        <a className="dh-usage" href={href({ name: "allMetrics" })}>
          <span className="dh-usage-head">Usage</span>
          <span className="dh-usage-row"><span>Last 7 days</span></span>
        </a>
      </aside>

      <div className="dh-main">
        <WorkspaceBar />
        {!connected && (
          <div className="dh-reconnect" role="status">
            <span>This workspace is reconnecting. The agent did not answer.</span>
            <button type="button" onClick={() => location.reload()}>Retry now</button>
          </div>
        )}
        {banners}
        <div className="main-stage">
          {home ? (
            <Home
              draft={draft}
              setDraft={setDraft}
              busy={busy}
              err={err}
              editorHref={editorHref}
              model={model}
              models={models}
              fileName={file?.name ?? ""}
              onFile={setFile}
              onModel={setModel}
              onSend={() => void startThread()}
            />
          ) : (
            <ScreenBoundary resetKey={JSON.stringify(route)}><RouteView /></ScreenBoundary>
          )}
        </div>
      </div>
    </div>
  );
}

function Home({ draft, setDraft, busy, err, editorHref, model, models, fileName, onFile, onModel, onSend }: {
  draft: string;
  setDraft: (v: string) => void;
  busy: boolean;
  err: string;
  editorHref: string;
  model: string;
  models: { id: string; label: string }[];
  fileName: string;
  onFile: (f: File | null) => void;
  onModel: (id: string) => void;
  onSend: () => void;
}) {
  return (
    <div className="dh-home">
      <aside className="dh-card">
        <div className="dh-card-host">{location.hostname}</div>
        <a className="dh-card-row" href={editorHref} target="_blank" rel="noreferrer">Open in VS Code (Web)</a>
        <a className="dh-card-row" href={href({ name: "new" })}>+ Add project script</a>
        <a className="dh-card-row" href={href({ name: "new" })}>Initialize Git</a>
      </aside>
      <div className="dh-home-copy">
        <h1>What should we build in Deckhand?</h1>
        <a className="dh-start" href={href({ name: "new" })}>or start a project</a>
        <form className="dh-composer" onSubmit={(e) => { e.preventDefault(); onSend(); }}>
          <textarea
            data-testid="dock"
            value={draft}
            placeholder="Ask anything. @ files, $ skills, / commands"
            rows={2}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend(); }
            }}
          />
          <div className="dh-composer-bar">
            <label className="dh-composer-tool">
              <RailIcon d="M8 12v6h8v-6M12 4v8M9 7l3-3 3 3" />
              <input type="file" aria-label="Attach a file" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
            </label>
            {fileName ? <span className="dh-file">{fileName}</span> : null}
            <ModelChip model={model} models={models} onModel={onModel} />
            <button type="submit" className="dh-send" aria-label="Send" disabled={busy || !draft.trim()}>
              <RailIcon d="M12 19V5M6 11l6-6 6 6" />
            </button>
          </div>
        </form>
        <div className="dh-home-foot">
          <span>Drafts wait for you</span>
        </div>
        {err ? <p className="dh-home-err" role="alert">{err}</p> : null}
      </div>
    </div>
  );
}

function modelName(id: string): string {
  const known: Record<string, string> = {
    opus: "Opus",
    sonnet: "Sonnet",
    haiku: "Haiku",
    opusplan: "Opus plan",
    auto: "Auto",
  };
  if (known[id]) return known[id];
  const claude = /^claude-(opus|sonnet|haiku)-(.+)$/i.exec(id);
  if (claude) {
    const family = claude[1].toLowerCase();
    return `${family[0].toUpperCase()}${family.slice(1)} ${claude[2]}`;
  }
  return id;
}

function ModelChip({ model, models, onModel }: {
  model: string;
  models: { id: string; label: string }[];
  onModel: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const label = model ? modelName(model) : "Workspace model";
  return (
    <div className="dh-model-wrap">
      <button
        type="button"
        className="dh-model"
        aria-label="Model"
        aria-haspopup={models.length > 1 ? "listbox" : undefined}
        aria-expanded={models.length > 1 ? open : undefined}
        onClick={() => { if (models.length > 1) setOpen((v) => !v); }}
      >
        <Spark />
        <span>{label}</span>
      </button>
      {open && models.length > 1 && (
        <ul className="dh-model-menu" role="listbox" aria-label="Model">
          {models.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                role="option"
                aria-selected={m.id === model}
                onClick={() => { onModel(m.id); setOpen(false); }}
              >
                {m.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Spark() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
      <path fill="currentColor" d="M8 1.2 9.3 6.1 14.2 8 9.3 9.9 8 14.8 6.7 9.9 1.8 8 6.7 6.1z" />
    </svg>
  );
}

function ThreadMark() {
  return <span className="dh-thread-mark" aria-hidden="true" />;
}

function RailIcon({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
