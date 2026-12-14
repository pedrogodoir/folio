import { confirm as confirmDialog } from "@tauri-apps/plugin-dialog";
import { useState } from "react";
import type { PageNode } from "../types";
import { NameInput } from "./NameInput";
import { PageTree } from "./PageTree";

type SidebarProps = {
  workspaceName: string;
  workspacePath: string;
  pages: PageNode[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
  onOpenFolder: () => void;
  onCreate: (parent: string | null, name: string) => Promise<void>;
  onRename: (path: string, name: string) => Promise<void>;
  onDelete: (path: string) => Promise<void>;
};

export function Sidebar({
  workspaceName,
  workspacePath,
  pages,
  selectedPath,
  onSelect,
  onOpenFolder,
  onCreate,
  onRename,
  onDelete,
}: SidebarProps) {
  const [composerParent, setComposerParent] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);

  function startCreate(parent: string | null) {
    setRenamingPath(null);
    setComposerParent(parent);
    setComposing(true);
  }

  return (
    <aside className="sidebar">
      <header className="sidebar-header">
        <div className="workspace-name" title={workspacePath}>
          {workspaceName}
        </div>
        <button type="button" className="text-button" onClick={() => startCreate(null)}>
          New page
        </button>
      </header>
      <div className="sidebar-scroll">
        {composing && composerParent === null && (
          <NameInput
            label="New page name"
            onSubmit={(name) => {
              void onCreate(null, name).then(
                () => setComposing(false),
                () => undefined,
              );
            }}
            onCancel={() => setComposing(false)}
          />
        )}
        {pages.length === 0 && !composing && (
          <p className="sidebar-empty">No pages yet.</p>
        )}
        <PageTree
          nodes={pages}
          depth={0}
          selectedPath={selectedPath}
          composerParent={composing && composerParent !== null ? composerParent : null}
          renamingPath={renamingPath}
          onSelect={onSelect}
          onStartCreate={(parent) => startCreate(parent)}
          onStartRename={(path) => {
            setComposing(false);
            setRenamingPath(path);
          }}
          onCancelRename={() => setRenamingPath(null)}
          onSubmitRename={(path, name) => {
            void onRename(path, name).then(
              () => setRenamingPath(null),
              () => undefined,
            );
          }}
          onDelete={(path, title) => {
            void confirmDialog(
              `Delete "${title}" and its subpages? This cannot be undone.`,
              {
                title: "Delete page",
                kind: "warning",
                okLabel: "Delete",
                cancelLabel: "Cancel",
              },
            )
              .then((confirmed) => {
                if (!confirmed) return;
                return onDelete(path);
              })
              .catch(() => undefined);
          }}
          onSubmitCreate={(name) => {
            void onCreate(composerParent, name).then(
              () => setComposing(false),
              () => undefined,
            );
          }}
          onCancelCreate={() => setComposing(false)}
        />
      </div>
      <footer className="sidebar-footer">
        <button type="button" className="text-button" onClick={onOpenFolder}>
          Open folder…
        </button>
      </footer>
    </aside>
  );
}
