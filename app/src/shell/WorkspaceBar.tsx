// The workspace menus. They sit above the breadcrumb and list every project, not the one
// that is open. Agents and Settings stay with the open project: a conversation is one
// transcript, and a project's repos and gates are its own.
import React, { useEffect, useMemo } from "react";
import { href, Route, useRoute } from "../nav";
import { useStore } from "../store";
import { projectName } from "../ui/ProjectLabel";
import { CountBadge } from "../ui";
import { OpenInEditor } from "./OpenInEditor";

const LAST = "deckhand.project";

type TabId = "agents" | "overview" | "work" | "issues" | "pulls" | "decisions" | "memory" | "library" | "metrics" | "settings";

function projectOf(route: Route, tasks: Record<string, { project_id: string }>): string | undefined {
  if (route.name === "project") return route.id;
  if (route.name === "task") return tasks[route.id]?.project_id;
  if ("project" in route && route.project) return route.project;
  return undefined;
}

function activeTab(route: Route): TabId {
  switch (route.name) {
    case "projects": case "new": case "import": case "overview": return "overview";
    case "board": case "work": return "work";
    case "allIssues": case "issues": return "issues";
    case "prs": case "pr": case "pulls": return "pulls";
    case "inbox": case "decisions": return "decisions";
    case "allMemory": case "memory": return "memory";
    case "libraries": case "library": return "library";
    case "allMetrics": case "metrics": return "metrics";
    case "settings": case "dispatch": case "automation": case "defaults": return "settings";
    default: return "agents";
  }
}

export function WorkspaceBar() {
  const route = useRoute();
  const projects = useStore((s) => s.projects);
  const tasks = useStore((s) => s.tasks);
  const decisions = useStore((s) => s.decisions);
  const proposals = useStore((s) => s.memoryProposals);
  const prs = useStore((s) => s.pullRequests);
  const fromRoute = projectOf(route, tasks);
  useEffect(() => { if (fromRoute) sessionStorage.setItem(LAST, fromRoute); }, [fromRoute]);
  const saved = typeof sessionStorage === "undefined" ? undefined : sessionStorage.getItem(LAST) ?? undefined;
  const pid = fromRoute ?? (saved && projects[saved] ? saved : undefined) ?? Object.values(projects)[0]?.id;
  const tab = activeTab(route);
  const openDecisions = useMemo(() => Object.values(decisions).filter((d) => d.state === "open").length, [decisions]);
  const toReview = useMemo(() => Object.values(proposals).filter((m) => m.state === "proposed").length, [proposals]);
  const openPrs = useMemo(() => Object.values(prs).filter((p) => p.state === "open" || p.state === "draft").length, [prs]);
  const crumb = fromRoute ? projectName(projects, fromRoute) : "Workspace";
  const project = fromRoute ? projects[fromRoute] : undefined;

  const tabs: { id: TabId; label: string; count?: number; testid: string; to: Route }[] = [
    { id: "agents", label: "Agents", testid: "nav-conversation", to: pid ? { name: "project", id: pid } : { name: "new" } },
    { id: "overview", label: "Overview", testid: "nav-overview", to: { name: "projects" } },
    { id: "work", label: "Work", testid: "nav-work", to: { name: "board" } },
    { id: "issues", label: "Issues", testid: "nav-issues", to: { name: "allIssues" } },
    { id: "pulls", label: "Pull requests", count: openPrs, testid: "nav-pulls", to: { name: "prs" } },
    { id: "decisions", label: "Decisions", count: openDecisions, testid: "nav-decisions", to: { name: "inbox" } },
    { id: "memory", label: "Memory", count: toReview, testid: "nav-memory", to: { name: "allMemory" } },
    { id: "library", label: "Library", testid: "nav-library", to: { name: "libraries" } },
    { id: "metrics", label: "Metrics", testid: "nav-metrics", to: { name: "allMetrics" } },
    { id: "settings", label: "Settings", testid: "nav-settings", to: pid ? { name: "settings", project: pid } : { name: "defaults" } },
  ];

  return (
    <header className="ws-bar" data-testid="project-header">
      <nav className="ws-tabs" aria-label="Workspace">
        {tabs.map((t) => (
          <a key={t.id} href={href(t.to)} className={"ws-tab" + (tab === t.id ? " on" : "")}
            aria-current={tab === t.id ? "page" : undefined} data-testid={t.testid}>
            {t.label}
            {t.count ? <CountBadge n={t.count} tone={t.id === "decisions" ? "needs-you" : "neutral"} label={`${t.count}`} /> : null}
          </a>
        ))}
      </nav>
      <div className="ws-crumb">
        <span className="dh-mark" aria-hidden="true">D</span>
        <span>Deckhand</span>
        <span className="ws-sep">/</span>
        <span className="ws-here">{crumb}</span>
        <span className="spacer" />
        {project && <OpenInEditor project={project} />}
      </div>
    </header>
  );
}
