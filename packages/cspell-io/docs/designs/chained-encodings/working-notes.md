# Encode and decode file resources: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- The design is ready to build from. One builder session builds all of it, one pull request at a time.
- The first step is in review: [#9956]. It still has to change: a text encoding that is named is always used, and UTF-16
  is recognized only where gzip is. The second step builds on its code, and starts once it is merged.
- It's best not to release between the steps. Until the last one is in, a chain or `gzip` is reported as an unsupported
  encoding by `getText()`, `getBytes()`, `decodeFileResource`, reading, and writing. So they can't use every result of
  `encode`.
- The open questions below are about cases that cspell doesn't have. They don't hold up the build.

## To do

- [ ] Make base64 and hex work in a browser. They use `node:buffer` today.
- [ ] Test compressing in a browser. It is written to work there, but `encode` can't be loaded in a browser until base64
      and hex work there.
- [ ] Build the design, in small pull requests, one at a time:
  - [ ] The type of a chain, `decode`, and `encode`. Nothing uses the two methods yet. In review: [#9956].
  - [ ] `getBytes()`, which uses `decode`.
  - [ ] Reading and writing, through the virtual file system and with `CSpellIO`. A read uses `decode`, has the `decode`
        option, and decodes once. `decodeFileResource` calls `decode`. A write uses `encode`, and the host gets only
        bytes. `CSpellIO` stops decoding a string labeled `base64` or `hex` when it writes one. These belong together: a
        read has to understand the reference that a write gives back. A host that still has the encoding would give it
        back, and `decode` would decode it twice. First decide whether a write to a file whose name ends in `.gz` may
        fail where `CompressionStream` is missing. It works there today.
  - [ ] Together with reading: `cspell-gitignore` stops naming `utf8` when it reads `.gitignore` and `.gitmodules`. It
        doesn't know their encoding. A UTF-16 `.gitignore` with a byte order mark works today, and keeps working.
  - [ ] `getText()`. It comes after reading, because today it needs the text encoding that a read leaves on the file
        resource.
- [ ] Update the description of [#9931] if the design is built before the next release. It is used in the release notes.
      What it says about `getText()`, the encoding after a read, the encoding that `getBytes()` uses, gzip inside
      base64, and a byte order mark that is used instead of a named encoding is different in the design.

## Open questions

- Where does a host name an encoding it added: in the reference that a write gives back, or when the file is read? If it
  did both, the encoding would count twice. No host in cspell needs it: gzip is detected.
- How are encodings handled when a `data:` URL is written? Nothing in cspell writes one with an encoding.

## Ideas for later

- An option for `decode` that says how many decoding steps to take. For example, one step in `gzip, base64` decodes the
  base64, and keeps the gzip.
- `isCompressed()`, to tell whether the content is compressed. It isn't needed now, because `decode` handles compression
  like any other encoding.
- Look for null bytes past the first two bytes. In a word list, every line break has one in UTF-16, in any language.

## Working choices

- `getBytes()` uses `decode`. Its doc comment changes, because a string is always given as UTF-8. It gives the same
  bytes before and after a file resource is decoded, except when the result is gzip data. `getBytes()` on that decodes
  the gzip.
- The type of a chain is `EncodingChain`, and the package exports it. The `encoding` of a file reference and of a file
  resource has this type. TypeScript code that assigns such an encoding to a `BufferEncoding` no longer compiles.
- The type checks the first two names, but not their order. With three names, TypeScript fails on common code, such as
  `encoding ?? file.encoding`, because the type is too complex.
- When bytes already are in the text encoding that `encode` is asked for, they are preserved. So `encode('utf16le')`
  adds no byte order mark to UTF-16 bytes that are labeled `utf16le`. Only the names are compared, not the content.
- The code already calls containers binary encodings. Those names stay.
- A read gives back a `DecodableTextFileResource`, so its result has `decode` and `encode`. `TextFileResource` gets no
  new methods. The doc comments of `getText()` change in both, because the encoding of the file resource isn't used, and
  compressed content is given as base64.
- `decodeFileResource` is exported from the package, so it stays. It calls `decode`.
- With an encoding, `encode` gives what the last encoding gives: a string for `base64`, `base64url`, and `hex`, and
  bytes for `gzip` and text encodings.
- A string that becomes UTF-16 gets a byte order mark, as today. That is so in `encode` and in a write.
- The space after a comma in a chain is optional. A name that isn't known is an error, as today.
- A string isn't gzip, so decoding `gzip` skips it.
- Gzip is the only compression in `cspell-io`, and no other is planned. What the design says about other compression is
  for when one is added.
- When a read gets an encoding in its options and one in the file reference, the one in the options replaces the other,
  as today. Nothing in cspell passes both.
- The `charset` that a server sends isn't used, as today.
- A write to a file whose name ends in `.gz` still compresses the content, unless it already is compressed, as today.

## Decisions

- Compressing has one version for Node.js and browsers. It uses `CompressionStream`. Where that is missing, `encode`
  with `gzip` fails, and nothing is built for it.
- A text encoding that is named is used, and never checked against the content. Released versions check it, because
  `cspell-lib` named `utf8` by default, also when nobody knew the encoding. That default was removed in [#9931]. Two
  reads in `cspell-gitignore` still name it without knowing, see the to-do list. `cspell-lib` also names it to read
  git's own worktree files, which is right. Code outside this repo that names `utf8` for UTF-16 text gets garbled text.

## Notes

### Today's behavior that the design has to account for

- Decoding handles up to two layers of gzip in a row. That came with [#9931], which isn't released. A comment in the
  code says that some files are compressed twice, but no such file was found in the repo or in the installed
  dictionaries. The design changes it to one layer at the end of each chain, so there is one clear rule for when gzip is
  implied.
- Decoding also handles gzip inside base64 or hex when only `base64` or `hex` is named. That came with [#9931] too. In
  v10.7.0, `getBytes()` gave the compressed data for such a string. The design gives back the compressed data. Nothing
  in cspell depends on it: the config loader decodes the base64 of a bundled dictionary before it stores it, and the
  base64 of a `data:` URL is decoded before its content gets to `decodeFileResource`.
- `CFileResource` already is a decodable text file resource, but it has no `decode` or `encode`. A separate function
  decodes, and both read paths call it. `getText` and `getBytes` each decode some of the encodings themselves.
- A read keeps the text encoding that was named, and gives back bytes. `decodeFileResource` does the same. With the
  design, both give a string without an encoding. The bytes exactly as they are stored then come from the `content` of a
  read with `decode: false`. Nothing in cspell outside `cspell-io` uses the encoding of a read result.
- `getBytes()` decodes containers, but leaves text in its text encoding. With the design, that stays the same when no
  text encoding is named. When one is named, the content becomes a string, so UTF-16 text comes back as UTF-8, and a
  byte order mark isn't part of the bytes anymore.
- `getText()` decodes base64, and fails on compressed content. Both came with [#9931], which isn't released. In v10.7.0,
  it gave a string as it was, and used the encoding of the file resource for bytes when the caller named none. It also
  decompressed bytes. The design goes back to giving a string as it is, but doesn't use the encoding of the file
  resource, and gives compressed bytes as base64.
- When no text encoding is named and there is no byte order mark, `getText()` looks for a null byte in the first two
  bytes to recognize UTF-16. The design keeps that. v10.7.0 also did it when an encoding was named.
- A byte order mark overrides the text encoding that is named. With the design, it doesn't.
- A read through the virtual file system with the default provider decodes twice: once in `CSpellIO`, and once in the
  virtual file system. With the design, it decodes once.
- A write to a file whose name ends in `.gz` compresses the content, unless it already is compressed.
- A string labeled `base64` is written in two ways. `CSpellIO` writes the bytes it stands for. The virtual file system
  writes the characters. Both drop the label. The design changes that.
- A string labeled `utf16le` or `utf16be` is also written in two ways. `CSpellIO` writes it as UTF-16. The virtual file
  system writes it as UTF-8. With the design, both write it as UTF-16. Nothing in cspell writes such a string.
- The virtual file system passes the content and its encoding to a registered provider as they are. The default provider
  drops the encoding. The design changes both.
- Compressing for a write to a file whose name ends in `.gz` uses `node:zlib`. With the design, it uses `encode`.

### Edge cases

- Bun has `CompressionStream` since 1.3.3. In older versions, compressing with `encode` fails. A write to a file whose
  name ends in `.gz` works there today, and will fail once writing uses `encode`.

### Where it comes up

- The dictionary bundler plugin stores dictionaries as base64, sometimes compressed. The config loader in `cspell-lib`
  decodes the base64 by hand.
- UTF-16 files are more common on Windows. Most have a byte order mark. `cspell-lib` reads dictionaries without naming
  an encoding, because it doesn't know it.

### The `decode` option

It replaces a `decompress` option. That one was part of the pull request that made reads decompress ([#9931]), first
disabled by default, then enabled, and was removed before the merge. An option for one encoding made compression a
special case. It also needed a rule for compressed content inside base64.

[#9931]: https://github.com/streetsidesoftware/cspell/pull/9931
[#9956]: https://github.com/streetsidesoftware/cspell/pull/9956
