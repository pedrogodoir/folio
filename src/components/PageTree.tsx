import type { PageNode } from "../types";
import { NameInput } from "./NameInput";

type PageTreeProps = {
  nodes: PageNode[];
  depth: number;
  selectedPath: string | null;
  composerParent: string | null;
  renamingPath: string | null;
  onSelect: (path: string) => void;
  onStartCreate: (parent: string) => void;
  onStartRename: (path: string) => void;
  onCancelRename: () => void;
  onSubmitRename: (path: string, name: string) => void;
  onDelete: (path: string, title: string) => void;
  onSubmitCreate: (name: string) => void;
  onCancelCreate: () => void;
};

export function PageTree(props: PageTreeProps) {
  return (
    <div className="page-tree" role={props.depth === 0 ? "tree" : "group"}>
      {props.nodes.map((node) => (
        <PageTreeNode key={node.path} node={node} {...props} />
      ))}
    </div>
  );
}

function PageTreeNode({
  node,
  depth,
  selectedPath,
  composerParent,
  renamingPath,
  onSelect,
  onStartCreate,
  onStartRename,
  onCancelRename,
  onSubmitRename,
  onDelete,
  onSubmitCreate,
  onCancelCreate,
  ...rest
}: PageTreeProps & { node: PageNode }) {
  const selected = node.path === selectedPath;
  const renaming = node.path === renamingPath;

  return (
    <div className="page-branch" role="treeitem" aria-selected={selected}>
      <div
        className={selected ? "page-row selected" : "page-row"}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {renaming ? (
          <NameInput
            label={`New name for ${node.title}`}
            submitLabel="Ok"
            initial={node.title}
            onSubmit={(name) => onSubmitRename(node.path, name)}
            onCancel={onCancelRename}
          />
        ) : (
          <button
            type="button"
            className="page-name"
            onClick={() => onSelect(node.path)}
          >
            {node.title}
          </button>
        )}
        <div className="page-actions">
          <button
            type="button"
            className="icon-button"
            aria-label={`New subpage in ${node.title}`}
            title="New subpage"
            onClick={() => onStartCreate(node.path)}
          >
            <IconPlus />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={`Rename ${node.title}`}
            title="Rename"
            onClick={() => onStartRename(node.path)}
          >
            <IconPencil />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={`Delete ${node.title}`}
            title="Delete"
            onClick={() => onDelete(node.path, node.title)}
          >
            <IconTrash />
          </button>
        </div>
      </div>
      {(node.children.length > 0 || composerParent === node.path) && (
        <div className="page-children">
          {composerParent === node.path && (
            <div style={{ paddingLeft: 8 + (depth + 1) * 14 }}>
              <NameInput
                label={`New page in ${node.title}`}
                onSubmit={onSubmitCreate}
                onCancel={onCancelCreate}
              />
            </div>
          )}
          <PageTree
            {...rest}
            nodes={node.children}
            depth={depth + 1}
            selectedPath={selectedPath}
            composerParent={composerParent}
            renamingPath={renamingPath}
            onSelect={onSelect}
            onStartCreate={onStartCreate}
            onStartRename={onStartRename}
            onCancelRename={onCancelRename}
            onSubmitRename={onSubmitRename}
            onDelete={onDelete}
            onSubmitCreate={onSubmitCreate}
            onCancelCreate={onCancelCreate}
          />
        </div>
      )}
    </div>
  );
}

function IconPlus() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M8 3v10M3 8h10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconPencil() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M9.5 3.5l3 3L6 13H3v-3l6.5-6.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M3.5 4.5h9M6 4.5V3.5h4v1M5 4.5l.5 8h5l.5-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
