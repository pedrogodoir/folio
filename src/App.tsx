import { useCallback, useEffect, useRef, useState } from "react";
import {
  chooseWorkspaceDirectory,
  createPage,
  deletePage,
  getWorkspace,
  listPages,
  messageOf,
  renamePage,
  setWorkspace,
} from "./api";
import { NameInput } from "./components/NameInput";
import { PageView } from "./components/PageView";
import { Sidebar } from "./components/Sidebar";
import { TitleBar } from "./components/TitleBar";
import { Welcome } from "./components/Welcome";
import { choosePage, containsPage, parentPath, workspaceName } from "./tree";
import type { PageNode } from "./types";

export default function App() {
  const [ready, setReady] = useState(false);
  const [workspace, setWorkspacePath] = useState<string | null>(null);
  const [pages, setPages] = useState<PageNode[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => undefined);
  const queue = useRef(Promise.resolve());
  const workspaceRef = useRef<string | null>(null);
  const pagesRef = useRef<PageNode[]>([]);
  const selectedRef = useRef<string | null>(null);

  workspaceRef.current = workspace;
  pagesRef.current = pages;
  selectedRef.current = selectedPath;

  const registerFlush = useCallback((flush: () => Promise<void>) => {
    flushRef.current = flush;
  }, []);

  const reload = useCallback(async (root: string, preferred: string | null) => {
    const tree = await listPages(root);
    pagesRef.current = tree;
    setPages(tree);
    const chosen = choosePage(tree, preferred);
    selectedRef.current = chosen;
    setSelectedPath(chosen);
  }, []);

  const run = useCallback((task: () => Promise<void>) => {
    const result = queue.current.then(
      async () => {
        setError(null);
        await task();
      },
      async () => {
        setError(null);
        await task();
      },
    );
    queue.current = result.then(
      () => undefined,
      () => undefined,
    );
    return result.catch((caught: unknown) => {
      setError(messageOf(caught));
      throw caught;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    getWorkspace()
      .then(async (saved) => {
        if (cancelled || !saved) return;
        workspaceRef.current = saved;
        setWorkspacePath(saved);
        await reload(saved, null);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(messageOf(caught));
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  function chooseFolder() {
    return run(async () => {
      const picked = await chooseWorkspaceDirectory();
      if (!picked) return;
      await flushRef.current();
      const canonical = await setWorkspace(picked);
      workspaceRef.current = canonical;
      setWorkspacePath(canonical);
      await reload(canonical, null);
    });
  }

  function selectPage(path: string) {
    return run(async () => {
      const root = workspaceRef.current;
      if (!root || path === selectedRef.current) return;
      try {
        await flushRef.current();
      } catch {
        return;
      }
      if (!containsPage(pagesRef.current, path)) return;
      selectedRef.current = path;
      setSelectedPath(path);
    });
  }

  function create(parent: string | null, name: string) {
    return run(async () => {
      const root = workspaceRef.current;
      if (!root) return;
      await flushRef.current();
      const created = await createPage(root, parent, name);
      await reload(root, created.path);
    });
  }

  function rename(path: string, name: string) {
    return run(async () => {
      const root = workspaceRef.current;
      if (!root) return;
      await flushRef.current();
      const newPath = await renamePage(root, path, name);
      const current = selectedRef.current;
      const preferred =
        current && (current === path || current.startsWith(`${path}/`))
          ? newPath + current.slice(path.length)
          : current;
      await reload(root, preferred);
    });
  }

  function remove(path: string) {
    return run(async () => {
      const root = workspaceRef.current;
      if (!root) return;
      await flushRef.current();
      await deletePage(root, path);
      const current = selectedRef.current;
      const preferred =
        current && (current === path || current.startsWith(`${path}/`))
          ? parentPath(path)
          : current;
      await reload(root, preferred);
    });
  }

  let body;
  if (!ready) {
    body = (
      <div className="welcome">
        <p className="muted">Opening…</p>
      </div>
    );
  } else if (!workspace) {
    body = (
      <Welcome
        error={error}
        onChoose={() => {
          void chooseFolder().catch(() => undefined);
        }}
      />
    );
  } else {
    body = (
    <div className="app">
      <Sidebar
        workspaceName={workspaceName(workspace)}
        workspacePath={workspace}
        pages={pages}
        selectedPath={selectedPath}
        onSelect={(path) => {
          void selectPage(path).catch(() => undefined);
        }}
        onOpenFolder={() => {
          void chooseFolder().catch(() => undefined);
        }}
        onCreate={create}
        onRename={rename}
        onDelete={remove}
      />
      <main className="page">
        {error && (
          <p className="banner" role="alert">
            {error}
          </p>
        )}
        {selectedPath ? (
          <PageView
            key={selectedPath}
            workspace={workspace}
            pagePath={selectedPath}
            onRename={rename}
            onFlushReady={registerFlush}
          />
        ) : (
          <div className="empty-page">
            <p>No pages yet.</p>
            <NameInput
              label="Name of the first page"
              onSubmit={(name) => {
                void create(null, name).catch(() => undefined);
              }}
            />
          </div>
        )}
      </main>
    </div>
    );
  }

  return (
    <div className="shell">
      <TitleBar split={Boolean(workspace)} />
      <div className="shell-body">{body}</div>
    </div>
  );
}
