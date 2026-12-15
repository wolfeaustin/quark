import React, { useEffect, useRef, useState } from "react";
import { resumeWorkspace, useCapabilities, useStore } from "./store";
import { QuarkLoader, WAKING_LINES } from "./ui/QuarkLoader";
import { openRemotePanel } from "./shell/StatusBar";
import { DeckhandShell } from "./shell/DeckhandShell";
import "./shell/shell.css";
import { toggleShellDrawer } from "./shell/ShellDrawer";
import { goNextAttention, useAttention } from "./shell/NextAttention";
import { parseRoute, useRoute } from "./nav";
import { Palette } from "./Palette";
import { checkFirstRun } from "./firstRun";
import { api, connectionKind, remoteConnection } from "./api";
import { markInstallSeen, seenInstall, setUpdateStatus, updateBanner, useUpdateStatus } from "./appUpdate";
import { UpdateBannerView } from "./screens/Updates";
import { Button } from "./ui";


export function App() {
  const [palette, setPalette] = useState(false);
  const route = useRoute();
  const queue = useAttention();
  const health = useStore((s) => s.health);
  const caps = useCapabilities();
  useEffect(() => { if (health) void checkFirstRun(); }, [health]);
  const latest = useRef({ queue, shells: caps.shells !== false });
  latest.current = { queue, shells: caps.shells !== false };

  useEffect(() => {
    // Capture phase, so shortcuts work even when a terminal has focus.
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.shiftKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "`" || e.code === "Backquote") {
        // Ctrl+` only: Cmd+` is the Mac's own "next window".
        if (!latest.current.shells || !e.ctrlKey || e.metaKey) return;
        e.preventDefault(); e.stopPropagation();
        toggleShellDrawer();
      } else if (k === "p") { e.preventDefault(); e.stopPropagation(); setPalette((p) => !p); }
      else if (k === "k") {
        e.preventDefault(); e.stopPropagation(); setPalette(false);
        const box = document.querySelector<HTMLElement>('[data-testid="dock"], [data-testid="coordinator-chat"] textarea');
        box?.focus();
      } else if (k === "j") {
        e.preventDefault(); e.stopPropagation();
        // Read the route from the URL: a key pressed right after navigating can beat the re-render.
        goNextAttention(latest.current.queue, parseRoute(location.hash));
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div className="app dh">
      <DeckhandShell
        route={route}
        banners={(
          <>
            <AuthExpiredBar />
            <WorkspaceAsleepBar />
            {health && caps.updates && <UpdateBar />}
          </>
        )}
      />
      {palette && <Palette onClose={() => setPalette(false)} />}
    </div>
  );
}

function AuthExpiredBar() {
  const authExpired = useStore((s) => s.authExpired);
  if (!authExpired) return null;
  // A 401 is about this connection's credential: a Quark Cluster signs in again through
  // Quark Cloud (no reload, which would not sign in); a hosted page through its gateway,
  // whose sign-in runs on page load.
  const cloud = connectionKind() === "cloud";
  const name = remoteConnection()?.name ?? "this Quark Cluster";
  return (
    <div className="session-banner auth-expired" role="alert" data-testid="auth-expired-banner">
      <span>{cloud ? `Signed out of Quark Cloud. Sign in to reach ${name}.` : "You were signed out. Sign in again to reconnect."}</span>
      <span className="spacer" />
      <Button
        kind="primary"
        data-testid="sign-in-again"
        onClick={() => { if (cloud) openRemotePanel(); else location.reload(); }}
      >
        {cloud ? "Sign in to Quark Cloud" : "Sign in again"}
      </Button>
    </div>
  );
}

function WorkspaceAsleepBar() {
  const asleep = useStore((s) => s.asleep);
  const authExpired = useStore((s) => s.authExpired);
  const [waking, setWaking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!asleep || authExpired) return null;
  const resume = async () => {
    setWaking(true);
    setErr(null);
    try {
      await resumeWorkspace();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setWaking(false);
    }
  };
  return (
    <>
    {waking && <QuarkLoader overlay title="Waking Quark" lines={WAKING_LINES} note="Nothing is lost while Quark sleeps." />}
    <div className="session-banner workspace-asleep" role="status" data-testid="workspace-asleep-banner">
      <span>{waking ? "Waking Quark…" : "Quark is asleep"}</span>
      {err && <span className="bad ellipsis">{err}</span>}
      <span className="spacer" />
      <Button kind="primary" disabled={waking} onClick={() => void resume()} data-testid="resume-workspace">
        {waking ? "Resuming…" : "Resume"}
      </Button>
    </div>
    </>
  );
}

/** Quark updates, above every screen but Updates itself. */
function UpdateBar() {
  const route = useRoute();
  const status = useUpdateStatus();
  const [seen, setSeen] = useState(seenInstall());
  // Updates are this computer's (the app and QuarkBar), asked of its own daemon even while the app shows a cloud data plane.
  const banner = route.name === "updates" ? null : updateBanner(status, seen, !!remoteConnection());
  if (!banner) return null;
  const last = status?.last_install;
  const dismiss = banner.action === "open" && last ? () => { markInstallSeen(last.started_at); setSeen(last.started_at); } : undefined;
  return <UpdateBannerView banner={banner} onDismiss={dismiss}
    onInstall={() => { api.installUpdate().then(setUpdateStatus, () => { location.hash = "#/updates"; }); }} />;
}
