# Markdown Previewer

PureTools' Markdown Previewer is a local, browser-only tool at [`/markdown-preview`](../src/routes/markdown-preview/+page.svelte). The source stays in the current page's memory. The tool does not upload Markdown, call a remote Markdown/Mermaid service, read adjacent files, or save input to browser storage.

## Compatibility modes

| Mode | Parser features | Deliberately excluded |
| --- | --- | --- |
| Enhanced (default) | CommonMark, GFM, footnotes, `$...$` and `$$...$$` math, Mermaid fences, GitHub-style alerts, YAML frontmatter display, and the safe static HTML subset | MDX/JSX, executable expressions, arbitrary plugins, remote resources, and source-controlled Mermaid configuration |
| CommonMark | CommonMark parsing and the same safety/resource policy | GFM, math, Mermaid rendering, frontmatter handling, alerts, and other semantic extensions |

CommonMark mode leaves a `mermaid` fence as an ordinary code block. Both modes sanitize raw HTML and apply the same link, image, embedding, script, CSS, and resource restrictions. The preview is a compatibility aid; it does not promise byte-for-byte output from GitHub, CommonMark implementations, or any other Markdown platform.

Both modes add deterministic heading IDs for local navigation; this changes presentation attributes, not how Markdown syntax is parsed. Frontmatter disclosure shows the original metadata including its delimiters.

## Safety and resource policy

Unclosed inline dollar delimiters remain literal. Display-math fences follow remark-math's fence behavior: end of file can terminate a block without a closing fence. Currency-like numeric prose stays literal; numeric-only `$5$` is also treated as currency. Macros are fresh for each expression, so definitions do not persist into other expressions or documents.

The final preview is an iframe with a restrictive sandbox that allows `allow-same-origin` for the application's bundled KaTeX font URLs, but never allows scripts. It also permits only the narrowly required popup behavior. The application controls copy/download actions outside the iframe. The Mermaid generation frame is a separate `allow-scripts`-only iframe with no `allow-same-origin`, and a restrictive CSP; it has no network connections, forms, frames, objects, or external images. Production builds use a full self-contained IIFE worker asset produced by Vite with `inlineDynamicImports`; the generation CSP pins `script-src` to that exact asset. Development uses the ESM worker asset with the server CORS policy restricted to the sandbox's opaque `null` origin. Mermaid output is sanitized before it reaches the final iframe.

The preview policy has these boundaries:

- Raw HTML is limited to the sanitized static subset needed for documentation, such as `table`, `details`, `summary`, `sup`, `sub`, `kbd`, and `br`.
- `script`, event attributes, `iframe`, `object`, `embed`, forms, `meta` refresh, `base`, arbitrary style, and active SVG content are removed.
- Generated SVG styles may use internal fragment references such as `url(#marker)`, while external CSS URLs, imports, `data:`, `javascript:`, and similar resource escapes are rejected. Mermaid's default HTML labels remain off and `foreignObject` is removed.
- Markdown and raw HTML images become an unavailable-image placeholder. Remote, relative, `data:`, and local-file image sources are never fetched; the user is told that this preview has no adjacent-file or remote-image context.
- Hash anchors remain available only when their target exists in the current document. Absolute `http:`, `https:`, and `mailto:` links are allowed with `noopener noreferrer` and open only after user activation. Relative links, protocol-relative links, dangerous protocols, and obfuscated `javascript:` forms are disabled.
- Forbidden raw HTML such as `script`, `style`, event-bearing markup, and SVG is escaped back into readable source text at the Markdown AST boundary. The subsequent sanitizer is a second defense and removes any active elements that survive parsing.
- Frontmatter is display-only source text. It is not executed, injected into application configuration, or used to make a request. Mermaid configuration syntax is handled separately and cannot lower the renderer's security settings.
- MDX, JSX, Svelte/Vue components, JavaScript expressions, code cells, automatic webpage fetching, and file-system scanning are not executed or supported.

The current limits are explicit and errors preserve source instead of silently truncating it: the page and parser accept at most 512 KiB (524,288 UTF-8 bytes), automatically render while the document is at most 64 KiB (65,536 bytes), and switch larger documents to manual refresh. The reusable parser policy allows 20 Mermaid diagrams, 20,000 characters per diagram, 500 counted edges per diagram, 20,000 characters per math expression, and 256 KiB per code block. The isolated Mermaid engine applies the same 20,000-character and 500-edge ceilings. These limits can be tightened by the caller and should be treated as product policy rather than a promise that every browser can render the maximum size smoothly.

Input, timers, asynchronous rendering, Mermaid queues, caches, and object URLs are scoped to the page and invalidated when the page changes or is destroyed. There is no localStorage, sessionStorage, IndexedDB, URL, history, telemetry, or error-reporting copy of the Markdown source.

Mermaid runs in an isolated browser document, not a DOM-free Web Worker. Its 15-second watchdog can report delayed asynchronous work and retire that frame before another job, but cannot preempt synchronous computation on the browser thread. Large documents require manual refresh, and resource caps reduce the work admitted to each diagram.

Copy uses the browser Clipboard API. It requires the browser's secure-context/permission rules (normally HTTPS); when access is unavailable, the toolbar reports that Clipboard API access failed and instructs the user to select and copy the source manually.

## Deliberate non-goals

The first release does not provide multi-document workspaces, cloud saving, collaboration, rich-text editing, Markdown fetched from a URL, HTML/PDF/Word export, arbitrary HTML, remote images, a plugin marketplace, or a complete implementation of every platform-specific Markdown extension.

## SPEC — local input and reading view

This is a good fit for the existing browser tool. The Markdown parser, isolated Mermaid 12.1 renderer and final sanitized document are already present. Reuse all three. Add no dependencies, persistence, remote render services or background clipboard polling.

### Input contract

- **Open file** and a file pasted in the editor accept one local UTF-8 `.md`, `.markdown` or `.txt` file, case-insensitively. A file takes priority over any accompanying clipboard text. Reject multiple files, invalid extensions, binary NULs, invalid UTF-8 and oversized files before replacement. Never interpret a pasted path or URL as an instruction to fetch content.
- **Paste text** reads plain text only on explicit activation. Report empty, unsupported and denied reads with a keyboard paste alternative. Ordinary editor paste keeps native selection and undo behavior. Check the resulting UTF-8 size including the unselected text. Ignore HTML.
- Ask before replacing different, nonempty content with a whole document. Cancel, read failure, or validation failure preserves the source and any scheduled preview. Later input, composition, another import or teardown supersedes pending reads, including errors. A read must never cancel a valid in-flight render.
- Keep the 524,288-byte input ceiling, automatic rendering through 65,536 bytes, manual refresh above it and 300 ms typing debounce. Do not truncate user edits. Keep IME composition and stale-result protection.

### Diagrams and reading

- In Enhanced mode, put Mermaid syntax in a fenced `mermaid` block. Exercise `flowchart TD`, TB, BT, LR, RL and the `graph` alias with decisions, labelled branches, Chinese text, subgraphs and multiple blocks. Use the installed engine's grammar. Preserve source and isolate bad blocks. CommonMark shows code. Preserve the other supported families, all renderer limits, source guards, SVG filtering and both sandbox/CSP boundaries.
- Provide a separate modal reading popup with normal and wide layouts. Request browser fullscreen only from a user gesture. If unavailable or denied, keep a usable wide view with visible feedback. Support Close and Escape, keyboard focus inside the popup and return to the opener. Keep the editor, existing views, pending work and inline scroll position intact.
- The reader reuses the latest sanitized srcdoc. Mount its scriptless iframe only while open. No parsing, diagram generation or module loading for layout changes. Allow switching between natural size with local scrolling and fit-to-width without changing diagram aspect ratio. Retain readable natural size inline.
- Use the same loading, error and manual-refresh states in the reader. A stale or oversized document must never be presented as current. No Markdown in request data, storage, navigation, logs or analytics.

### Acceptance and performance

Run Bun unit tests, browser-boundary and Svelte checks, production build and the existing Playwright suite. Add browser cases for the inputs, concurrency, strict rendering, layout, accessibility and network boundaries above. Measure synthetic production cold route to first preview, first diagram, warm edits, multiple diagrams, popup open and large manual refresh. Include the debounce in edit times. Check that plain Markdown fetches no optional math or diagram engines, large edits trigger no parse until refresh, and reader controls cause zero additional parser calls. Report the browser, fixture sizes and observations. Timing is diagnostic, not a CI threshold or a guarantee for pathological inputs.

### Synthetic performance check

Measured the production build on loopback with headless Chromium 149.0.7827.0, a 1366 × 800 viewport and three fresh browser contexts on one Linux runner. Each context started at the tool route. The endpoint was the preview iframe load with the expected heading and SVG count. Input timings include the 300 ms debounce. Manual timings start at the refresh click after a 500 ms idle check. Times are in milliseconds.

| Interaction | Median | Range |
| --- | ---: | ---: |
| Navigation to default preview | 168 | 153–356 |
| First four-node TD diagram | 793 | 782–974 |
| Edit to five nodes, engine warm | 361 | 358–363 |
| Five 12-node diagrams alternating LR and TD | 617 | 593–627 |
| Open the reader on those five diagrams | 27 | 22–36 |
| Automatic preview at 65,536 bytes | 344 | 339–359 |
| Manual refresh at 65,537 bytes | 35 | 32–39 |
| Manual refresh at 524,288 bytes | 197 | 196–212 |

The size fixtures repeated short ASCII prose in paragraphs. Instrumenting the host's DOMParser showed no extra preview parse on reader open and none during the idle interval above 64 KiB. Each text refresh produced one parse. The default document requested no Mermaid frame. The first diagram loaded a roughly 5.19 MB uncompressed frame asset. Keep the lazy import, debounce and manual threshold. This run excludes public network latency, low-end mobile hardware and worst-case syntax. The site shell's existing Google Fonts stylesheet was unavailable on the runner, so fallback fonts were used.
