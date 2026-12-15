// Every project's workers, in one board. A card names its project. The columns are the
// same states as a single project's Work tab.
import React, { useEffect, useMemo, useRef } from "react";
import { useStore } from "../store";
import { STATES } from "../util";
import { WorkerCard } from "../components/WorkerCard";
import { ProjectLabel } from "../ui";

const ALWAYS_SHOWN = new Set(["queued", "running", "needs_decision", "in_review", "done"]);

export function WorkspaceBoard() {
  const tasks = useStore((s) => s.tasks);
  const mine = useMemo(() => Object.values(tasks), [tasks]);
  const columns = useMemo(() => {
    const by: Record<string, typeof mine> = {};
    for (const t of mine) (by[t.state] ??= []).push(t);
    for (const k in by) by[k].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return STATES.filter((c) => ALWAYS_SHOWN.has(c.id) || by[c.id]?.length).map((c) => ({ ...c, tasks: by[c.id] ?? [] }));
  }, [mine]);
  const prev = useRef<Record<string, string>>({});
  const changed = new Set<string>();
  for (const t of mine) if (prev.current[t.id] !== undefined && prev.current[t.id] !== t.state) changed.add(t.id);
  useEffect(() => { prev.current = Object.fromEntries(mine.map((t) => [t.id, t.state])); });

  return (
    <div className="screen board-layout">
      <div className="board" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(180px, 1fr))` }}>
        {columns.map((c) => (
          <div className="col" key={c.id} data-testid={`col-${c.id}`}>
            <div className="col-head"><span className="swatch" style={{ background: c.color }} />{c.label}<span className="n">{c.tasks.length}</span></div>
            <div className="col-body">
              {c.tasks.map((t) => (
                <div key={t.id + (changed.has(t.id) ? ":" + t.state : "")} className="ws-card">
                  <ProjectLabel project={t.project_id} size="sm" link />
                  <WorkerCard task={t} flash={changed.has(t.id)} />
                </div>
              ))}
              {c.tasks.length === 0 && <div className="faint col-empty">—</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
