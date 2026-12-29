# Chained encodings: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design is being discussed. Nothing is built.
- The mechanics are in the design. What is left are the open questions below.

## To do

- [ ] Settle how a stack is written.
- [ ] Fix UTF-16 text that is stored as UTF-8 when it's written through the virtual file system.
- [ ] Make base64, hex, and compressing work in a browser. They use `node:buffer` and `node:zlib` today.
- [ ] Build the design.

## Open questions

- How is a stack written: as one string, or as a list? The `encoding` property is public. With one string, `utf8` stays
  valid. A list changes the type, and code that uses the property has to change.
- Where does a host name a step it added: in the reference that a write gives back, or when the file is read? If it did
  both, the step would count twice. No host in cspell needs it: gzip is detected.
- How are encodings handled when a `data:` URL is written? Nothing in cspell writes one with an encoding.

## Ideas

Not agreed.

- A stack is written as one string, separated by commas.
- `isCompressed()` tells whether the content is compressed, so callers don't need to know which encodings compress.

## Working choices

- A read gives back a `DecodableTextFileResource`, so its result has `decode` and `encode`. `TextFileResource` stays as it
  is.
- `decodeFileResource` is exported from the package, so it stays. It calls `decode`.
- A read and `decode` take the same `decompress` option. The read passes it on.
- Applying a container to a string that has no text encoding first turns the string into UTF-8. The result's encoding
  then has `utf8`, because at that point it is known.
- With `decompress: false`, decoding stops when it reaches compressed content, named or not. It still undoes the steps
  before that, such as `base64`.
- A named `gzip` is skipped when the content isn't gzip, because `fetch` may have decompressed the content already.
- When a read gets an encoding in its options and one in the file reference, the one in the options replaces the other,
  as today. Nothing in cspell passes both.
- The `charset` that a server sends isn't used, as today.
- A write to a file whose name ends in `.gz` still compresses the content, unless it already is compressed, as today.

## Decisions

None yet.

## Notes

### Today's behavior that the design has to account for

- Decoding undoes up to two layers of gzip in a row. That came with [#9931], which isn't released. A comment in the code
  says that some files are compressed twice, but no such file was found in the repo or in the installed dictionaries.
  The design changes it to one layer for each call, so there is one clear rule for when gzip is implied.
- `CFileResource` already is a decodable text file resource, but it has no `decode` or `encode`. A separate function
  decodes, and both read paths call it. `getText` and `getBytes` each undo some of the steps themselves.
- A read through the virtual file system with the default provider decodes twice: once in `CSpellIO`, and once in the
  virtual file system. With the design, it decodes once.
- A write to a file whose name ends in `.gz` compresses the content, unless it already is compressed.
- A read doesn't tell the encoding that a byte order mark shows, when none was named. The design changes that.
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
