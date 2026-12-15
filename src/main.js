import { Crepe } from '@milkdown/crepe';
import { remarkStringifyOptionsCtx } from '@milkdown/kit/core';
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

async function load(text, name, fileHandle) {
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
  crepe.on((l) => l.markdownUpdated((_, md) => setDirty(md !== original)));
  await crepe.create();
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
  const text = dirty ? crepe.getMarkdown() : original;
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

addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === 's') { e.preventDefault(); save(e.shiftKey); }
  else if (k === 'o') { e.preventDefault(); open(); }
  else if (k === 'n' && !e.shiftKey) { e.preventDefault(); $('new').click(); }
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
