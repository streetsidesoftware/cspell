# Encode and decode file resources: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- One builder session builds the design in pull requests from `main`. Each one is a coherent piece, and is correct on
  its own, without temporary code.
- Encoding chains are merged: [#9956].
- [#9971] was the rest in one pull request. It is closed without a merge.
- `CSpellIO` no longer decodes ([#9975]), and a file is decompressed only once ([#9977]).
- File resources understand chains ([#9981]).
- The virtual file system uses chains to read and write ([#9984]). That pull request also added `createFileReference`
  and the public `with`.
- A write no longer compresses by file name ([#10004]).
- Encoding and decoding in Node.js is done. Doing the same in a browser is now part of the work that makes all of
  `cspell-io` run in a browser. This design still says how it has to behave.
- Removing the deprecated functions is left for a later version.

## To do

- [x] Stop compressing by file name ([#10004]). `CSpellIO.writeFile` stores what it is given, for files and `data:`
      URLs.
  - `writeToFile` and the other deprecated functions keep their own check until they are removed.
  - The doc comments don't explain it. Most people don't expect a write to compress, and nobody uses the deprecated
    functions.
  - [x] Check the release notes text of [#9931], [#9981], [#9984], [#9986], and [#9987] against the merged code.
- [ ] As part of the browser work: make base64 and hex work in a browser. They use `node:buffer` today.
- [ ] As part of the browser work: test compressing in a browser. It is written to work there, but `encode` can't be
      loaded in a browser until base64 and hex work there.
- [x] Add encoding chains: the type of a chain, and functions that decode and encode one, with gzip ([#9956]).
- [x] Use them everywhere.
  - [x] `FileReference` gets an optional `encodingChain`, and so do the types that extend it.
        `DecodableTextFileResource` gets `decode` and `encode`. The package exports the type of a chain. Nothing else
        in the types below the virtual file system changes ([#9981]).
  - [x] `getBytes()` and `decodeFileResource` use `decode` ([#9981]).
  - [x] `CSpellIO` stops decoding ([#9975]).
  - [x] `decodeFileResource` decompresses only one layer that isn't named ([#9977]).
  - [x] A read through the virtual file system uses `decode`, has the `decode` option, and accepts a chain ([#9984]).
  - [x] `DecodableTextFileResource` gets `with` ([#9984]).
  - [x] Add `createFileReference`. The virtual file system uses it to read and write ([#9984]).
  - [x] A write through the virtual file system uses `encode`. The host gets only bytes. The reference gets the chain,
        and a read uses it. A write with `CSpellIO` stays as it is ([#9984]).
  - [x] `getText()` doesn't decode, and doesn't use the encoding of the file resource ([#9981]).
  - [x] `cspell-gitignore` stops naming `utf8` when it reads `.gitignore` and `.gitmodules`. It doesn't know their
        encoding. A UTF-16 `.gitignore` with a byte order mark works today, and keeps working ([#9974]).
- [x] Update the descriptions of [#9931] and [#9981] before the next release. Each keeps its original text, and has the
      corrected text for the release notes in the section "Release Information".
  - After [#9975] and [#9981], these parts are different: a read with `CSpellIO`, which includes the error for a damaged
    file, `getText()`, `getBytes()`, gzip inside base64, the encoding after a read, and a text encoding that is named.
  - [#9984] changed more of what it says about a read, and about providers.
  - The descriptions of [#9931], [#9981], and [#9984] are all in the release notes, so they must not contradict each
    other.
- [ ] Remove the functions that [#9987] deprecates, in a later version. `cspell-lib` exports four of them by name.

## Open

None of these is decided or started.

- `readFileText` and `getStat` still use the default `CSpellIO`, not the default virtual file system. `getStat` returns
  an error, and `stat` throws it. `cspell-lib` exports `readFileText` as `readFile`.
- The error for an unsupported request names `encoding`, but not `encodingChain`.
- `readFile` and `writeFile` of a provider have no doc comments.
- The doc comment of `writeFile` in `CSpellIO` says that only files can be written, but `data:` URLs work too.

## Ideas for later

- A capability flag, for `CSpellIO` or a provider that supports chains itself. The virtual file system then doesn't
  have to decode and encode for it.
- An option for `decode` that says how many decoding steps to take. For example, one step in `gzip, base64` decodes the
  base64, and keeps the gzip.
- `isCompressed()`, to tell whether the content is compressed. It isn't needed now, because `decode` handles compression
  like any other encoding.
- Look for null bytes past the first two bytes. In a word list, every line break has one in UTF-16, in any language.

## Working choices

- `getBytes()` uses `decode`. Its doc comment changes, because a string is always given as UTF-8. It gives the same
  bytes before and after a file resource is decoded, except when the result is gzip data. `getBytes()` on that decodes
  the gzip.
- The type of a chain is `EncodingChain`, and the package exports it.
- `encodingChain` is an optional field of `FileReference`. `FileResource`, `TextFileResource`, and
  `DecodableTextFileResource` extend it. So a write accepts a chain and gives one back, and a read accepts a reference
  with one, without new types.
- A read through the virtual file system has its own options. They add `decode` and `encodingChain` to the ones that it
  shares with `CSpellIO`. `encoding` stays one encoding there too, and is the end of the chain in the options. As a
  short form, a read also accepts a chain in place of the options, such as `readFile(url, 'utf8, gzip')`.
- `renameFileResource` and `renameFileReference` keep the chain. Code outside this repo that copies the known fields
  one by one loses it.
- In a read with `decode: false`, what the caller gives is in `encodingChain`, and an `encoding` that the host gives
  stays in `encoding`. When the host gives a chain, it is added to the end of `encodingChain`.
- `createTextFileResource` keeps `encoding` and `encodingChain` as they are in the file resource that it is given. They
  aren't merged until `decode` or `encode` is called.
- The type checks the first two names, but not their order. With three names, TypeScript fails on common code, such as
  `encoding ?? file.encoding`, because the type is too complex.
- When bytes already are in the text encoding that `encode` is asked for, they are preserved. So `encode('utf16le')`
  adds no byte order mark to UTF-16 bytes that are labeled `utf16le`. Only the names are compared, not the content.
- The code already calls containers binary encodings. Those names stay.
- The doc comments of `getText()` change, because the encoding of the file resource isn't used, and compressed content
  is given as base64.
- `decodeFileResource` is exported from the package, so it stays. It calls `decode`.
- With an encoding, `encode` gives what the last encoding gives: a string for `base64`, `base64url`, and `hex`, and
  bytes for `gzip` and text encodings.
- A string that becomes UTF-16 gets a byte order mark, as today. That is so in `encode` and in a write.
- The space after a comma in a chain is optional. A name that isn't known is an error, as today.
- A string isn't gzip, so decoding a `gzip` that is named is an error for a string too.
- Gzip is the only compression in `cspell-io`, and no other is planned. What the design says about other compression is
  for when one is added.
- The `charset` that a server sends isn't used, as today.
- If a host repeats what the caller gives, it is decoded twice. The same goes for a caller who repeats what the
  reference says.
- The reference that a write through the virtual file system gives back has the chain `utf8` for a string without an
  encoding. The `encoding` of the file resource is merged into the chain, because a write uses `encode`. An `encoding`
  in the reference is the host's.

## Decisions

- A write doesn't look at the file name. Before, `CSpellIO` compressed the content when the filename or the base
  filename ends in `.gz`, for local files and `data:` URLs. That happened without being asked. In the virtual file
  system, in-memory files, `data:` URLs, and other providers got the content as it was given.
  - Compressing is easy to ask for: `await fs.writeFile(await file.encode('gzip'))`.
  - An option to compress by file name was considered. It isn't needed, because `encode` does it.
  - A `.gz` file that is written without `encode` holds what was given, the same as with `node:fs`. There is no check
    for it.
  - Nobody outside our own projects was found who uses `cspell-io`, and nothing in cspell depends on the compression by
    file name. `cspell-tools` compresses with its own code.
- `encode` compresses the same way in Node.js and browsers, with `CompressionStream`. Where that is missing, `encode`
  with `gzip` fails, and nothing is built for it.
- A text encoding that is named is used, and never checked against the content. Released versions check it, because
  `cspell-lib` named `utf8` by default, also when nobody knew the encoding. That default was removed in [#9931]. Where
  `cspell-lib` still names it, such as for git's own worktree files, the encoding is known. Code outside this repo that
  names `utf8` for UTF-16 text gets garbled text.
- A `gzip` that is named is always decoded, the same as any other encoding. Content that isn't gzip is an error. Before,
  the design skipped that step. That isn't needed, because gzip that isn't named is recognized, and it hid mistakes.
- The chain has its own field, `encodingChain`, next to `encoding`. Before, the design put the chain in `encoding`.
  That gave one field two meanings, and every type that has it would change, also for people who write their own
  `CSpellIO` or provider.
- `encodingChain` is optional in the types that all layers share. Code that was written before it still compiles,
  because it can leave the field out. Changing the type of `encoding` would break that code. The lower layers don't
  have to use the field: a write sends them only bytes, and the virtual file system adds the chain to what comes back.
  When code gives `CSpellIO` a chain, it is ignored.
- An encoding or a chain that is given to `createTextFileResource` is added before the ones in the file resource, in the
  same order as in `decode`. The caller knows more about the content, not something different. For example, `utf8, gzip`
  and a file resource in `base64` become `utf8, gzip, base64`. Unlike in `decode`, gzip between the two has to be named,
  because they become one chain. To change an encoding, use `with`. In v10.7.0, the encoding replaced the one in the
  file resource, because there was only one field.
- An encoding or a chain in the options of a read through the virtual file system is added before the ones in the file
  reference, for the same reason. The host's part comes last. Before, the encoding in the options replaced the one in
  the reference, because there was no way to express both. `CSpellIO.readFile` still replaces it, because it doesn't
  know about chains. Nothing in cspell passes both.
- `with` is a public method of `DecodableTextFileResource`, and always gives back a new object. `FileReference` doesn't
  get it, because code can write a reference as a plain object. `renameFileResource` still takes the base filename from
  the new URL, and `with` doesn't.
- The package gets a public `createFileReference`, which creates a file reference from a URL or another reference. A
  chain that is given to it is added before what the reference says, the same as in `createTextFileResource`. Code
  outside the package can write a reference as a plain object, but would have to join the chains itself.
- What a host says in the reference that it gives back from a write is kept, after what the virtual file system adds.
  The host gets bytes, and can put its own encoding on top. It is the only one that knows, so it has to say so.
- `encoding` is never calculated from the chain. It is what was given, and it is the end of the chain. `decode` and
  `encode` merge it into `encodingChain`, and leave it empty.
- The virtual file system is where content is decoded and encoded, and where callers can be given more. So
  `VFileSystem.readFile` returns a `DecodableTextFileResource`, whatever the options are. A result with a different
  type for `decode: false` was turned down: callers couldn't tell what they get. Someone who writes their own
  `VFileSystem` has to return `decode`, `encode`, and `with`.
- `CSpellIO` and the providers are below that, and other people write them. `CSpellIO.readFile` still returns a
  `TextFileResource`, which gets no new methods, so nobody has to add `decode` and `encode`. That `CSpellIONode`
  returns more is only a convenience. For any other file resource, `createTextFileResource` gives one with the
  methods.
- `CSpellIO.readFile` gives back the content as it is stored, as in v10.7.0. Only the virtual file system decodes, and
  only its `readFile` has the `decode` option. The decoding in `CSpellIO` came with [#9931], which isn't released. It
  was a stopgap, so it doesn't have to be preserved. `readFileText` decodes for itself.
- What `getText()` gives after a read with `CSpellIO` is different from v10.7.0. Compressed content is given as
  base64, and the encoding that was named isn't used. There is no error. Code that reads this way calls
  `decodeFileResource` first. In cspell, nothing outside `cspell-io` reads this way.
- `CSpellIO` is a low-level interface, and doesn't know about encoding chains. Its methods stay as they are, and its
  writes only stop compressing by file name. Code that uses `CSpellIO` directly encodes the content first and passes on
  the bytes. After a read, it uses `createTextFileResource` or `decodeFileResource`.

## Notes

### Today's behavior that the design has to account for

What is said here about file resources is how they were before [#9981]. What is said about the virtual file system is
how it was before [#9984]. What is said about compressing by file name is how it was before [#10004].

- Before [#9977], gzip in gzip was decompressed too. In v10.7.0, `getText()` decompressed every layer, and `getBytes()`
  one. After [#9931], a read decompressed two. Now it is one layer, so a word list that was compressed twice is an
  error. No such file was found in the repo or in the installed dictionaries. One layer at the end of each chain is a
  clear rule for when gzip is implied.
- Decoding also handles gzip inside base64 or hex when only `base64` or `hex` is named. That came with [#9931] too. In
  v10.7.0, `getBytes()` gave the compressed data for such a string. The design gives back the compressed data. Nothing
  in cspell depends on it: the config loader decodes the base64 of a bundled dictionary before it stores it, and the
  base64 of a `data:` URL is decoded before its content gets to `decodeFileResource`.
- `CFileResource` already is a decodable text file resource, but it has no `decode` or `encode`. A separate function
  decodes. A read through the virtual file system calls it, and so does `readFileText`. `getText` and `getBytes` each
  decode some of the encodings themselves.
- A read keeps the text encoding that was named, and gives back bytes. `decodeFileResource` does the same. With the
  design, a read through the virtual file system and `decodeFileResource` give a string without an encoding. The bytes
  exactly as they are stored then come from the `content` of a read with `decode: false`. Nothing in cspell outside
  `cspell-io` uses the encoding of a read result.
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
- `CSpellIO` compresses the content when the filename or the base filename ends in `.gz`, unless it already is
  compressed. That goes for local files and `data:` URLs. With the design, it doesn't.
- A string labeled `base64` is written in two ways. `CSpellIO` writes the bytes it stands for. The virtual file system
  writes the characters. Both drop the label. With the design, the virtual file system keeps it, in the chain of the
  reference. `CSpellIO` stays as it is.
- A string labeled `utf16le` or `utf16be` is also written in two ways. `CSpellIO` writes it as UTF-16. The virtual
  file system writes it as UTF-8. With the design, both write it as UTF-16. Nothing in cspell writes such a string.
- The virtual file system passes the content and its encoding to a registered provider as they are. The default provider
  drops the encoding. The design changes both.
- When `CSpellIO` writes a string to a `data:` URL, it ignores the encoding, unless the name ends in `.gz`. Without the
  compression, it always ignores it. Nothing in cspell writes a string with an encoding there. Since [#9986], the
  virtual file system has its own provider for `data:` URLs. It gets bytes like any other provider, so there the
  encoding is used.

### Edge cases

- Bun has `CompressionStream` since 1.3.3. In older versions, compressing with `encode` fails.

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
[#9971]: https://github.com/streetsidesoftware/cspell/pull/9971
[#9974]: https://github.com/streetsidesoftware/cspell/pull/9974
[#9975]: https://github.com/streetsidesoftware/cspell/pull/9975
[#9977]: https://github.com/streetsidesoftware/cspell/pull/9977
[#9981]: https://github.com/streetsidesoftware/cspell/pull/9981
[#9984]: https://github.com/streetsidesoftware/cspell/pull/9984
[#9986]: https://github.com/streetsidesoftware/cspell/pull/9986
[#9987]: https://github.com/streetsidesoftware/cspell/pull/9987
[#10004]: https://github.com/streetsidesoftware/cspell/pull/10004
