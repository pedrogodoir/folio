import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "./Logo";

type TitleBarProps = {
  split: boolean;
};

function runningInTauri() {
  const internals = (
    window as Window & {
      __TAURI_INTERNALS__?: { metadata?: { currentWindow?: { label?: string } } };
    }
  ).__TAURI_INTERNALS__;
  return Boolean(internals?.metadata?.currentWindow);
}

export function TitleBar({ split }: TitleBarProps) {
  const [maximized, setMaximized] = useState(false);
  const desktop = runningInTauri();

  useEffect(() => {
    if (!desktop) return;
    let unlisten: (() => void) | undefined;
    try {
      const appWindow = getCurrentWindow();
      void appWindow.isMaximized().then(setMaximized).catch(() => undefined);
      void appWindow
        .onResized(() => {
          void appWindow.isMaximized().then(setMaximized).catch(() => undefined);
        })
        .then((stop) => {
          unlisten = stop;
        })
        .catch(() => undefined);
    } catch {
      return;
    }
    return () => unlisten?.();
  }, [desktop]);

  async function run(action: "minimize" | "toggleMaximize" | "close") {
    if (!desktop) return;
    const appWindow = getCurrentWindow();
    if (action === "minimize") await appWindow.minimize();
    if (action === "toggleMaximize") await appWindow.toggleMaximize();
    if (action === "close") await appWindow.close();
  }

  return (
    <header className={split ? "titlebar titlebar-split" : "titlebar"}>
      <div className="titlebar-brand" data-tauri-drag-region>
        <Logo size={20} />
      </div>
      <div className="titlebar-drag" data-tauri-drag-region />
      {desktop && (
        <div className="titlebar-controls">
          <button type="button" aria-label="Minimize" onClick={() => void run("minimize")}>
            <WindowIcon>
              <path d="M4 8h8" />
            </WindowIcon>
          </button>
          <button
            type="button"
            aria-label={maximized ? "Restore" : "Maximize"}
            onClick={() => void run("toggleMaximize")}
          >
            <WindowIcon>
              {maximized ? (
                <path d="M5 4.5h5.5V10H5zM6.5 6H11v4.5" />
              ) : (
                <rect x="3.5" y="3.5" width="9" height="9" rx="1" />
              )}
            </WindowIcon>
          </button>
          <button
            type="button"
            className="close"
            aria-label="Close"
            onClick={() => void run("close")}
          >
            <WindowIcon>
              <path d="M4 4l8 8M12 4L4 12" />
            </WindowIcon>
          </button>
        </div>
      )}
    </header>
  );
}

function WindowIcon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </g>
    </svg>
  );
}
