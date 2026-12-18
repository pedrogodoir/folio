import { en } from "@blocknote/core/locales";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import { useCreateBlockNote, useEditorChange, usePrefersColorScheme } from "@blocknote/react";
import { useCallback, useEffect, useRef } from "react";
import { messageOf } from "../api";
import type { SaveState } from "../types";

const SAVE_DELAY_MS = 500;

type EditorProps = {
  markdown: string;
  onWrite: (markdown: string) => Promise<void>;
  onSaveState: (state: SaveState) => void;
  onFlushReady: (flush: () => Promise<void>) => void;
};

export function Editor({
  markdown,
  onWrite,
  onSaveState,
  onFlushReady,
}: EditorProps) {
  const colorScheme = usePrefersColorScheme();
  const editor = useCreateBlockNote({ dictionary: en });
  const hydrating = useRef(true);
  const savedMarkdown = useRef(markdown);
  const timer = useRef<number | null>(null);
  const onSaveStateRef = useRef(onSaveState);
  const onWriteRef = useRef(onWrite);
  onSaveStateRef.current = onSaveState;
  onWriteRef.current = onWrite;

  const persist = useCallback(async () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const next = editor.blocksToMarkdownLossy();
    if (next === savedMarkdown.current) {
      onSaveStateRef.current({ kind: "saved" });
      return;
    }
    onSaveStateRef.current({ kind: "saving" });
    try {
      await onWriteRef.current(next);
      savedMarkdown.current = next;
      onSaveStateRef.current({ kind: "saved" });
    } catch (error) {
      onSaveStateRef.current({ kind: "error", message: messageOf(error) });
      throw error;
    }
  }, [editor]);

  useEffect(() => {
    hydrating.current = true;
    try {
      if (markdown.trim()) {
        const blocks = editor.tryParseMarkdownToBlocks(markdown);
        if (blocks.length > 0) {
          editor.replaceBlocks(editor.document, blocks);
        }
      }
      savedMarkdown.current = editor.blocksToMarkdownLossy();
    } catch (error) {
      onSaveStateRef.current({ kind: "error", message: messageOf(error) });
    }
    const id = window.setTimeout(() => {
      hydrating.current = false;
    }, 0);
    return () => window.clearTimeout(id);
  }, [editor, markdown]);

  useEditorChange(() => {
    if (hydrating.current) return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void persist().catch(() => undefined);
    }, SAVE_DELAY_MS);
  }, editor);

  useEffect(() => {
    onFlushReady(() => persist());
    return () => onFlushReady(async () => undefined);
  }, [onFlushReady, persist]);

  return (
    <div className="editor">
      <BlockNoteView editor={editor} theme={colorScheme === "dark" ? "dark" : "light"} />
    </div>
  );
}
