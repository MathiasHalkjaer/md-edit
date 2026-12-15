# md-edit

A tiny Markdown editor that shows Markdown as formatted text, built on [Milkdown Crepe](https://milkdown.dev).
It runs in its own window like Notepad, works offline, and opens `.md` files from Explorer. Your files never leave
your computer: the app reads and writes them directly through the browser's file access.

**Use it:** open https://mathiashalkjaer.github.io/md-edit/ in Edge or Chrome and choose **Install** (the icon at the
right of the address bar, or menu → Apps → Install). Then it's in the Start menu. To open `.md` files with it on
double-click: right-click a `.md` file → Open with → md-edit → Always.

| Keys | Does |
|---|---|
| Ctrl+N / Ctrl+O | New / Open |
| Ctrl+S / Ctrl+Shift+S | Save / Save as |
| Ctrl+E | Source view (the raw Markdown) and back |

Drop a file on the window to open it. HTML in a file is shown formatted (sanitized) and saved unchanged; edit it in
Source view. A file you open and save without changes is written back exactly as it was;
an edited file is written as Markdown again (`-` bullets, fenced code).

**Build:** `npm install`, then `npm run dev`, or `npm run build` for `dist/`. Pushing to `main` deploys to GitHub
Pages. `node scripts-icons.mjs` rewrites the PNG icons.

MIT licence. Dependencies are open source (MIT, Apache-2.0, BSD, ISC; DOMPurify MPL-2.0 or Apache-2.0).
