export type PageNode = {
  path: string;
  title: string;
  children: PageNode[];
};

export type PageContent = {
  path: string;
  title: string;
  markdown: string;
};

export type SaveState =
  | { kind: "saved" }
  | { kind: "saving" }
  | { kind: "error"; message: string };
