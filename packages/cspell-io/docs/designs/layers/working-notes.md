# Layers in `cspell-io`: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design was written from a discussion with the maintainer, who hasn't reviewed the text yet.
- Nothing is built.
- Another session works on running `cspell-io` in a browser. Its changes touch most of the same files, so it has to
  follow this design, and the order of the work has to be agreed.
- The encodings work is merged, see [its design](../chained-encodings/README.md). What it left for the browser is part
  of the browser work.

## To do

- [ ] Agree on the design.
- [ ] Agree on the order: moving files first, or the browser work first.
- [ ] Arrange the source by layer. See [What is in the wrong layer](#what-is-in-the-wrong-layer).
- [ ] `CSpellIONode` stops creating file resources that decode themselves.
- [ ] Add the optional functions to `CSpellIO`, and fill them in at the entry point.
- [ ] Add the browser entry point. This is the browser work.

## Open questions

- Which comes first: moving the files, or the browser work? Moving first gives the browser work its places, and avoids
  conflicts.
- Where do the basic text encodings belong? The virtual file system decodes with them, and `CSpellIO.writeFile`
  encodes a string with them when the file reference has an encoding. Chains and decompressing clearly belong to the
  virtual file system.
- Is there an automatic check for the import rules, such as a lint rule? To discuss once the layers are in place.
- `createTextFileResource` and `decodeFileResource` are public, and aren't given a `CSpellIO`. The browser session
  suggests that each entry point uses its default one there.

- What does a browser do with base64 that isn't valid? `Buffer` skips what it can't read, and the browser functions
  throw. The encodings design says that both platforms work the same.
- What do `file:` URLs and relative paths mean in a browser?
- What does the browser entry point export for functions that only work in Node.js, such as `writeToFile`, `getStatSync`,
  and `CSpellIONode`? `cspell-lib` exports the `writeToFile` functions too, so without them it can't be bundled for a
  browser.
- Is writing UTF-16 one of the functions to add? The version that runs anywhere is slower on Node.js.

## Ideas

Not agreed.

- One folder per layer under `src`, with the Node.js and browser implementations in separate folders.
- The name "hydrator" for what fills in the missing functions.

## Working choices

- Only the new functions can be left out of a `CSpellIO`. The ones that it has today stay required.
- The functions to add are for decompressing gzip, and for base64 and hex in both directions. Compressing stays shared, because it already uses `CompressionStream` on every platform.
- The Node.js and browser implementations don't import each other.
- The request types and the service bus belong to the implementations.
- Something is shared only when more than one layer uses it.

## Decisions

- The default `CSpellIO` of the virtual file system is chosen in the entry point.
- The new functions are part of `CSpellIO`, not of a second object that is passed down next to it.

## Notes

### What is in the wrong layer

As of 2027-01-02, in `packages/cspell-io/src`:

| What                                                                    | Why it is wrong                                                    | Suggested place                                              |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------ |
| `CFileResource`, used by `CSpellIONode.ts` and `handlers/node/file.ts`  | An implementation uses a class that decodes and encodes            | The virtual file system. `CSpellIO` returns plain ones       |
| `getDefaultCSpellIO`, used by `VirtualFS/CVirtualFS.ts`                 | The virtual file system imports an implementation                  | The entry point passes it in                                 |
| `common/gunzip/gunzip.ts`                                               | Common code imports `node:zlib`                                    | The Node.js implementation                                   |
| `common/gunzip/gunzipBrowser.ts`                                        | It is the general version, and nothing uses it                     | Shared                                                       |
| `common/nodeBuffer.ts`, and base64 and hex in `common/encode-decode.ts` | Common code imports `node:buffer`                                  | The Node.js implementation                                   |
| The check for a global `Buffer` in `common/encode-decode.ts`            | Shared code chooses by platform                                    | The implementations, if the faster version is still worth it |
| `common/encodingChain.ts`                                               | Only the virtual file system needs chains                          | The virtual file system                                      |
| The part of `common/CFileReference.ts` that joins chains                | It brings the chain code into `CSpellIONode`                       | The virtual file system                                      |
| `node/file/url.ts`                                                      | It has no Node.js code, and `common/` imports it                   | Shared                                                       |
| `DecodableTextFileResource` in `models/FileResource.ts`                 | It is next to lower-level types                                    | The virtual file system                                      |
| `models/LogEvent.ts`                                                    | Only the virtual file system uses it                               | The virtual file system                                      |
| `models/ReadFileOptions.ts`                                             | It describes the methods of `CSpellIO`                             | The interface                                                |
| `UrlOrReference`, defined in four files                                 | Three of them define the same type, the fourth also takes a string | One shared type for the three                                |
| `file/file.ts`                                                          | It uses the default `CSpellIO`                                     | The entry points                                             |
| `node/file/fileWriter.ts`                                               | Deprecated, and only for Node.js. It is exported directly          | The Node.js entry point, until it is removed                 |

`TextFileResource` is what `CSpellIO.readFile` returns, and its `getBytes()` decodes. So a plain result from an
implementation still needs that method, or its description has to change. To settle when that part is built.

### Filling in the functions

A `CSpellIO` is usually an instance of a class. Copying it with a spread loses the methods of its prototype, so the
completed object has to delegate to it.

### How the functions reach a file resource

Found by the browser session.

- A file resource decodes and encodes itself, so each one has to keep the functions that it was given. Its copies need
  them too: `with` creates a new one from the visible fields only.
- `CFileResource.from` returns the same object when it already is a `CFileResource`. As long as `CSpellIONode` creates
  them, the virtual file system can get one that wasn't given the functions.
- `common/dataUrl.ts` uses base64. The virtual file system, the Node.js request handlers, and the public `encodeDataUrl`
  and `toDataUrl` use it.
- Turning bytes into base64 has to be synchronous, because `getText()` is, and gives compressed data as base64.
  Decompressing is asynchronous.

### `@cspell/url`

It can't be loaded in a browser today, because it reads `process.platform` when it loads. Shared code depends on it, so
it has to change before shared code can run in a browser. That doesn't depend on the layers.

### Where the idea comes from

- [#3303] added `CSpellIO`, with an implementation for Node.js and one for the browser. Its description says: "The goal
  is to have CSpell-IO support both node and web."
- Decompressing was a request then, answered by a Node.js handler.

### Measured on Node.js 26.9

- Decompressing with the web version takes about 1.6 times as long as with `node:zlib`. For `en_GB.trie.gz`, that is
  2.7 ms instead of 1.7 ms.
- Decoding base64 to 1 MB takes 0.08 ms with `Buffer`, 0.13 ms with `Uint8Array.fromBase64`, and 37 ms with `atob`.

[#3303]: https://github.com/streetsidesoftware/cspell/pull/3303
