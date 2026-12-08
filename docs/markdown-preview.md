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
