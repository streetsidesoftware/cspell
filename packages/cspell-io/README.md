# cspell-io

A library for reading and writing files.

## How it works

Files are read and written through a virtual file system. It gives access to different kinds of files through the same
functions. What is possible depends on the kind of file:

- Local files can be read, written, and listed.
- Files on the web can be read.
- `data:` URLs and files in memory can be read and written.
- Other kinds of files can be added.

```ts
import { getDefaultVirtualFs } from 'cspell-io';

const vfs = getDefaultVirtualFs();
const file = await vfs.fs.readFile(new URL('https://example.com/words.txt'));
console.log(file.getText());
```

Use `getDefaultVirtualFs` for the shared virtual file system, and `createVirtualFS` for a separate one.

```text
┌───────────────────────────────────────────────────────────────┐
│                          PUBLIC API                           │
├───────────────────────────────────────────────────────────────┤
│                      VIRTUAL FILE SYSTEM                      │
│  files as callers see them: where they are, how to find them, │
│  and which encodings to undo                                  │
├───────────────────────────────────────────────────────────────┤
│                     LOW-LEVEL OPERATIONS                      │
│  read and write files, fetch a URL, convert bytes, compress   │
└───────────────────────────────────────────────────────────────┘
```

How files are read, written, and fetched can be replaced: pass an object that implements the `CSpellIO` interface to
`createVirtualFS`.

### The virtual file system

A request goes down through these levels, and the content comes back up.

```text
┌───────────────────────────────────────────────────────────────┐
│ File system                                                   │
│ read, write, list a folder, find a file in a parent folder    │
├───────────────────────────────────────────────────────────────┤
│ Router                                                        │
│ picks the providers for a URL                                 │
├───────────────────────────────────────────────────────────────┤
│ Request handling                                              │
│ checks what is supported, decodes and encodes, logs           │
╞══════════════════════════ PROVIDERS ══════════════════════════╡
│ Redirects                                                     │
│ change the URL, and pass the request on                       │
├────────────────┬───────────────┬───────────────┬──────────────┤
│ Disk and web   │ data: URLs    │ Memory        │ Custom       │
└────────────────┴───────────────┴───────────────┴──────────────┘
```

- **A provider** gives access to one kind of file. It returns the content as it is stored. Use the
  `registerFileSystemProvider` method of the virtual file system to add one.
- **The provider that was added last is asked first.** It can pass a request on to the ones that were added before it.
- **A redirect** is a provider without files of its own. It makes one folder appear in the place of another. Use
  `createRedirectProvider` to make one. It only reaches the providers that were added before it.
- **Decoding and encoding** happen above the providers, so they work the same for every kind of file.
