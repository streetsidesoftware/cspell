# Layers in `cspell-io`: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design was written from a discussion with the maintainer, who hasn't reviewed the text yet.
- The first step, moving files, is in [#10008], a draft. One was hard to move: `renameFileResource`, which the
  redirects use, creates a `CFileResource`. So both wait for step 2. Nothing else is being built.
- Another session works on running `cspell-io` in a browser. Its changes touch most of the same files, so it has to
  follow this design. Its own work is step 3 of [the order](#the-order-of-the-work). On 2027-01-02, it read the
  dependencies, with the platform context and `lib`, and found that they work for a browser.
- The encodings work is merged, see [its design](../chained-encodings/README.md). What it left for the browser is part
  of the browser work.

## To do

- [ ] Agree on the architecture.
- [ ] Discuss the dependencies. They are a separate subject from the layers.
- [ ] Discuss how to divide the work.
- [x] Agree on the order of the work.
- [ ] Arrange the source by layer. See [What is in the wrong layer](#what-is-in-the-wrong-layer).
- [ ] Divide `CFileResource` into an abstract class and a version for Node.js, with a factory that creates it.
- [ ] Add the platform context. The entry point creates it, and the virtual file system uses it.
- [ ] Add the browser entry point. This is the browser work.
- [ ] When the work is finished, explain in the package's README how the package works, with the diagrams.

## Open questions

- What is the platform context called in the code?
- Is there an automatic check for the import rules, such as a lint rule? To discuss once the layers are in place. Some
  tests import from a higher layer, so the check has to allow that, or leave out tests.
- What does a browser do with base64 that isn't valid? `Buffer` skips what it can't read, and the browser functions
  throw. The encodings design says that both platforms work the same.
- What do `file:` URLs and relative paths mean in a browser?
- What does the browser entry point export for functions that only work in Node.js, such as `writeToFile`,
  `getStatSync`, and `CSpellIONode`? `cspell-lib` exports the `writeToFile` functions too, so without them it can't
  be bundled for a browser.

## Working choices

- The `CSpellIO` interface goes in `src/models`. It has no code, and both sides use it.
- The platform context isn't public. Callers pass in a `CSpellIO`, as today.
- The code that converts and recognizes encodings is used only by the platform's code, so it goes in `platform`.
- `common/dataUrl.ts` is divided. Taking a `data:` URL apart and building one goes in `lib/url`, without converting. The
  provider for `data:` URLs converts with a file resource from the factory. The Node.js request handlers use the code of
  their platform.
- The provider for `data:` URLs always gives bytes, as today. So text in a URL without `;base64` goes through `encode`,
  not `decode`, which gives a string. To test: `data:,hello`.
- `CFileResource` is an abstract class in `platform/common`. The versions for Node.js and the browser extend it. They add
  base64 and hex, and compressing and decompressing. The version for Node.js also wraps UTF-16 in a `Buffer`.
- A copy of a file resource, such as from `with` or `decode`, is made by the same version as the original. The abstract
  class can't create one itself, so it asks its subclass.
- What callers really get stays the same, not only the declared types. Step 2 has to keep these:
  - `renameFileResource` and the redirects return a file resource with its methods;
  - what `CSpellIONode.readFile` returns has methods that `TextFileResource` doesn't declare, such as `decode`;
  - in Node.js, encoding to UTF-16 gives a `Buffer`. The shared version gives a `Uint8Array`, so the code for Node.js
    wraps it, over the same memory.
- The entry point exports `renameFileResource` and `createRedirectProvider` with the same parameters as today, and gives
  them the platform's factory.
- The helpers in `lib` are in folders named for what they do: `url`, `errors`, and `file-reference`, which also joins
  encoding chains. They do no platform work, and use only `models` and each other.
- Public functions that convert content use the code of the entry point's platform. These are
  `createTextFileResource`, `decodeFileResource`, `encodeDataUrl`, and `toDataUrl`.
- What goes in `legacy` is code that only deprecated functions use. Code that is also used in another way stays in its
  layer, such as `CSpellIONode`: only its public export is deprecated.
- The `legacy` folder has no index file. Some of its code only runs in Node.js, and a browser entry point has to be able
  to import the rest without it.
- The code for Node.js and the code for the browser don't import each other.
- The request types and the service bus belong to `platform`.

## Decisions

- Legacy code can have its own folder, so that it isn't pushed into a place where it doesn't belong. Only the public API
  imports from it.
- There is a `lib` and a `models` at the top level of the source. Every part can use them.
- The first step is a refactor that moves files to the right place. A move that turns out to be difficult is a sign that
  part of the design isn't settled. It comes back to the design, and isn't worked around.
- The files that can move as they are move first. Then come the platform context and the factory for Node.js, and then
  the browser. See [The order of the work](#the-order-of-the-work).
- `CSpellIO.readFile` returns a `TextFileResource`, as today. It is for convenience, and isn't specific to the virtual
  file system. A `DecodableTextFileResource` needs the platform to do its job.
- `DecodableTextFileResource` is an interface. Each platform has a factory that creates one, and the function that the
  package exports for it depends on the entry point.
- The virtual file system is given something that contains a `CSpellIO` and the factories. It is enriched on its way
  from the caller to the virtual file system. What other people provide, and what the platform provides, are separate.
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
- Compression and encoding are platform code, because their speed depends on how each platform does them. `vfs` gets to
  them only through the factories.
- `CSpellIO` has to stay easy to create. Someone who writes one doesn't implement what the platform already provides.
- UTF-16 is rare, so it doesn't need a faster version for each platform. There is one version, in `platform/common`.

## Notes

### What is in the wrong layer

As of 2027-01-02, in `packages/cspell-io/src`:

| What                                                                                                         | Why it is wrong                                                                              | Suggested place                                                                                              |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `CFileResource`, used by `CSpellIONode.ts` and `handlers/node/file.ts`                                       | Common code imports the Node.js code that it decodes with                                    | `platform/common`, as an abstract class. Each platform extends it                                            |
| `getDefaultCSpellIO`, used by `VirtualFS/CVirtualFS.ts`                                                      | The virtual file system imports the code of a platform                                       | The entry point passes it in                                                                                 |
| `common/gunzip/gunzip.ts`                                                                                    | Common code imports `node:zlib`                                                              | `platform/node`                                                                                              |
| `common/gunzip/gunzipBrowser.ts`                                                                             | It is the general version, and nothing uses it                                               | `platform/common`                                                                                            |
| `common/nodeBuffer.ts`, and base64 and hex in `common/encode-decode.ts`                                      | Common code imports `node:buffer`                                                            | `platform/node`                                                                                              |
| The check for a global `Buffer` in `common/encode-decode.ts`                                                 | Shared code chooses by platform, to write UTF-16 faster                                      | Keep the version that runs anywhere. The code for Node.js wraps the result in a `Buffer`                     |
| `common/gunzip/gzip.ts`                                                                                      | It is in a folder with code that only runs in Node.js                                        | `platform/common`                                                                                            |
| `FileResourceRequest` in `models/FileResource.ts`, and `toFileResourceRequest` in `common/CFileReference.ts` | Only the code of a platform needs them, and they need nothing from Node.js                   | `platform/common`                                                                                            |
| `renameFileResource` in `common/CFileResource.ts`                                                            | The redirects in `vfs` use it, and it creates a `CFileResource`, which is platform code      | Step 2. It is given the factory                                                                              |
| `common/encodingChain.ts`                                                                                    | Common code imports the Node.js code that it decodes with                                    | `platform/common`. It uses the conversions of the file resource. Joining chains goes in `lib/file-reference` |
| `common/CFileReference.ts`                                                                                   | Both sides use it, and it is a class, so it isn't a model                                    | `lib/file-reference`                                                                                         |
| The text encodings in `common/encode-decode.ts`                                                              | They are platform code                                                                       | `platform/common`                                                                                            |
| The functions in `common/encode-decode.ts` that recognize an encoding                                        | Only the code of a platform needs them                                                       | `platform/common`                                                                                            |
| `UnsupportedEncodingError` in `common/encode-decode.ts`                                                      | Only the code of a platform needs it                                                         | `platform/common`                                                                                            |
| `common/filenameFromUrl.ts`                                                                                  | Both sides use it, and it needs no platform                                                  | `lib/url`                                                                                                    |
| `common/urlOrReferenceToUrl.ts`                                                                              | `vfs` and the entry points use it, and it needs no platform                                  | `lib/url`                                                                                                    |
| `common/arrayBuffers.ts`                                                                                     | Only `common/encode-decode.ts` uses it                                                       | `platform/common`                                                                                            |
| `common/stat.ts`                                                                                             | `CSpellIO` offers it, for every platform                                                     | `platform/common`                                                                                            |
| `src/errors`                                                                                                 | Every part can use it, and it needs no platform                                              | `lib/errors`                                                                                                 |
| `common/readFileOptions.ts`                                                                                  | It needs nothing from one platform, and each `CSpellIO` can use it                           | `platform/common`                                                                                            |
| `async/asyncIterable.ts`                                                                                     | Only a deprecated function uses it                                                           | `legacy`                                                                                                     |
| `types.ts`                                                                                                   | It is a type that several parts use                                                          | `src/models`                                                                                                 |
| `node/file/fetch.ts` and `FetchError.ts`                                                                     | They only use Node.js for types                                                              | `platform/common`                                                                                            |
| `node/file/url.ts`                                                                                           | It has no Node.js code of its own, and `common/` imports it. See [`@cspell/url`](#cspellurl) | `lib/url`                                                                                                    |
| `models/LogEvent.ts`                                                                                         | Only the virtual file system uses it                                                         | `vfs`                                                                                                        |
| `models/ReadFileOptions.ts`                                                                                  | It describes the methods of `CSpellIO`                                                       | `src/models`, next to `CSpellIO`                                                                             |
| `UrlOrReference`, defined in four files                                                                      | Three of them define the same type, the fourth also takes a string                           | One type in `src/models` for the three                                                                       |
| `file/file.ts`                                                                                               | It uses the default `CSpellIO`                                                               | The entry points. `getStatSync` goes in `legacy`, and is given the default `CSpellIO`                        |
| `common/dataUrl.ts`                                                                                          | It uses base64 directly                                                                      | `lib/url`, without the conversions                                                                           |
| `common/transformers.ts`                                                                                     | Only `node/file/fileWriter.ts` uses it                                                       | `legacy`, with `fileWriter.ts`                                                                               |
| `node/file/fileWriter.ts`                                                                                    | Only deprecated functions use it                                                             | `legacy`                                                                                                     |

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
   virtual file system gets to it only through the platform context.
2. **Something about files as callers see them?** It goes in the virtual file system:
   - a new kind of place where files are is a provider;
   - making files appear in another place is a redirect;
   - anything that has to work the same for every provider goes in request handling;
   - a convenience for callers that is built from the other operations, such as finding a file, goes in the file system.
3. **Choosing a platform, or connecting the layers?** It goes in an entry point.

Being useful in several places doesn't decide where code goes. The work it does decides that.

### The order of the work

The order of the steps is agreed. Which file moves in which step isn't a decision, and can change while building. Each
step is at least one pull request.

1. Move what can move without breaking an import rule, with no change in behavior:
   - `LogEvent`, `ReadFileOptions`, `readFileOptions.ts`, and the single `UrlOrReference` type;
   - `FileResourceRequest` with `toFileResourceRequest`;
   - `node/file/url.ts`, `urlOrReferenceToUrl.ts`, and `filenameFromUrl.ts`;
   - `node/file/fetch.ts` with `FetchError.ts`;
   - `stat.ts` and `types.ts`;
   - `src/errors` and `asyncIterable.ts`;
   - `CFileReference.ts`, with the functions that join chains;
   - `fileWriter.ts` with `transformers.ts`.
2. Add the platform context and the factory, and move what depends on them in the same change. Moved alone, these would
   make one layer import another one that it isn't allowed to:
   - `createVirtualFS` and `getDefaultCSpellIO`, because the entry point creates the context, and `file/file.ts`;
   - `gunzip.ts`, `gzip.ts`, `nodeBuffer.ts`, `encode-decode.ts`, and `arrayBuffers.ts`;
   - `CFileResource.ts`, with `renameFileResource`, and `encodingChain.ts`;
   - `redirectProvider.ts`, which uses `renameFileResource`;
   - `dataUrl.ts`;
   - `WrappedProviderFs.ts`, which creates file resources, and `dataUrlProvider.ts`, which converts content.

   The function `getDefaultCSpellIO` is in the same file as `CSpellIONode`, so it has to be taken out of it.

3. Add the factory for the browser, and its entry point.

For step 3: `getStatHttp` in `node/file/stat.ts`, and the `http:` handlers in `handlers/node/file.ts`, have no Node.js
code of their own, but are in files that do. A browser needs the same work, so they have to be split out to be shared.
`FetchError.ts` uses a type of Node.js, which has no effect when it runs.

Step 1 changes no behavior.

Step 2 needs tests on the real results, because the declared types don't show a mistake. For UTF-16, comparing bytes
isn't enough: check that the result is a `Buffer`.

Moving files separately keeps both diffs readable, and the new code is written in its final place.

### Only used by tests

These functions were unused before the files moved too, and were left as they are:

- `createDecoderTransformer` in `transformers.ts`;
- `getStat` and `getStatSync` in `node/file/stat.ts`;
- `isZipped` and `isSupportedURL` in `url.ts`;
- `getDefaultVFileSystemCore` and `getDefaultVFileSystem` in `CVirtualFS.ts`. They use the default virtual file system,
  which step 2 creates in the entry point.

### Sync and async

Turning bytes into base64 has to be synchronous, because `getText()` is, and gives compressed data as base64. So are the
public `encodeDataUrl` and `toDataUrl`. Decompressing is asynchronous.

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

[#10008]: https://github.com/streetsidesoftware/cspell/pull/10008
[#3303]: https://github.com/streetsidesoftware/cspell/pull/3303
