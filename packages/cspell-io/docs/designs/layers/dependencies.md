# Dependencies in `cspell-io`

What each part of `cspell-io` may depend on. The parts are described in [Layers](README.md).

**This is a proposal.** It still has to be discussed as a whole, apart from the layers.

## Overview

```text
entry point, one per platform
   │
   ├──────────────►  virtual file system
   │                    │
   │                    ├──►  CSpellIO interface
   │                    │            ▲
   └──►  code for one platform ──────┘
                        │
                        ▼
         code for any platform, and basic types
```

The interface and the virtual file system use the code for any platform and the basic types too.

- **A lower layer never uses a higher one.** A low-level operation doesn't know who asked for it, or why.
- **The virtual file system never imports the code of a platform**, directly or through other code. It gets to it only
  through the `CSpellIO` interface.
- **Node.js and the browser don't use each other's code.**
- **There are no circular imports**, neither between files nor between layers.
- **Calls don't go back and forth between layers.** When lower code seems to need something from above, it is either in
  the wrong layer, or that something has to be passed to it.

## The interface

**Its purpose is to inject the low-level code.** The virtual file system works with any `CSpellIO` that it is given,
including one that someone else wrote.

**How a platform does its work is private to it.** No other code uses its request handlers, or how it fetches a URL.

**Not agreed yet: what reading a file through `CSpellIO` returns.** Today, the result can decode its own content, and it
is part of the public API. Choosing what to decode is the work of the virtual file system, and removing it from the
result would break code that uses it. Until this is settled, leave what it returns as it is.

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

**Basic types**, such as a file reference, can be used by any layer, and use none of the layers.

**Models don't have a place of their own.** A type belongs with the work it describes:

- A type that exists only for the methods of `CSpellIO`, such as its read options, belongs to the interface.
- A file resource that can decode itself belongs to the virtual file system.
- A type that several layers are built from is a basic type.

A higher-level type can extend a lower-level one, never the other way round. Two types with the same fields stay
separate when they belong to different layers.
