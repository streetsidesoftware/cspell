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

Models are only types. They have no code. The small helpers in `lib`, such as for cleaning a URL, do no platform
work. Every part can use them, and they use only models and each other.

- **A lower layer never uses a higher one.** A low-level operation doesn't know who asked for it, or why.
- **The virtual file system never imports platform code**, directly or through other code. That includes the code that
  both platforms share. It gets to it only through the platform context.
- **Node.js and the browser don't use each other's code.**
- **The code that both platforms share never imports the code of one platform.** It leaves open what depends on the
  platform, and the code of each platform fills that in.
- **Only the public API of the package imports legacy code.** No other code does. Legacy code itself can use any part,
  except that public API.
- **Each folder is a module, and its index is the public API of that folder.** Other folders import from the index.
  Files inside a folder import each other directly, and never the index of a folder that they are in. These folders have
  no index:
  - `lib` collects unrelated helpers. Each one is in a folder with its own index.
  - `platform` would load the code of every platform. Each folder in it has its own index.
  - `legacy` has some code that only runs in Node.js, and some that runs anywhere.
- **There are no circular imports**, neither between files nor between layers.
- **Calls don't go back and forth between layers.** When lower code seems to need something from above, it is either in
  the wrong layer, or that something has to be passed to it.

## The platform context

The virtual file system is given one object to work with. It contains a `CSpellIO`, and the factories of the platform.

```text
caller               can pass in its own CSpellIO
entry point          uses it, or its own, and adds the platform's factories
platform context     a CSpellIO, and the factories
virtual file system  is created with the platform context
```

- **Someone who writes a `CSpellIO` only provides access to files.** They don't have to write what the platform already
  provides, such as decompressing. So `CSpellIO` doesn't get new functions, and existing ones keep working.
- **The entry point chooses the platform.** Which one was imported, the Node.js one or the browser one, decides the
  factories. The virtual file system doesn't know which one it is, and no other code checks where it runs.
- **It happens once, when the virtual file system is created.** No code below that point has to check whether something
  is missing.
- **How a platform does its work is private to it.** The context has factories, not the separate steps, such as
  converting base64.

## File resources

**A file resource that can decode and encode itself is an interface.** The virtual file system and other code know only
that interface. Each platform has a factory that creates one, and how it is made is up to the platform.

**The platforms share most of it.** What doesn't depend on the platform, such as which encodings to undo and in what
order, is in an abstract class. Each platform has its own version of that class, with the conversions that it does
in its own way.

**The public function that creates a file resource depends on the entry point.** It has the same name in both, and uses
the factory of that platform.

**The virtual file system decides when to decode and encode**, and adds what the caller knows about the encodings. The
file resource does the work.

**Reading a file through `CSpellIO` gives a text file resource, as today.** That is for convenience. The content in it
is as it was stored.

## Types

**Models have no code.** They are types and interfaces, so using one never brings in behavior.

**They are divided by where they are used:**

- What the virtual file system and the platform code both use, such as a file reference, is shared.
- What only one of them uses stays there, and isn't available to the rest.

A higher-level type can extend a lower-level one, never the other way round. Two types with the same fields stay
separate when they belong to different layers.
