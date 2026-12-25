import { LIMITS } from "./types";

export type InputResult = { text: string } | { error: string };
export const PASTE_HINT =
  "Clipboard unavailable. Paste text or one file in the editor with Ctrl+V or ⌘V.";

const sizeError = "This input is larger than the 512 KB limit (524,288 UTF-8 bytes).";
const encoder = new TextEncoder();

export function byteLength(value: string): number {
  return encoder.encode(value).byteLength;
}

export function validateText(text: string): InputResult {
  if (text.length > LIMITS.maxInputBytes || byteLength(text) > LIMITS.maxInputBytes) {
    return { error: sizeError };
  }
  if (text.includes("\0")) {
    return { error: "Binary data is not supported. Choose UTF-8 Markdown text." };
  }
  return { text };
}

export async function readLocalFile(files: FileList): Promise<InputResult> {
  if (files.length !== 1) {
    return { error: "Open or paste one Markdown file at a time." };
  }
  const file = files[0];
  if (!/\.(?:md|markdown|txt)$/iu.test(file.name)) {
    return { error: "Choose a .md, .markdown, or .txt file." };
  }
  if (file.size > LIMITS.maxInputBytes) {
    return { error: sizeError };
  }
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    return { error: "Could not read this file. Try opening it again." };
  }
  try {
    return validateText(new TextDecoder("utf-8", { fatal: true }).decode(buffer));
  } catch {
    return { error: "The file is not valid UTF-8 Markdown text." };
  }
}

export async function readClipboardText(): Promise<InputResult> {
  try {
    const text = await navigator.clipboard.readText();
    return text
      ? validateText(text)
      : { error: "No clipboard text. Paste a copied file directly in the editor." };
  } catch {
    return { error: PASTE_HINT };
  }
}
