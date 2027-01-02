# Dependencies in `cspell-io`

What each part of `cspell-io` may depend on. The parts are described in [Layers](README.md).

**This is a proposal.** It still has to be discussed as a whole, apart from the layers.

## Overview

```text
entry point            →  virtual file system, platform code, models
virtual file system    →  models
platform code          →  models
models                 →  nothing
```

Models are only types. They have no code. Small helpers that do no platform work, such as for cleaning a URL, can be
used by every part, and use only models and each other.

- **A lower layer never uses a higher one.** A low-level operation doesn't know who asked for it, or why.
- **The virtual file system never imports platform code**, directly or through other code. That includes the code that
  both platforms share. It gets to it only through the `CSpellIO` interface.
- **Node.js and the browser don't use each other's code.**
- **There are no circular imports**, neither between files nor between layers.
- **Calls don't go back and forth between layers.** When lower code seems to need something from above, it is either in
  the wrong layer, or that something has to be passed to it.

## The interface

**Its purpose is to inject the low-level code.** The virtual file system works with any `CSpellIO` that it is given,
including one that someone else wrote.

**It is for platform code only.** Types and other things that aren't platform code don't go through it.

**It has to be easy to create one.** So every function that is added to it can be left out. The functions that it has
today stay required, also the few that aren't platform code, such as the ones for URLs.

**How a platform does its work is private to it.** No other code uses its request handlers.

## File resources

**A file resource that can decode itself is given the platform's functions.** It knows which encodings to undo, and in
what order. The virtual file system decides when that happens, and adds what the caller knows. Neither knows how a
platform does it. So it imports no platform code, and isn't part of the virtual file system either.

**Reading a file through `CSpellIO` gives a text file resource, as today.** That is for convenience. The content in it
is as it was stored. The code for a platform creates it with its own functions.

## The entry points

**The entry point chooses the platform, and the virtual file system doesn't know which one it is.** Which entry point
was imported, the Node.js one or the browser one, decides which low-level code is used. No other code checks where it
runs.

### Filling in what is missing

**The entry point fills in what the caller leaves out.** A caller can pass in its own `CSpellIO`. It doesn't have to
have every function, such as the ones for base64 and for decompressing.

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

## Types

**Models have no code.** They are types and interfaces, so using one never brings in behavior.

**They are divided by where they are used:**

- What the virtual file system and the platform code both use, such as a file reference, is shared.
- What only one of them uses stays there, and isn't available to the rest.

A higher-level type can extend a lower-level one, never the other way round. Two types with the same fields stay
separate when they belong to different layers.
