import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { PageContent, PageNode } from "./types";

export function messageOf(error: unknown): string {
  if (typeof error === "string" && error.trim()) return error;
  if (error instanceof Error && error.message.trim()) return error.message;
  return "Something went wrong.";
}

export function getWorkspace(): Promise<string | null> {
  return invoke<string | null>("get_workspace");
}

export function setWorkspace(path: string): Promise<string> {
  return invoke<string>("set_workspace", { path });
}

export function listPages(workspace: string): Promise<PageNode[]> {
  return invoke<PageNode[]>("list_pages", { workspace });
}

export function readPage(workspace: string, path: string): Promise<PageContent> {
  return invoke<PageContent>("read_page", { workspace, path });
}

export function writePage(
  workspace: string,
  path: string,
  markdown: string,
): Promise<void> {
  return invoke("write_page", { workspace, path, markdown });
}

export function createPage(
  workspace: string,
  parent: string | null,
  name: string,
): Promise<PageNode> {
  return invoke<PageNode>("create_page", { workspace, parent, name });
}

export function renamePage(
  workspace: string,
  path: string,
  name: string,
): Promise<string> {
  return invoke<string>("rename_page", { workspace, path, name });
}

export function deletePage(workspace: string, path: string): Promise<void> {
  return invoke("delete_page", { workspace, path });
}

export async function chooseWorkspaceDirectory(): Promise<string | null> {
  const selected = await open({
    directory: true,
    multiple: false,
    title: "Choose a folio folder",
  });
  return typeof selected === "string" ? selected : null;
}
