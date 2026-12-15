// Workspace-wide issue, memory and metrics lists. Each row names its project and opens
// that project's own page, where the record itself lives.
import React, { useMemo } from "react";
import { href } from "../nav";
import { useStore } from "../store";
import { ProjectLabel } from "../ui";

export function WorkspaceIssues() {
  const projects = useStore((s) => s.projects);
  const rows = useMemo(() => Object.values(projects).filter((p) => !p.archived_at).sort((a, b) => a.name.localeCompare(b.name)), [projects]);
  return (
    <div className="screen scroll">
      <div className="header"><h1>Issues</h1></div>
      <div className="home-list" style={{ margin: 16 }}>
        {rows.map((p) => (
          <a key={p.id} className="home-row" href={href({ name: "issues", project: p.id })}>
            <ProjectLabel project={p.id} size="sm" />
            <span className="home-title">Unstarted work in this project</span>
          </a>
        ))}
        {rows.length === 0 && <p className="faint">No projects yet.</p>}
      </div>
    </div>
  );
}

export function WorkspaceMemory() {
  const proposals = useStore((s) => s.memoryProposals);
  const rows = useMemo(() => Object.values(proposals).filter((m) => m.state === "proposed").sort((a, b) => b.proposed_at.localeCompare(a.proposed_at)), [proposals]);
  return (
    <div className="screen scroll">
      <div className="header"><h1>Memory</h1></div>
      <div className="home-list" style={{ margin: 16 }}>
        {rows.map((m) => (
          <a key={m.id} className="home-row" href={href({ name: "memory", project: m.project_id, id: m.id })}>
            <ProjectLabel project={m.project_id} size="sm" />
            <span className="home-title">{m.text}</span>
          </a>
        ))}
        {rows.length === 0 && <p className="faint">Nothing to review.</p>}
      </div>
    </div>
  );
}

export function WorkspaceMetrics() {
  const projects = useStore((s) => s.projects);
  const tasks = useStore((s) => s.tasks);
  const rows = useMemo(() => Object.values(projects).filter((p) => !p.archived_at).map((p) => ({
    p, n: Object.values(tasks).filter((t) => t.project_id === p.id).length,
  })).sort((a, b) => a.p.name.localeCompare(b.p.name)), [projects, tasks]);
  return (
    <div className="screen scroll">
      <div className="header"><h1>Metrics</h1></div>
      <div className="home-list" style={{ margin: 16 }}>
        {rows.map(({ p, n }) => (
          <a key={p.id} className="home-row" href={href({ name: "metrics", project: p.id })}>
            <ProjectLabel project={p.id} size="sm" />
            <span className="home-title">{n} {n === 1 ? "worker" : "workers"}</span>
          </a>
        ))}
        {rows.length === 0 && <p className="faint">No projects yet.</p>}
      </div>
    </div>
  );
}
