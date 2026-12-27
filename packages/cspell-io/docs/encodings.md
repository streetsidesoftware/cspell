# Chained encodings

How `cspell-io` should treat content that was encoded more than once. This is a design: it holds decisions and their
reasons. It isn't built yet.

## Why

A file can be encoded in several steps. For example, a word list is written in UTF-16, turned into base64, saved as a
UTF-8 text file, and then compressed.

Today, a file has room for only one encoding. When there is more than one, the others get lost along the way.
Reading the content then depends on a guess, and the guess can be wrong.

## A chain is a stack

An encoding is a list of steps, in the order they were applied. The word list above has this encoding:

```text
utf16le, base64, utf8, gzip
bottom                  top
```

- Encoding adds a step at the top.
- Decoding removes steps from the top: first `gzip`, last `utf16le`.
- The top step says which form the content is in now.

A single encoding, such as `utf8`, is a chain with one step.

### Which steps count

- **`base64`, `base64url`, `hex`, and `gzip` always count.** Base64 applied twice is not the same as base64 applied
  once, so `base64, base64` is two steps.
- **Text encodings directly on top of each other count as one.** The text is the same, and the upper one says which form
  it is in now. In `utf16le, utf8`, the text is in UTF-8.
- **Text encodings with another step between them both count.** In `utf16le, base64, utf8`, the `utf8` is for the base64
  characters, and the `utf16le` is for the text inside.

### Labels are taken literally

Someone who names an encoding gives us information that we might not otherwise have. We use it as it is, and don't
second-guess it. It also isn't our job to support malformed data.

There are two exceptions, and in both the content itself tells us more than the label:

- **A byte order mark overrides the text encoding that was named.** It's an encoding that is already stored in the
  content.
- **A named `gzip` is skipped if the content isn't compressed.** See [Compression](#compression).

## Reading

### Who knows what

Two sides can each know a part of the chain:

| Who                       | What they know                 | Example           |
| ------------------------- | ------------------------------ | ----------------- |
| The caller                | what the content is            | `utf16le, base64` |
| The source, like a server | what was done to it on the way | `utf8, gzip`      |

The caller's part is at the bottom, and the source's part goes on top of it. Neither replaces the other. Together they are
the whole chain: `utf16le, base64, utf8, gzip`.

### The source isn't given the caller's part

The code that fetches the content can come from a third party. It returns the content, and names only the steps it knows
about. `cspell-io` puts the two parts together.

If the caller's encoding were passed on, we couldn't tell whether it was applied or ignored. It would also be one more
requirement for everyone who writes such code.

### A read gives back the final result

A read undoes the whole chain, down to the text encoding. The reader doesn't have to handle the steps in between. This is
also how `fetch` works: it undoes the compression a server used, and returns the final content.

### Compression

- **Gzip is detected, even when it isn't named.** Many files are compressed without anything saying so.
- **A named `gzip` is skipped if the content isn't compressed.** `fetch` may have decompressed it already, and the caller
  can't know that.
- **Some kinds of compression can't be detected.** If support for one is added, it is undone only when it is named, and
  content in the wrong format is an error.

## Writing

### What is stored

The label says which form the content is already in. A write doesn't undo any steps. It adds one only when the name of the
file ends in `.gz`: then the content is compressed, unless it already is.

If the content is a string, a write turns its characters into bytes, in the text encoding at the top. If there is none,
it uses UTF-8.

- Text labeled `utf16le` is stored as UTF-16.
- The characters `aGVsbG8=` labeled `base64` are stored as those characters. They are already base64.
- The same characters labeled `base64, utf16le` are stored as UTF-16. What is stored is UTF-16 text that contains
  base64.

### Who does what

1. The caller gives the content and its encoding.
2. `cspell-io` turns the content into bytes. This is the only step that has to understand chains.
3. The file system stores the bytes. It isn't told the encoding.

Only one step is responsible for encoding the content. If the file system were told the encoding too, it would be unclear
who has to apply it. File systems can come from third parties, and they shouldn't all have to support chains.

Today the encoding is passed on, because the code grew out of Node.js file writes, which take an encoding. Those don't
understand chains.

### The reference

A disk stores bytes, not their encoding. That information is lost in the write. So a write returns a reference: the
location of the file, and what is needed to read it. `cspell-io` puts the caller's encoding in the reference, because the
file system isn't told about it.

- The reference can be used right away to read the file, or passed on to someone else who needs to read it.
- The file that was written can be used as the reference too, unless the write creates a new URL, such as a `data:` URL.
- A file system that adds a step of its own, such as compressing what it stores, names only that step, and does so when the
  file is read. It goes on top of the chain, and a read undoes it first.
