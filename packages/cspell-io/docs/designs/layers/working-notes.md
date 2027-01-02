# Layers in `cspell-io`: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design was written from a discussion with the maintainer, who hasn't reviewed the text yet.
- Nothing is built.
- Another session works on running `cspell-io` in a browser. Its changes touch most of the same files, so it has to
  follow this design, and the order of the work has to be agreed. On 2027-01-02, it checked the rules for the
  dependencies against the code, and found that they work for a browser.
- The encodings work is merged, see [its design](../chained-encodings/README.md). What it left for the browser is part
  of the browser work.

## To do

- [ ] Agree on the architecture.
- [ ] Discuss the dependencies. They are a separate subject from the layers.
- [ ] Discuss how to divide the work.
- [ ] Agree on the order of the work.
- [ ] Arrange the source by layer. See [What is in the wrong layer](#what-is-in-the-wrong-layer).
- [ ] `CSpellIONode` stops creating file resources that decode themselves. This waits for the open question about what
      `CSpellIO.readFile` returns.
- [ ] Add the optional functions to `CSpellIO`, and fill them in at the entry point.
- [ ] Add the browser entry point. This is the browser work.
- [ ] When the work is finished, explain in the package's README how the package works, with the diagrams.

## Open questions

- Is [the suggested order](#the-suggested-order) the right one?
- What does `CSpellIO.readFile` return? It is a `TextFileResource`, with `getText()` and `getBytes()`. The first one
  reads UTF-16 and gives compressed data as base64, and the second one decodes. So an implementation needs part of the
  decoding to return one. Returning less would break code that calls these methods on the result. To settle before
  `CSpellIONode` can stop using `CFileResource`. A search of the maintainer's other repositories found no code that
  uses `CSpellIO` directly. `CSpellIONode` and `getDefaultCSpellIO` are deprecated.
- Is there an automatic check for the import rules, such as a lint rule? To discuss once the layers are in place.
- `createTextFileResource`, `decodeFileResource`, `encodeDataUrl`, and `toDataUrl` are public, and aren't given a
  `CSpellIO`. The browser session suggests that each entry point uses its default one there. To settle before step 2,
  because a file resource needs the functions for everything that it converts.
- What does a browser do with base64 that isn't valid? `Buffer` skips what it can't read, and the browser functions
  throw. The encodings design says that both platforms work the same.
- What do `file:` URLs and relative paths mean in a browser?
- What does the browser entry point export for functions that only work in Node.js, such as `writeToFile`,
  `getStatSync`, and `CSpellIONode`? `cspell-lib` exports the `writeToFile` functions too, so without them it can't
  be bundled for a browser.

## Ideas

Not agreed.

- The name "hydrator" for what fills in the missing functions.

## Working choices

- The `CSpellIO` interface goes in `src/models`. It has no code, and both sides use it.
- Only the new functions can be left out of a `CSpellIO`. The ones that it has today stay required.
- The functions to add to `CSpellIO` are for base64, hex, and text encodings in both directions, and for compressing and
  decompressing gzip. All of them can be left out. Compressing and decompressing are asynchronous. The others are
  synchronous, because `getText()` and decoding a `data:` URL are.
- Recognizing an encoding, such as gzip, isn't a conversion, and needs no platform. Both sides do it, so it is a small
  helper.
- `common/dataUrl.ts` goes in `url`. Most of it takes a URL apart or builds one. It is given the conversions that it
  needs, for base64 and UTF-8: by the provider for `data:` URLs, and by the Node.js request handlers.
- A redirect gives back a plain copy with the new URL, not a file resource that can decode itself. Request handling
  wraps the result anyway, and `createRedirectProvider` isn't given a `CSpellIO`.
- Small helpers that both sides use, and that do no platform work, are next to `models`, in folders named for what they
  do: `url`, `errors`, `encoding` for recognizing encodings, and `file-reference`. They can use only `models` and each
  other.
- The code for Node.js and the code for the browser don't import each other.
- The request types and the service bus belong to `platform`.

## Decisions

- The source is divided by layer first, and then by platform. Node.js and the browser are together inside the low-level
  part.
- The low-level part is called `platform`, with `node`, `browser`, and `common` inside. Here, `common` means low-level
  work that runs on both platforms.
- The folder of the virtual file system is called `vfs`.
- A `models` folder has no code: only types and interfaces, and an enum where TypeScript needs one. That is why `models`
  exists.
- Models are divided by where they are used. `src/models` has what both sides use. `platform` and `vfs` can each have
  their own `models`, for what is used throughout that part and by nothing outside it.
- Not every type has to be in `models`. One that is only used next to where it is declared stays there.
- A layer is defined by the kind of work built into it, not by what it imports. Reading, fetching, converting bytes, and
  compressing are low-level.
- Coding agents aren't pointed to this design. They learn the layers from the source and from the package's README.
- The architecture is how the package is presented, so it goes in the package's README too. That is a result of the
  finished work, not part of the design. The dependencies and the division of the work are separate subjects.
- The default `CSpellIO` of the virtual file system is chosen in the entry point.
- The new functions are part of `CSpellIO`, not of a second object that is passed down next to it.
- Compression and encoding are platform code, because their speed depends on how each platform does them. `vfs` gets to
  them only through `CSpellIO`.
- `CSpellIO` is for platform code only, not for types or other things. It has to stay easy to create.
- UTF-16 is rare, so it doesn't need a faster version for each platform. There is one version, in `platform/common`.

## Notes

### What is in the wrong layer

As of 2027-01-02, in `packages/cspell-io/src`:

| What                                                                                                         | Why it is wrong                                                                              | Suggested place                                                 |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `CFileResource`, used by `CSpellIONode.ts` and `handlers/node/file.ts`                                       | Low-level code uses a class that decodes and encodes                                         | `vfs`. Waits for what `CSpellIO.readFile` returns               |
| `getDefaultCSpellIO`, used by `VirtualFS/CVirtualFS.ts`                                                      | The virtual file system imports the code of a platform                                       | The entry point passes it in                                    |
| `common/gunzip/gunzip.ts`                                                                                    | Common code imports `node:zlib`                                                              | `platform/node`                                                 |
| `common/gunzip/gunzipBrowser.ts`                                                                             | It is the general version, and nothing uses it                                               | `platform/common`                                               |
| `common/nodeBuffer.ts`, and base64 and hex in `common/encode-decode.ts`                                      | Common code imports `node:buffer`                                                            | `platform/node`                                                 |
| The check for a global `Buffer` in `common/encode-decode.ts`                                                 | Shared code chooses by platform, to write UTF-16 faster                                      | Remove it, and keep the version that runs anywhere              |
| `common/gunzip/gzip.ts`                                                                                      | It is in a folder with code that only runs in Node.js                                        | `platform/common`                                               |
| `FileResourceRequest` in `models/FileResource.ts`, and `toFileResourceRequest` in `common/CFileReference.ts` | Only `CSpellIONode` and its requests need it                                                 | `platform/node`                                                 |
| `common/encodingChain.ts`                                                                                    | Only the virtual file system needs chains                                                    | `vfs`                                                           |
| The rest of `common/CFileReference.ts`                                                                       | Both sides use it, and it is a class, so it isn't a model                                    | `file-reference`                                                |
| The text encodings in `common/encode-decode.ts`                                                              | They are platform code                                                                       | `platform/common`                                               |
| The functions in `common/encode-decode.ts` that recognize an encoding                                        | Both sides use them, and they need no platform                                               | `encoding`                                                      |
| `UnsupportedEncodingError` in `common/encode-decode.ts`                                                      | Both sides use it                                                                            | `errors`                                                        |
| `common/filenameFromUrl.ts`                                                                                  | Both sides use it, and it needs no platform                                                  | `url`                                                           |
| `common/urlOrReferenceToUrl.ts`                                                                              | `vfs` and the entry points use it, and it needs no platform                                  | `url`                                                           |
| `common/arrayBuffers.ts`                                                                                     | Both `encoding` and the text encodings use it                                                | `encoding`                                                      |
| `common/stat.ts`                                                                                             | `CSpellIO` offers it, for every platform                                                     | `platform/common`                                               |
| `types.ts`                                                                                                   | It is a type that several parts use                                                          | `src/models`                                                    |
| The part of `common/CFileReference.ts` that joins chains                                                     | It brings the chain code into `CSpellIONode`                                                 | `vfs`                                                           |
| `node/file/fetch.ts` and `FetchError.ts`                                                                     | They only use Node.js for types                                                              | `platform/common`                                               |
| `node/file/url.ts`                                                                                           | It has no Node.js code of its own, and `common/` imports it. See [`@cspell/url`](#cspellurl) | `url`                                                           |
| `DecodableTextFileResource` in `models/FileResource.ts`                                                      | It is next to lower-level types                                                              | `vfs`                                                           |
| `models/LogEvent.ts`                                                                                         | Only the virtual file system uses it                                                         | `vfs`                                                           |
| `models/ReadFileOptions.ts`                                                                                  | It describes the methods of `CSpellIO`                                                       | `src/models`, next to `CSpellIO`                                |
| `UrlOrReference`, defined in four files                                                                      | Three of them define the same type, the fourth also takes a string                           | One type in `src/models` for the three                          |
| `file/file.ts`                                                                                               | It uses the default `CSpellIO`                                                               | The entry points                                                |
| `common/dataUrl.ts`                                                                                          | It uses base64 directly                                                                      | `url`. It is given the conversions                              |
| `common/transformers.ts`                                                                                     | Only `node/file/fileWriter.ts` uses it                                                       | With `fileWriter.ts`                                            |
| `node/file/fileWriter.ts`                                                                                    | Deprecated, and only for Node.js. It is exported directly                                    | `platform/node`. The entry point exports it until it is removed |

### For the package's README

What is possible depends on the kind of file:

- Local files can be read, written, and listed.
- Files on the web can be read.
- `data:` URLs and files in memory can be read and written.

### Where new code goes

Material for when the source is arranged by layer. It isn't part of the design, because a design doesn't tell how to
write the code.

Ask what kind of work the code does:

1. **A basic operation**, such as reading, fetching, or converting bytes? It is low-level. If it needs Node.js or a
   browser, it goes with that platform. Otherwise, it goes with the code that the platforms share. Either way, the
   virtual file system gets to it only through the interface.
2. **Something about files as callers see them?** It goes in the virtual file system:
   - a new kind of place where files are is a provider;
   - making files appear in another place is a redirect;
   - anything that has to work the same for every provider goes in request handling;
   - a convenience for callers that is built from the other operations, such as finding a file, goes in the file system.
3. **Choosing a platform, or connecting the layers?** It goes in an entry point.

Being useful in several places doesn't decide where code goes. The work it does decides that.

### The suggested order

From the browser session, with the gaps filled in. Not agreed.

1. Move what can move without breaking an import rule, with no change in behavior:
   - `LogEvent`, `ReadFileOptions` and its helper, and the single `UrlOrReference` type;
   - `FileResourceRequest` with `toFileResourceRequest`;
   - `node/file/url.ts`, `urlOrReferenceToUrl.ts`, and `filenameFromUrl.ts`;
   - `node/file/fetch.ts` with `FetchError.ts`;
   - `fileWriter.ts` with `transformers.ts`.
2. Add the functions to `CSpellIO`, and move what depends on them in the same change. Moved alone, these would make one
   layer import another one that it isn't allowed to:
   - `createVirtualFS` and `getDefaultCSpellIO`, because the entry point fills in the functions, and `file/file.ts`;
   - `gunzip.ts`, `gzip.ts`, `nodeBuffer.ts`, and `encode-decode.ts`, which is divided;
   - `dataUrl.ts`, which is given the conversions;
   - `CFileReference.ts`, without the part that joins chains, which goes to `vfs`;
   - `CFileResource`, `DecodableTextFileResource`, and `encodingChain.ts`. They move together, and what
     `CSpellIO.readFile` returns has to be settled first.
3. Add the browser entry point.

Moving files separately keeps both diffs readable, and the new code is written in its final place.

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

It can't be loaded in a browser today. It imports Node.js modules, and reads `process.platform` when it loads. Shared
code and the virtual file system use it, so the browser entry point depends on a version of it that runs in a browser.
That is separate work, outside `cspell-io`, and doesn't depend on the layers.

### Where the idea comes from

- [#3303] added `CSpellIO`, with an implementation for Node.js and one for the browser. Its description says: "The goal
  is to have CSpell-IO support both node and web."
- Decompressing was a request then, answered by a Node.js handler.

### Measured on Node.js 26.9

- Decompressing with the web version takes about 1.6 times as long as with `node:zlib`. For `en_GB.trie.gz`, that is
  2.7 ms instead of 1.7 ms.
- Decoding base64 to 1 MB takes 0.08 ms with `Buffer`, 0.13 ms with `Uint8Array.fromBase64`, and 37 ms with `atob`.

[#3303]: https://github.com/streetsidesoftware/cspell/pull/3303
