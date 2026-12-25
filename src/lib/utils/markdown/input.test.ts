import { expect, test } from "bun:test";
import { readLocalFile, validateText } from "./input";
import { LIMITS } from "./types";

function files(...names: string[]): FileList {
  return names.map((name) => new File(["\uFEFF# 测试"], name)) as unknown as FileList;
}

test("reads one UTF-8 Markdown or text file and strips the BOM", async () => {
  for (const name of ["notes.MD", "a.Markdown", "noTEs.txt"]) {
    expect(await readLocalFile(files(name))).toEqual({ text: "# 测试" });
  }
  for (const selection of [files(), files("one.md", "two.md"), files("doc.md.exe")]) {
    expect("error" in (await readLocalFile(selection))).toBe(true);
  }
});

test("counts UTF-8 bytes including multi-byte characters and rejects binary data", () => {
  const full = "🙂".repeat(LIMITS.maxInputBytes / 4);
  expect(validateText(full)).toEqual({ text: full });
  expect("error" in validateText(`${full}a`)).toBe(true);
  expect("error" in validateText("abc\0def")).toBe(true);
});
