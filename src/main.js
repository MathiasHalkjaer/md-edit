import { Crepe } from '@milkdown/crepe';
import { remarkStringifyOptionsCtx } from '@milkdown/kit/core';
import { htmlSchema } from '@milkdown/kit/preset/commonmark';
import { $view } from '@milkdown/kit/utils';
import DOMPurify from 'dompurify';
import '@milkdown/crepe/theme/common/style.css';
import '@milkdown/crepe/theme/frame.css';
import frameDark from '@milkdown/crepe/theme/frame-dark.css?inline';
import './app.css';

// Dark theme follows Windows' setting.
const dark = document.createElement('style');
dark.media = '(prefers-color-scheme: dark)';
dark.textContent = frameDark;
document.head.append(dark);

const $ = (id) => document.getElementById(id);
const types = [{ description: 'Markdown', accept: { 'text/markdown': ['.md', '.markdown', '.mdx', '.txt'] } }];

let crepe = null;
let handle = null; // FileSystemFileHandle of the open file, null for a new one
let original = ''; // the text as opened or last saved
let dirty = false;
let source = false; // showing the raw Markdown instead of the formatted view
// The text the editor was built from, and how the editor writes it out. The editor rewrites Markdown in
// its own style, so "unchanged" means the editor's output still equals what it gave right after loading.
let base = { text: '', md: '' };

// HTML in the Markdown is shown formatted (sanitized: no scripts, no event handlers) and kept unchanged
// on save. Edit it in Source view.
const htmlView = $view(htmlSchema.node, () => (node) => {
  const dom = document.createElement('span');
  dom.className = 'md-html';
  dom.title = 'HTML: edit it in Source view';
  dom.innerHTML = DOMPurify.sanitize(node.attrs.value);
  return { dom, ignoreMutation: () => true, stopEvent: () => false };
});

function setDirty(value) {
  dirty = value;
  $('dirty').hidden = !value;
  document.title = `${value ? '● ' : ''}${$('name').textContent} — md-edit`;
}

function say(text) {
  $('msg').textContent = text;
  clearTimeout(say.t);
  say.t = setTimeout(() => ($('msg').textContent = ''), 2500);
}

const changed = (md) => md !== base.md || base.text !== original;

async function build(text) {
  crepe?.destroy();
  $('editor').replaceChildren();
  crepe = new Crepe({
    root: $('editor'),
    defaultValue: text,
    featureConfigs: { [Crepe.Feature.Placeholder]: { text: 'Start writing, or open a file (Ctrl+O). Type / for headings, lists, tables…' } },
  });
  // Write Markdown the common way, so saving changes as little as possible.
  crepe.editor.config((ctx) => {
    ctx.update(remarkStringifyOptionsCtx, (o) => ({ ...o, bullet: '-', emphasis: '_', strong: '*', rule: '-', fences: true }));
  });
  crepe.editor.use(htmlView);
  crepe.on((l) => l.markdownUpdated((_, md) => setDirty(changed(md))));
  await crepe.create();
  base = { text, md: crepe.getMarkdown() };
}

// The text to save or show as source: untouched lines stay exactly as they were in the file.
function current() {
  if (source) return $('source').value;
  const md = crepe.getMarkdown();
  return md === base.md ? base.text : md;
}

async function showSource(on) {
  if (on === source) return;
  if (on) {
    $('source').value = current();
    source = true;
  } else {
    const text = $('source').value;
    source = false;
    await build(text);
    setDirty(text !== original);
  }
  $('source').hidden = !on;
  $('editor').hidden = on;
  $('toggle').textContent = on ? 'Formatted' : 'Source';
  (on ? $('source') : $('editor').querySelector('.ProseMirror'))?.focus();
}

async function load(text, name, fileHandle) {
  await showSource(false);
  original = text;
  await build(text);
  handle = fileHandle;
  original = text;
  $('name').textContent = name;
  setDirty(false);
}

const discardOk = () => !dirty || confirm('Discard unsaved changes?');

async function openHandle(fileHandle) {
  const file = await fileHandle.getFile();
  await load(await file.text(), file.name, fileHandle);
}

async function open() {
  if (!discardOk()) return;
  try {
    const [h] = await showOpenFilePicker({ types });
    await openHandle(h);
  } catch (e) {
    if (e.name !== 'AbortError') say(e.message);
  }
}

async function save(as = false) {
  // Unchanged: keep the file exactly as it was.
  const text = current();
  try {
    if (as || !handle) {
      handle = await showSaveFilePicker({ types, suggestedName: $('name').textContent });
    } else if ((await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') {
      return say('No permission to save');
    }
    const w = await handle.createWritable();
    await w.write(text);
    await w.close();
    original = text;
    $('name').textContent = handle.name;
    setDirty(false);
    say('Saved');
  } catch (e) {
    if (e.name !== 'AbortError') say(e.message);
  }
}

$('new').onclick = () => discardOk() && load('', 'Untitled.md', null);
$('open').onclick = open;
$('save').onclick = () => save();
$('saveas').onclick = () => save(true);
$('toggle').onclick = () => showSource(!source);
$('source').oninput = () => setDirty($('source').value !== original);

addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === 's') { e.preventDefault(); save(e.shiftKey); }
  else if (k === 'o') { e.preventDefault(); open(); }
  else if (k === 'n' && !e.shiftKey) { e.preventDefault(); $('new').click(); }
  else if (k === 'e') { e.preventDefault(); showSource(!source); }
});

addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

// Drop a file on the window to open it.
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
  e.preventDefault();
  const item = [...e.dataTransfer.items].find((i) => i.kind === 'file');
  if (!item || !discardOk()) return;
  const h = await item.getAsFileSystemHandle?.();
  if (h?.kind === 'file') await openHandle(h);
  else { const f = item.getAsFile(); await load(await f.text(), f.name, null); }
});

// Opened from Explorer (the installed app is a handler for .md files).
let launched = false;
if ('launchQueue' in window) {
  launchQueue.setConsumer(async (params) => {
    if (params.files?.length) { launched = true; await openHandle(params.files[0]); }
  });
}
await new Promise((r) => setTimeout(r, 0));
if (!launched && !crepe) await load('', 'Untitled.md', null);

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');
