# Layers in `cspell-io`

## What

Describe the architecture of `cspell-io` as layers, and arrange its source so that each file shows which layer it
belongs to.

- **There are three layers:** the public API, the virtual file system, and the low-level operations.
- **The platform context is the boundary** between the virtual file system and what a platform does. It contains a
  `CSpellIO`.
- **The package gets two entry points**, one for Node.js and one for the browser.

What each part may depend on is a separate subject: see [Dependencies](dependencies.md).

The change stops at `cspell-io`. Code that uses the package from Node.js keeps working as it does today.

## Why

`CSpellIO` was added so that `cspell-io` could run in both Node.js and a browser. The interface exists to inject the
low-level parts. Code asks the interface for what it needs, and the implementation behind it does the work.

That purpose isn't written down in the repository, and the source doesn't show it. Its folders are named for kinds of
things, such as models, requests, and common code. They don't say what level of work a file does. So code ended up in
the wrong layer one reasonable step at a time:

- Common code imports Node.js modules. It was meant to be the part that runs anywhere.
- The virtual file system can only be loaded together with the Node.js implementation.
- A file resource that can decode itself gets the Node.js code by importing it, so it only works there.

Nothing fails when this happens, because all the tests run in Node.js. But the browser implementation can't be finished,
and people and coding agents who add code have to guess where it goes.

**The work optimizes for clarity:** anyone who opens a file can tell which layer it is in, and what belongs there.

## Terms

- **Layer:** a level of the package. What kind of work is built into the code decides its layer, not what it imports.
- **Low-level operation:** a basic piece of work, such as reading a file, fetching a URL, converting bytes, or
  compressing them.
- **Platform:** Node.js, and the runtimes compatible with it, or a browser.
- **Platform context:** what the virtual file system is given to work with: a `CSpellIO`, and the factories of the
  platform.
- **Factory:** a function that creates something for a platform, such as a file resource that can decode itself.
- **Provider:** gives the virtual file system access to one kind of place where files are, such as the disk or memory.

## Overview

```text
HIGH  ┌─────────────────────────────┬─────────────────────────────┐
      │ Node.js entry point         │ Browser entry point         │
      │                         PUBLIC API                        │
      ├─────────────────────────────┴─────────────────────────────┤
      │                    VIRTUAL FILE SYSTEM                    │
      │ files as callers see them: where they are, how to find    │
      │ them, and when to decode and encode                       │
      └───────────────────────────────────────────────────────────┘
       ═ ═ ═ ═  platform context: CSpellIO and factories  ═ ═ ═ ═
      ┌─────────────────────────────┬─────────────────────────────┐
      │ Node.js                     │ Browser                     │
      │ read and write files        │                             │
      │ fetch a URL                 │ fetch a URL                 │
      │ encode and decode           │ encode and decode           │
      │ compress and decompress     │ compress and decompress     │
      ├─────────────────────────────┴─────────────────────────────┤
      │ Common: what both platforms do with the same code         │
      │                                                           │
LOW   │                    LOW-LEVEL OPERATIONS                   │
      └───────────────────────────────────────────────────────────┘
```

Each layer is built from the operations of the one below it. The further down, the more basic the work is. Blocks next
to each other do the same kind of work in different ways, and are independent of each other.

## The source

The source is divided by layer first, and then by platform:

```text
entry points      one for each platform
vfs               the virtual file system
platform          the low-level operations
  node
  browser
  common          what both platforms do with the same code
models            types that every part can use, without code
lib               small helpers that every part can use
legacy            old code that is only kept for callers that still use it
```

Both `vfs` and `platform` can also have their own models, for what nothing else uses. The helpers in `lib` do no
platform work.

**Legacy code has its own folder.** It doesn't have to fit in a layer, and the layers don't have to make room for it.

## The public API

This is what code that uses `cspell-io` imports. There is an entry point for each platform. It connects the virtual file
system to the low-level operations of that platform.

A caller can also pass in its own `CSpellIO`. The entry point
[adds what the platform provides](dependencies.md#the-platform-context).

## The virtual file system

It has levels of its own. A request goes down through them, and the content comes back up.

```text
┌───────────────────────────────────────────────────────────────┐
│ File system                                                   │
│ what callers use: read, write, list, find a file in a parent  │
├───────────────────────────────────────────────────────────────┤
│ Router                                                        │
│ picks the providers for a URL                                 │
├───────────────────────────────────────────────────────────────┤
│ Request handling                                              │
│ checks what is supported, decodes and encodes, logs           │
╞═══════════════════════════ PROVIDERS ═════════════════════════╡
│ Redirects                                                     │
│ change the URL, and pass the request on                       │
├────────────────┬───────────────┬───────────────┬──────────────┤
│ Disk and web   │ data: URLs    │ Memory        │ Custom       │
└────────────────┴───────────────┴───────────────┴──────────────┘
 ═ ═ ═ ═ ═ ═  platform context: CSpellIO and factories  ═ ═ ═ ═ ═
```

- **Providers are next to each other, and don't know about each other.** Each one handles its own kind of URL. They give
  content as it is stored, and store what they are given.
- **A redirect is a provider too, but it sits above the others.** It has no files. It makes one folder appear in the
  place of another: it changes the URL, asks the next provider, and changes the URL in the answer back.
- **The provider that was added last is asked first.** It can pass a request on to the ones that were added before it.
  So a redirect only reaches the providers that were added before it.
- **Decoding and encoding happen in one place, above all the providers.** So it works the same for every kind of file,
  and a provider or a redirect doesn't have to know about encodings. See
  [Encode and decode file resources](../chained-encodings/README.md).
- **A program that uses `cspell-io` adds its own files as a provider.** The VS Code extension does this for files that
  only the editor can reach.
- **Only the provider for the disk and the web reads and writes through `CSpellIO`.** The content of a `data:` URL is in
  the URL, and memory keeps its own. To convert content, the virtual file system creates a file resource with the
  platform's factory, and asks it to decode or encode.

## The low-level operations

**Each one does a basic piece of work with what it is given.** It doesn't know what a caller wants to do with the
result, or which file system asked for it.

**They are divided by platform.** The diagram shows what each platform offers. When Node.js and a browser need
different code for an operation, each has its own. Otherwise the code is written once, and both use it, such as for
fetching a URL.

**Encoding and compressing belong here too.** How fast they are depends on how each platform does them.

**The platform context is the boundary, not a layer.** It does no work. It holds what the virtual file system can ask
of a platform, so that one platform can take the place of another.
