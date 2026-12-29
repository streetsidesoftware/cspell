# Chained encodings

## What

Finish the encoding and decoding of file resources in `cspell-io`. Today only a part of it is there. With this change,
code that uses the package can turn a file resource into the data it needs, in the format it needs.

**The encoding of a file resource can hold every known step** that was applied to the content, in order. For example, it
can say that content is UTF-8 text that was compressed and then stored as base64.

**The `DecodableTextFileResource` interface gets two methods: `decode` and `encode`.** The interface is the public API.
`CFileResource` implements it, and isn't public itself.

**Other code in `cspell-io` uses the same methods.** For example, the file reader creates the file resource, and calls
`decode` to undo all the steps.

The change stops at `cspell-io`. Code in other packages that packs or unpacks content by hand can move over later.

Encoding and decoding work the same in Node.js, in runtimes compatible with it, such as Deno and Bun, and in a browser.

## Why

The virtual file system is there to read and write any file: a config file, a document to check, a dictionary, or
anything else. In some environments, such as inside VS Code, it is the only way. The host reads and writes the files,
and `cspell-io` doesn't know where they are or how they are stored.

A file resource is what a read gives back, and what one part of the code hands to another. It has to describe its
content well enough that whoever receives it can use it. Today it can't always do that. Content can be UTF-8 text that
was compressed and then turned into base64. A file resource has room for one of those steps, and the others are lost.

Reading mostly works, because a read detects gzip and undoes it. That covers content that is labeled `base64` and holds
compressed text. What doesn't work, or takes extra code:

- **Writing through the virtual file system loses the encoding.** Text in `utf16le` is stored as UTF-8. After a write of
  base64, the reference that comes back doesn't say `base64`, so reading it gives the base64 characters instead of the
  text.
- **Code that uses the package can't apply steps to a file resource.** It writes its own. To undo steps, it has to know
  about a separate function. Some code does that by hand too: the config loader in `cspell-lib` undoes base64 itself.
- **The rules are spread out.** There are special rules for combining, replacing, or dropping an encoding, and a read
  through the virtual file system can decode twice.

## Terms

- **Content:** a string or bytes. When a string has a text encoding on top of its stack, that says which bytes the
  string stands for. A decoded string has no encoding.
- **Encoding:** the steps that were applied to the content. A step is a text encoding or a container.
- **Text encoding:** how text was turned into bytes, such as `utf8` or `utf16le`.
- **Container:** a format that holds binary data, such as `base64`, `hex`, or `gzip`. It doesn't say what the data is.
- **Implicit encoding:** an encoding that the content itself shows by its first bytes. There are two: a byte order mark,
  which shows a text encoding such as `utf16le`, and the bytes that every gzip file starts with.
- **Host:** what reads and stores the files for `cspell-io`, such as VS Code, Node.js, or a server.

## Overview

An encoding is a stack of steps, like the list of encodings in an HTTP response. Each step is added in the order it was
applied. Whoever receives the content undoes them in reverse order.

```text
utf8, gzip, base64
```

This is UTF-8 text that was compressed, and then turned into base64. Decoding starts with `base64`. A stack is written
as one string, with commas between the steps. One step is written as it is today, such as `utf8`.

An encoding says what still has to be undone to get the string or the data. When nothing is left to undo, there is no
encoding. It isn't a request to convert the content.

Everything works on the content and its stack. For an encoding `x`:

| Operation   | What it does                                                                                  |
| ----------- | --------------------------------------------------------------------------------------------- |
| `encode(x)` | Applies `x` to the content, and adds it on top.                                               |
| `decode()`  | Undoes all the steps, from the top down. The result is a string or data, without an encoding. |
| `decode(x)` | Adds `x` at the bottom, because the caller knows what is inside, and then does the same.      |
| Read        | Gets the content from the host, adds what the caller knows at the bottom, and decodes it.     |
| Write       | Turns the content into bytes for the host. The reference that it gives back has the stack.    |

The parts:

- [The stack](#the-stack)
- [Implicit encodings](#implicit-encodings)
- [Encoding and decoding](#encoding-and-decoding)
- [Reading](#reading)
- [Decompressing](#decompressing)
- [Writing](#writing)

## The stack

**An encoding holds only what is known.** A step that nobody knows is left out, not filled in with a default. For
example, the text encoding of a dictionary file is often unknown.

**An encoding is taken as it is given, unless the content shows something else.** Someone who names one gives us
information that we might not have otherwise. The content can show something else, for example with a byte order mark
for another text encoding. Malformed data isn't supported.

**Every container counts.** Base64 applied twice isn't the same as base64 applied once.

**A container can be any step.** It holds whatever is below it.

**A text encoding can only be a step where the content is text:**

- as the first step;
- directly on top of `base64`, `base64url`, or `hex`, because they give characters. For example, `base64, utf16le` is
  base64 that is stored as UTF-16;
- directly on top of another text encoding.

It can't be directly on top of `gzip`, because gzip gives bytes, not text.

**The type of a stack checks the common cases, not everything.** It checks the names to a reasonable depth. After that,
any string is allowed. It isn't there to protect people from every wrong encoding.

**Text encodings directly on top of each other count as one.** The text is the same, and the last one says which form it
is in now. With a container between them, both count. In `utf16le, base64, utf8`, the last step is for the base64
characters.

## Implicit encodings

**The encoding normally names the implicit ones too.** Content that is stored correctly has `gzip` and `utf16le` in its
encoding. The implicit encoding then confirms the named one. They are the same step, not two.

**An implicit encoding that was left out still counts.** It is stored in the content, and decoding uses it.

**A byte order mark overrides the text encoding that was named.** The content shows which one it is.

For example, text is written in UTF-16 with a byte order mark, compressed, and turned into base64. Its encoding should
be `utf16le, gzip, base64`, but most likely it only says `base64`. Decoding gives the same string for both.

How many layers of gzip decoding undoes is described in [Decompressing](#decompressing).

## Encoding and decoding

**Encoding and decoding never change the file resource they are called on.** The encoding of the result matches its
content, and there is none when nothing is left to undo. The result can be passed on to other code. The same interface
is used for decoded and for encoded content.

**There are three ways to decode.** They undo the same stack, by the same rules. They differ in what they can do, and in
what they give back:

| Method       | Asynchronous | Can decompress | Gives back                            |
| ------------ | ------------ | -------------- | ------------------------------------- |
| `decode()`   | yes          | yes            | a file resource with a string or data |
| `getText()`  | no           | no             | a string                              |
| `getBytes()` | yes          | yes            | bytes                                 |

**`decode` goes all the way.** It undoes every step in the encoding. The content of the result is then one of two
things, and neither has an encoding:

- a string, when the last step to undo is a text encoding, named or shown by a byte order mark, or when it already was a
  string without an encoding;
- data, in every other case. What the data is isn't known.

**A string doesn't keep the encoding it had.** That would say what the content used to be, not what it is. Code that
stores the string again says how to store it. Code that needs to know how a file was stored looks at the original file
resource.

**With an encoding, `decode` can go further.** The caller can know more than the file resource does. For example, the
result is a string, and the caller knows that it is base64. `decode('base64')` then decodes it.

**`decode` can be called again on its result.** The caller can pass an encoding that it knows now. Without one, there is
normally nothing left to do, and the call returns the file resource that is already decoded.

**`cspell-io` covers the usual cases.** It doesn't try to anticipate every way that content can be packed. Code that has
unusual content is responsible for decoding it further.

**Decompressing is part of decoding.** Code that has a file resource with compressed content decodes it, wherever the
resource came from.

**`decode` doesn't guess that content is text.** It can be binary data, such as a compiled dictionary. It is text only
when a named step or a byte order mark says so.

**`getText()` always ends with a string.** Code that calls it says that the content is text. If the stack doesn't name
the text encoding, the caller can. `getText('utf16le')` on content that is labeled `base64` undoes the base64, and reads
the result as UTF-16. If nobody names it, and there is no byte order mark, it is UTF-8.

**Null bytes show that text isn't UTF-8.** When nobody names the text encoding, and `getText()` finds null bytes where
UTF-16 has them, it reads the bytes as UTF-16. Word lists made on Windows can be UTF-16 without a byte order mark.

**Code gets what it asks for.** Reading bytes as text gives a string, also when the bytes aren't text. For example,
`getText()` on content that is still compressed gives a meaningless string, the same as reading a gzip file as UTF-8
with any other file API. `cspell-io` doesn't check for that, and doesn't guess what the caller meant.

**`getBytes()` always ends with bytes.** It undoes the containers, and stops there. Text stays in its text encoding. If
what is left is a string, it is turned into bytes with the text encoding on its stack, or else the one that the caller
names, or else UTF-8.

**Callers can encode as well as decode.** Otherwise each caller writes its own version.

**`encode` and `decode` are asynchronous.** A browser can only compress and decompress asynchronously.

**Both take several steps in one call**, such as `encode('utf8, gzip, base64')`. Separate calls can't be written as one
chain, because they are asynchronous.

**None of this depends on the host.** It works the same with any of them.

## Reading

**Most code only wants the text or the data.** It doesn't care how the file was stored.

**`getText()` has to stay synchronous.** Code that uses it can't wait. It can't decompress, so that has to be done
before that code gets the file resource.

**So a read decodes by default.** The host only gives the content. `cspell-io` decodes it, waits for the result, and
gives back that new file resource. `getText()` then gives the text, and `getBytes()` the data. The read has no decoding
rules of its own.

**The `decode` option can disable that.** With `decode: false`, the read gives back the original file resource, with
nothing undone. Its encoding holds what the caller and the host know, so calling `decode()` on it gives the same result
as a read that decodes.

**The caller and the host each know a part of the encoding.** The caller knows what the content is. The host can know
what was done to it on the way. The host's steps go on top of the caller's. A host may know nothing, and give back only
bytes.

**The host isn't given the caller's part.** It can come from a third party. If it were given the encoding, nobody could
tell whether it had been applied or ignored.

## Decompressing

**Compression is a step like any other.** It has no option of its own.

**Compression that can't be detected has to be named.** If the content turns out not to be in that format, it is an
error. Gzip can be detected, so this doesn't apply to it.

**Decoding undoes one layer of implicit gzip in each of two places:**

- around the whole content, also when there is no encoding at all;
- after a container such as `base64` or `hex`, before the next step that is named.

For example, content that is labeled `utf8, base64` can hold gzip inside the base64. Decoding undoes the base64, finds
the gzip, undoes it, and continues with `utf8`.

Data that was compressed three times, with no encoding given, takes three calls.

## Writing

**`cspell-io` turns the content into bytes, and the host stores them.** The host isn't told the encoding. Only one side
is responsible for encoding the content. A host isn't expected to understand a stack of encodings.

**Content is stored in the form its encoding describes.** Text in `utf16le` is stored as UTF-16. The characters of a
base64 string are stored as those characters. A string without an encoding is stored as UTF-8.

**A write gives back a reference that holds what is needed to read the file.** Stored bytes don't say how they are
encoded, so that information would be lost. `cspell-io` puts the caller's encoding in the reference, because the host
isn't told it.
