<script lang="ts">
import { Expand, Maximize, Minimize, X } from "lucide-svelte";
import { onMount } from "svelte";

let {
  previewDocument,
  status,
  error,
  manual,
  refresh,
  close,
}: {
  previewDocument: string;
  status: string;
  error: string;
  manual: boolean;
  refresh: () => void;
  close: () => void;
} = $props();

let dialog: HTMLDialogElement;
let panel: HTMLDivElement;
let closeButton: HTMLButtonElement;
let frame = $state<HTMLIFrameElement>();
let wide = $state(false);
let fit = $state(true);
let fullscreen = $state(false);
let notice = $state("");

onMount(() => {
  dialog.showModal();
  closeButton.focus();

  function syncFullscreen(): void {
    fullscreen = document.fullscreenElement === panel;
  }
  document.addEventListener("fullscreenchange", syncFullscreen);
  return () => document.removeEventListener("fullscreenchange", syncFullscreen);
});

function applyFit(): void {
  frame?.contentDocument?.documentElement.classList.toggle("fit-diagrams", fit);
}

$effect(applyFit);

function onFrameLoad(): void {
  applyFit();
  // The scriptless iframe has its own keyboard event target.
  frame?.contentDocument?.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      dismiss();
    }
  });
}

function dismiss(): void {
  if (document.fullscreenElement === panel) {
    void toggleFullscreen();
    return;
  }
  dialog.close();
}

async function toggleFullscreen(): Promise<void> {
  notice = "";
  try {
    if (document.fullscreenElement === panel) {
      await document.exitFullscreen();
    } else {
      // The Fullscreen API excludes dialog elements. Use the inner panel.
      await panel.requestFullscreen();
    }
  } catch {
    wide = true;
    notice = "Fullscreen unavailable. Using wide view.";
  }
}
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="reader-heading"
  class="m-auto h-[92dvh] max-h-none w-[96vw] rounded-2xl bg-white text-neutral-900 shadow-xl backdrop:bg-black/50 dark:bg-neutral-900 dark:text-neutral-100"
  class:wide
  oncancel={(event) => { event.preventDefault(); dismiss(); }}
  onclose={close}
>
  <div bind:this={panel} class="flex h-full flex-col gap-3 bg-white p-3 sm:p-4 dark:bg-neutral-900">
    <div class="flex flex-wrap items-center gap-2">
      <h2 id="reader-heading" class="mr-auto text-sm font-semibold">Markdown reader</h2>
      <button type="button" aria-pressed={fit} onclick={() => (fit = !fit)}>Fit diagrams</button>
      <button type="button" aria-pressed={wide} disabled={fullscreen} onclick={() => (wide = !wide)}>
        <Expand size={14} /> Wide
      </button>
      <button type="button" onclick={toggleFullscreen}>
        {#if fullscreen}<Minimize size={14} /> Exit fullscreen{:else}<Maximize size={14} /> Fullscreen{/if}
      </button>
      <button type="button" bind:this={closeButton} onclick={() => dialog.close()}>
        <X size={14} /> Close
      </button>
    </div>
    <div class="text-xs text-neutral-600 dark:text-neutral-300" role="status">{status} {notice}</div>
    {#if error || manual}
      <div class="m-auto flex flex-col items-center gap-3 text-sm">
        <p>{error || "Refresh to render this large document locally."}</p>
        <button type="button" onclick={refresh}>Refresh preview</button>
      </div>
    {:else}
      <iframe
        bind:this={frame}
        title="Reading preview"
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        srcdoc={previewDocument}
        onload={onFrameLoad}
        class="min-h-0 w-full flex-1 rounded-xl border border-neutral-200 dark:border-neutral-700"
      ></iframe>
    {/if}
  </div>
</dialog>

<style>
  dialog { max-width: 58rem; }
  dialog.wide { max-width: none; height: 96dvh; }
  button {
    display: inline-flex;
    align-items: center;
    gap: .375rem;
    padding: .45rem .625rem;
    font-size: .75rem;
    font-weight: 600;
    border-radius: .5rem;
    border: 1px solid var(--color-neutral-300);
  }
  button:hover, button[aria-pressed="true"] {
    color: var(--color-indigo-700);
    background: var(--color-indigo-50);
    border-color: var(--color-indigo-300);
  }
  button:focus-visible { outline: 2px solid var(--color-indigo-500); outline-offset: 2px; }
  button:disabled { opacity: .5; }
</style>
