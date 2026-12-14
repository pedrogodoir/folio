import { useEffect, useRef, useState } from "react";
import { messageOf, readPage, writePage } from "../api";
import type { PageContent, SaveState } from "../types";
import { Editor } from "./Editor";

type PageViewProps = {
  workspace: string;
  pagePath: string;
  onRename: (path: string, name: string) => Promise<void>;
  onFlushReady: (flush: () => Promise<void>) => void;
};

export function PageView({
  workspace,
  pagePath,
  onRename,
  onFlushReady,
}: PageViewProps) {
  const [page, setPage] = useState<PageContent | null>(null);
  const [title, setTitle] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>({ kind: "saved" });
  const skipCommit = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setPage(null);
    setLoadError(null);
    setSaveState({ kind: "saved" });
    readPage(workspace, pagePath)
      .then((content) => {
        if (cancelled) return;
        setPage(content);
        setTitle(content.title);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(messageOf(error));
      });
    return () => {
      cancelled = true;
    };
  }, [workspace, pagePath]);

  async function commitTitle() {
    if (!page || skipCommit.current) {
      skipCommit.current = false;
      return;
    }
    const next = title.trim();
    if (!next || next === page.title) {
      setTitle(page.title);
      return;
    }
    try {
      await onRename(page.path, next);
    } catch {
      setTitle(page.title);
    }
  }

  if (loadError) {
    return <p className="banner">{loadError}</p>;
  }
  if (!page) {
    return <p className="muted page-loading">Opening…</p>;
  }

  return (
    <article className="page-inner">
      <input
        className="page-title"
        aria-label="Page title"
        value={title}
        onChange={(event) => setTitle(event.currentTarget.value)}
        onBlur={() => {
          void commitTitle();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
          if (event.key === "Escape") {
            skipCommit.current = true;
            setTitle(page.title);
            event.currentTarget.blur();
          }
        }}
      />
      <p className={saveState.kind === "error" ? "save-state error" : "save-state"}>
        {saveState.kind === "saving"
          ? "Saving…"
          : saveState.kind === "error"
            ? saveState.message
            : "Saved"}
      </p>
      <Editor
        markdown={page.markdown}
        onWrite={(markdown) => writePage(workspace, page.path, markdown)}
        onSaveState={setSaveState}
        onFlushReady={onFlushReady}
      />
    </article>
  );
}
