# Chained encodings: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design is being discussed. Nothing is built.
- The next part to work out is how many layers of gzip can be implied.

## To do

- [ ] Agree on how many layers of gzip can be implied.
- [ ] Agree on what the work optimizes for, and write it in the design.
- [ ] Go through the open questions that matter for the shape.
- [ ] Fix UTF-16 text that is stored as UTF-8 when it's written through the virtual file system.
- [ ] Build the design.

## Open questions

- How many layers of gzip can be implied? See the proposal under Ideas.
- What does `decompress: false` do when `gzip` is named, or when it's inside base64?
- How does an encoding in the read options combine with one in the file reference?
- Where does a host name a step it added: in the reference, or when the file is read? If it did both, the step would
  count twice.
- How are encodings handled in a `data:` URL?
- Is the `charset` that a server sends used?
- What happens when `gzip` is named, but the content isn't gzip? The earlier choice was to skip the step, because
  `fetch` may have decompressed the content already. It's open again, together with when gzip is implied.
- How does a caller say how far to decode, and how far does decoding go when the caller doesn't say?
- What does decoding do when no step is named? It doesn't turn the content into text. What it does with gzip is open.
- What are the public names and types, and how is a stack written: as one string, or as a list?

## Ideas

Not agreed.

- There is one kind of file resource, a decodable one. It has an asynchronous decode method that gives back another
  decodable one, decoded as many steps as the caller chose. Its encoding tells which steps are left. Separate types for
  decoded and decodable were considered: internally they are the same object, and only the state differs.
- One layer of gzip can be implied in each of the two places. A second one has to be named.
- A stack is written as one string, separated by commas.
- `decode(x)` means "decode using x". A call without an encoding uses the one the file resource has.
- `isCompressed()` tells whether the content is compressed, so callers don't need to know which encodings compress.

## Working choices

None yet.

## Decisions

None yet.

## Notes

### Today's behavior that the design has to account for

- Decoding undoes up to two layers of gzip in a row. The limit wasn't a design choice. No file compressed twice was
  found in the repo or in the installed dictionaries.
- A read through the virtual file system with the default provider decodes twice: once in `CSpellIO`, and once in the
  virtual file system.
- A write to a file whose name ends in `.gz` compresses the content, unless it already is compressed.
- A string labeled `base64` is written in two ways. `CSpellIO` writes the bytes it stands for. The virtual file system
  writes the characters. Both drop the label. The design changes that.
- The virtual file system passes the content and its encoding to a registered provider as they are. The default provider
  drops the encoding. The design changes both.
- Compressing uses `node:zlib`. There is no browser version of it yet.

### Where it comes up

- The dictionary bundler plugin stores dictionaries as base64, sometimes compressed. The config loader in `cspell-lib`
  undoes the base64 by hand.
- UTF-16 files are more common on Windows. Most have a byte order mark. `cspell-lib` reads dictionaries without naming
  an encoding, because it doesn't know it.

### The `decompress` option

It was part of the pull request that made reads decompress ([#9931]), first disabled by default, then enabled. It was
removed before the merge, and is part of this design again. In that version, a read of compressed content in base64
failed with `decompress: false`.

[#9931]: https://github.com/streetsidesoftware/cspell/pull/9931
