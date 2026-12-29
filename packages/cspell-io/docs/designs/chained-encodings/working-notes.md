# Encode and decode file resources: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design is being discussed. Nothing is built.
- The mechanics are in the design. What is left are the open questions below.

## To do

- [ ] Fix UTF-16 text that is stored as UTF-8 when it's written through the virtual file system.
- [ ] Make base64, hex, and compressing work in a browser. They use `node:buffer` and `node:zlib` today.
- [ ] Build the design.
- [ ] Update the description of [#9931] if the design is built before the next release. It is used in the release notes.
      What it says about `getText()`, the encoding after a read, the encoding that `getBytes()` uses, and gzip inside
      base64 is different in the design.

## Open questions

- Where does a host name a step it added: in the reference that a write gives back, or when the file is read? If it did
  both, the step would count twice. No host in cspell needs it: gzip is detected.
- How are encodings handled when a `data:` URL is written? Nothing in cspell writes one with an encoding.
- What does the encoding hold after a read with `decode: false`: only what the host said, or also what the caller gave?
  Joined into one encoding, the leading edge between the two is lost. A later `decode()` then doesn't find gzip there,
  so it can give a different result than a read that decodes.
- Do null bytes also mean UTF-16 when base64 or hex characters are read, and there is no byte order mark? Today they do.

## Ideas for later

- An option for `decode` that says how many steps to undo. For example, one step undoes the base64 in `gzip, base64`,
  and keeps the gzip.
- `isCompressed()`, to tell whether the content is compressed. It isn't needed now, because `decode` undoes compression
  like any other step.
- Look for null bytes past the first two bytes. In a word list, every line break has one in UTF-16, in any language.

## Working choices

- `getBytes()` uses `decode`. Its doc comment changes, because a string is always given as UTF-8. It gives the same
  bytes before and after a file resource is decoded, except when the result is gzip data. `getBytes()` on that undoes
  the gzip.
- The type of a stack checks the names of the first three steps, but not their order. TypeScript gives up on a type that
  lists every possible stack of seven steps.
- The code already calls containers binary encodings. Those names stay.
- A read gives back a `DecodableTextFileResource`, so its result has `decode` and `encode`. `TextFileResource` gets no
  new methods. The doc comment of its `getText()` changes, because the encoding of the file resource isn't used.
- `decodeFileResource` is exported from the package, so it stays. It calls `decode`.
- Applying a container to a string that has no text encoding first turns the string into UTF-8. The result's encoding
  then has `utf8`, because at that point it is known.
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
  The design changes it to one layer at each leading edge, so there is one clear rule for when gzip is implied.
- Decoding also undoes gzip inside base64 or hex when only `base64` or `hex` is named. That came with [#9931] too. In
  v10.7.0, `getBytes()` gave the compressed data for such a string. The design gives back the compressed data. Nothing
  in cspell depends on it: the config loader undoes the base64 of a bundled dictionary before it stores it, and the
  base64 of a `data:` URL is undone before its content is decoded.
- `CFileResource` already is a decodable text file resource, but it has no `decode` or `encode`. A separate function
  decodes, and both read paths call it. `getText` and `getBytes` each undo some of the steps themselves.
- A read keeps the text encoding that was named, and gives back bytes. `decodeFileResource` does the same. With the
  design, both give a string without an encoding. The bytes exactly as they are stored then come from the `content` of a
  read with `decode: false`. Nothing in cspell outside `cspell-io` uses the encoding of a read result.
- `getBytes()` undoes containers, but leaves text in its text encoding. With the design, that stays the same when no
  text encoding is named. When one is named, the content becomes a string, so UTF-16 text comes back as UTF-8, and a
  byte order mark isn't part of the bytes anymore.
- `getText()` undoes base64, and fails on compressed content. Both came with [#9931], which isn't released. In v10.7.0,
  it gave a string as it was, and used the encoding of the file resource for bytes when the caller named none. It also
  decompressed bytes. The design goes back to giving a string as it is, but doesn't use the encoding of the file
  resource, and doesn't decompress.
- When no text encoding is named and there is no byte order mark, `getText()` looks for a null byte in the first two
  bytes to recognize UTF-16. The design keeps that.
- A read through the virtual file system with the default provider decodes twice: once in `CSpellIO`, and once in the
  virtual file system. With the design, it decodes once.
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

### The `decode` option

It replaces a `decompress` option. That one was part of the pull request that made reads decompress ([#9931]), first
disabled by default, then enabled, and was removed before the merge. An option for one step made compression a special
case. It also needed a rule for compressed content inside base64.

[#9931]: https://github.com/streetsidesoftware/cspell/pull/9931
