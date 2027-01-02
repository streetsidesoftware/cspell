# Layers in `cspell-io`

## What

Describe the architecture of `cspell-io` as layers, and arrange its source so that each file shows which layer it
belongs to.

- **There are three layers:** the public API, the virtual file system, and the low-level operations.
- **The `CSpellIO` interface is the boundary** between the virtual file system and what a platform does.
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
- The low-level implementation creates file resources that decode themselves, which is the job of a higher layer.

Nothing fails when this happens, because all the tests run in Node.js. But the browser implementation can't be finished,
and people and coding agents who add code have to guess where it goes.

**The work optimizes for clarity:** anyone who opens a file can tell which layer it is in, and what belongs there.

## Terms

- **Layer:** a level of the package. What kind of work is built into the code decides its layer, not what it imports.
- **Low-level operation:** a basic piece of work, such as reading a file, fetching a URL, converting bytes, or
  compressing them.
- **Platform:** Node.js, and the runtimes compatible with it, or a browser.
- **Provider:** gives the virtual file system access to one kind of place where files are, such as the disk or memory.

## Overview

```text
HIGH  ┌─────────────────────────────┬─────────────────────────────┐
      │ Node.js entry point         │ Browser entry point         │
      │                         PUBLIC API                        │
      ├─────────────────────────────┴─────────────────────────────┤
      │                    VIRTUAL FILE SYSTEM                    │
      │ files as callers see them: where they are, how to find    │
      │ them, and which encodings to undo                         │
      └───────────────────────────────────────────────────────────┘
       ═ ═ ═ ═ ═ ═ ═ ═ ═  CSpellIO interface  ═ ═ ═ ═ ═ ═ ═ ═ ═ ═
      ┌─────────────────────────────┬─────────────────────────────┐
      │ Node.js                     │ Browser                     │
      │ read and write files        │                             │
      │ fetch a URL                 │ fetch a URL                 │
      │ base64, hex, decompress     │ base64, hex, decompress     │
      ├─────────────────────────────┴─────────────────────────────┤
      │ Any platform: text encodings, compress                    │
      │                                                           │
LOW   │                    LOW-LEVEL OPERATIONS                   │
      └───────────────────────────────────────────────────────────┘
```

Each layer is built from the operations of the one below it. The further down, the more basic the work is. Blocks next
to each other do the same kind of work in different ways, and are independent of each other.

## The public API

This is what code that uses `cspell-io` imports. There is an entry point for each platform. It connects the virtual file
system to the low-level operations of that platform.

A caller can also pass in its own `CSpellIO`. The entry point
[fills in what it leaves out](dependencies.md#filling-in-what-is-missing).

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
 ═ ═ ═ ═ ═ ═ ═ ═ ═ ═  CSpellIO interface  ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═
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
  the URL, and memory keeps its own. Converting bytes, for a `data:` URL or to decode content, uses the functions of the
  same `CSpellIO`.

## The low-level operations

**Each one does a basic piece of work with what it is given.** It doesn't know what a caller wants to do with the
result, or which file system asked for it.

**They are divided by platform.** The diagram shows what each platform offers. When Node.js and a browser need
different code for an operation, each has its own. Otherwise the code is written once, and both use it, such as for
fetching a URL.

**The `CSpellIO` interface is the boundary, not a layer.** It does no work. It describes what the virtual file system
can ask of a platform, so that one platform can take the place of another.

## Where new code goes

Ask what kind of work the code does:

1. **A basic operation**, such as reading, fetching, or converting bytes? It is low-level. If it needs Node.js or a
   browser, it goes with that platform, and the virtual file system gets to it through the interface. Otherwise, it goes
   with the code for any platform.
2. **Something about files as callers see them?** It goes in the virtual file system:
   - a new kind of place where files are is a provider;
   - making files appear in another place is a redirect;
   - anything that has to work the same for every provider goes in request handling;
   - a convenience for callers that is built from the other operations, such as finding a file, goes in the file system.
3. **Choosing a platform, or connecting the layers?** It goes in an entry point.

Being useful in several places doesn't decide where code goes. The work it does decides that.
