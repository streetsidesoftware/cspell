# Layers in `cspell-io`

## What

Divide `cspell-io` into layers with one direction of dependency, and arrange its source so that each file shows which
layer it belongs to.

- **The layers are:** the entry points, the virtual file system, the implementations of `CSpellIO`, the `CSpellIO`
  interface, and the shared essentials.
- **The virtual file system depends only on the `CSpellIO` interface**, never on an implementation.
- **The package gets two entry points**, one for Node.js and one for the browser.

The change stops at `cspell-io`. Code that uses the package from Node.js keeps working as it does today.

## Why

`CSpellIO` was added so that `cspell-io` could run in both Node.js and a browser. The interface exists to inject the
low-level parts. Code asks the interface for what it needs, and the implementation behind it does the work.

That purpose isn't written down in the repository, and the source doesn't show it. Its folders are named for kinds of
things, such as models, requests, and common code. They don't say what a file may depend on. So code ended up in the
wrong layer one reasonable step at a time:

- Common code imports Node.js modules. It was meant to be the part that runs anywhere.
- The virtual file system can only be loaded together with the Node.js implementation.
- The low-level implementation creates file resources that decode themselves, which is the job of a higher layer.

Nothing fails when this happens, because all the tests run in Node.js. But the browser implementation can't be finished,
and people and coding agents who add code have to guess where it goes.

**The work optimizes for clarity:** anyone who opens a file can tell which layer it is in, and what it may use.

## Terms

- **Layer:** a part of the package with its own purpose, and a rule for what it may import.
- **Interface:** the `CSpellIO` interface, with the types that exist only for its methods.
- **Implementation:** code that does what the interface describes, for one platform.
- **Platform:** Node.js, and the runtimes compatible with it, or a browser.
- **Essential:** something basic that has almost no dependencies, such as a file reference.

## Overview

```text
entry points             choose the implementation, and fill in what is missing

virtual file system      implementations
        \                      /
         \                    /
          CSpellIO interface

               shared            used by all of the above
```

| Layer               | What it is for                                                           | What it may import          |
| ------------------- | ------------------------------------------------------------------------ | --------------------------- |
| Entry points        | Connect the virtual file system to an implementation                     | Every layer                 |
| Virtual file system | Files as callers see them, with decoding and encoding                    | The interface and shared    |
| Implementations     | Reading and storing content, and other work that depends on the platform | The interface and shared    |
| Interface           | What the virtual file system can ask for                                 | Shared                      |
| Shared              | The essentials                                                           | None of the layers above it |

Three rules hold everywhere:

- **A lower layer never calls a higher one.** Lower layers hold the essentials, and have the fewest dependencies.
- **There are no circular imports**, neither between files nor between layers.
- **Calls don't go back and forth between layers.** When lower code seems to need something from above, it is either in
  the wrong layer, or that something has to be passed to it.

## The interface and the implementations

**They are separate layers, and both are low-level.** `CSpellIO` reads and stores what it is given. It doesn't decode
files, and doesn't know what a caller wants to do with the content.

**Not agreed yet: what reading a file through `CSpellIO` returns.** Today, the result can decode its own content, and it
is part of the public API. That conflicts with the rule above, and removing it would break code that uses it. Until this
is settled, leave what it returns as it is.

**The virtual file system has access to the interface only.** It works with any `CSpellIO` that it is given, including
one that someone else wrote. If it could import an implementation, it would depend on a platform, and the interface
would lose its purpose.

**That includes indirect access.** Code that the virtual file system uses can't import a Node.js module either.

**What an implementation is built from is private to it.** No other layer uses its request handlers, or how it fetches
a URL.

## The entry points

**The entry point chooses the platform, and the virtual file system doesn't know which one it is.** Which entry point
was imported, the Node.js one or the browser one, decides the implementation. No other code checks where it runs.

**It fills in what the caller leaves out.** Some functions depend on the platform without being file access, such as
decompressing, and decoding base64. They are part of `CSpellIO` too, because its purpose is to inject the low-level
parts. Then there is one thing to pass down, not two.

```text
caller's CSpellIO       may leave those functions out
entry point             fills in the missing ones, for its platform
virtual file system     requires all of them
```

- **The public type is less strict than the internal one.** In the public API, these functions are optional, so a
  `CSpellIO` that someone already wrote keeps working. The virtual file system is created with a complete one.
- **It happens once, when the virtual file system is created.** No code below that point has to check whether a function
  is there.
- **The platform decides what is filled in.** An incomplete `CSpellIO` that is used with the Node.js entry point gets
  the Node.js functions.
- **Without a `CSpellIO`, the entry point uses its own.**

## The virtual file system

**This is the layer that decodes and encodes.** See
[Encode and decode file resources](../chained-encodings/README.md). A file resource that can decode itself belongs here,
not in the layers below.

For content from any source, it uses the functions of the `CSpellIO` that it was given. An in-memory file is
decompressed the same way as a file on disk.

## The shared essentials

**Shared code runs on any platform, and has almost no dependencies.** It can hold a general version of something that a
platform does faster, as the one to use where a platform has nothing better.

**Being useful in several places isn't enough to be shared.** That is how the common code became a mix of layers. Code
belongs in the layer whose purpose it serves.

## Models

**Models don't have a layer of their own.** They are divided by layer, like other code:

- A type that exists only for the methods of `CSpellIO`, such as its read options, belongs to the interface.
- A type that only the virtual file system uses, such as a file resource that can decode itself, belongs there.
- A basic type that both are built from, such as a file reference, is shared.

The dependency rules apply to types too. A higher-level type can extend a lower-level one, never the other way round.

Two types with the same fields can still have different purposes. They stay separate types when they belong to different
layers.

## Where new code goes

Ask these in order, and stop at the first yes:

1. Does it choose a platform, or connect layers? It goes in an entry point.
2. Does it need a platform, such as a Node.js module? It goes in that platform's implementation. When another layer
   needs it, it is reached through the interface.
3. Is it about what callers do with files, such as decoding, finding, or redirecting them? It goes in the virtual file
   system.
4. Does it describe what an implementation must be able to do? It goes in the interface.
5. Is it an essential that several layers are built from? It is shared.
