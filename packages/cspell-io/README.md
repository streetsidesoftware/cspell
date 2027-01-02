# cspell-io

A library for reading and writing files.

## How it works

Files are read and written through a virtual file system. It handles local files, files on the web, `data:` URLs, and
files in memory in the same way. Other kinds of files can be added.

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

- **A provider** gives access to one kind of file. It returns the content as it is stored. Use
  `registerFileSystemProvider` to add one.
- **A redirect** is a provider without files of its own. It makes one folder appear in the place of another. Use
  `createRedirectProvider` to make one.
- **Decoding and encoding** happen above the providers, so they work the same for every kind of file.
