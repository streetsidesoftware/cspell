# Encode and decode file resources

## What

Add `decode` and `encode` to the file resources in `cspell-io`, and define what a read decodes. With this change, code
that uses the package can turn a file resource into the data it needs, in the format it needs.

- **The `DecodableTextFileResource` interface gets `decode` and `encode`.** The interface is the public API.
  `CFileResource` implements it, and isn't public itself.
- **A read decodes by default**, with the same `decode` method.
- **A file resource and a file reference get an optional field for a chain, next to the encoding.** The chain holds
  every known encoding that was applied to the content, in order. `decode` and `encode` need that to be clear about
  what they do.
- **Code can create a file resource or a file reference from another one.** For that, the interface also gets
  [`with`](#with), and the package gets the function [`createFileReference`](#createfilereference).

The change stops at `cspell-io`. Code in other packages that packs or unpacks content by hand can move over later.

Encoding and decoding work the same in Node.js, in runtimes compatible with it, such as Deno and Bun, and in a browser.

## Why

The virtual file system is there to read and write any file: a config file, a document to check, a dictionary, or
anything else. In some environments, such as inside VS Code, it is the only way. The host reads and stores the files,
and `cspell-io` doesn't know where the files are or how they are stored.

A file resource is what a read gives back, and what one part of the code hands to another. It has to describe its
content well enough that whoever receives it can use it. Today it can't always do that. Content can be UTF-8 text that
was compressed and then turned into base64. A file resource has room for only one encoding, and the others are lost.

Reading mostly works, because a read detects gzip and decodes it. What doesn't work, or takes extra code:

- **Code that uses the package can't encode a file resource.** It writes its own code for that. To decode one, it has to
  know about a separate function. Some code does that by hand too: the config loader in `cspell-lib` decodes base64
  itself.
- **Writing through the virtual file system loses the encoding.** Text in `utf16le` is stored as UTF-8. After a write of
  base64, the reference that comes back doesn't say `base64`, so reading it gives the base64 characters instead of the
  text.
- **The rules are spread out.** There are special rules for combining, replacing, or dropping an encoding, and a read
  through the virtual file system can decode twice.

## Terms

- **Host:** what reads and stores the files for `cspell-io`, such as VS Code, Node.js, or a server.
- **File resource:** a file's URL and content, with what is known about the encodings that were applied to the
  content.
- **Content:** a string or bytes.
- **Encoding:** a text encoding or a container.
- **Text encoding:** how text was turned into bytes, such as `utf8` or `utf16le`.
- **Container:** a format that holds binary data, such as `base64`, `hex`, or `gzip`. It doesn't say what the data is.
- **Encoding chain:** the encodings that were applied to the content, in order. A file resource [keeps it in two
  fields](#where-a-file-resource-keeps-it).
- **Implicit encoding:** an encoding that can be recognized from the content, also when it isn't named, such as gzip.
- **Beginning of the chain:** the content before any encodings were applied.
- **End of the chain:** the content after all encodings were applied. Decoding goes from the end back to the beginning.

## Overview

For an encoding chain `x`:

| Operation                 | What it does                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------- |
| [`decode()`](#decode)     | Decodes the whole chain. The result is a string or data, without a chain.             |
| [`decode(x)`](#decode)    | Does the same, and then decodes `x`, because the caller knows what is inside.         |
| [`encode()`](#encode)     | Turns a string into bytes.                                                            |
| [`encode(x)`](#encode)    | Applies `x` to the content, and adds it to the chain.                                 |
| [`getText()`](#gettext)   | Gives the content as a string. It doesn't decode the chain.                           |
| [`getBytes()`](#getbytes) | Decodes, and gives the result as bytes.                                               |
| [`with(values)`](#with)   | Gives a copy with other values. It doesn't convert the content.                       |
| [Read](#reading)          | Gets the content from the host, adds what the caller knows at the beginning, decodes. |
| [Write](#writing)         | Encodes, and gives the bytes to the host. Gives back a reference with the chain.      |

The rules for [encodings](#encodings) and [implicit encodings](#implicit-encodings) apply to all of them, except that
`getText()` never decodes the chain or gzip, `encode` doesn't look for gzip, and `with` uses none of them. The methods
don't depend on the host.

**Code gets what it asks for.** `cspell-io` covers the usual cases. It doesn't check whether a call makes sense, and
doesn't guess what the caller meant. Code that has unusual content is responsible for decoding it further.

**The virtual file system is the layer that decodes and encodes.** Code that reads and writes files uses it. It
decodes on a read, and prepares the content on a write. What is below it can come from a third party. That only has to
give the content, or store the bytes. It doesn't have to add `decode` or `encode`.

## Encodings

### The format

An encoding chain is like the list of encodings in an HTTP response. It is written as one string, with commas between
the encodings. They are in the order they were applied.

```text
utf8, gzip, base64
```

This is UTF-8 text that was compressed, and then turned into base64. The text is the beginning of the chain, and the
base64 is the end:

```text
beginning                                                       end
text  -- utf8 -->  bytes  -- gzip -->  bytes  -- base64 -->  characters

encoding  ------------------------------------------------------------>
<------------------------------------------------------------  decoding
```

Decoding goes back one encoding at a time. Each one is a decoding step. A chain of one is written as it is today, such
as `utf8`.

### Where a file resource keeps it

**There are two fields:**

- **`encoding`** holds one encoding, as it was given. This is the field that exists today, and it doesn't change.
- **`encodingChain`** is new and optional, and holds a chain. A file reference has the same two fields.

**Together they are one chain, and `encoding` is the end of it.** In this design, the chain of a file resource means
both fields.

```text
encodingChain   'utf8, gzip'
encoding        'base64'

the chain       'utf8, gzip, base64'
```

**`decode` and `encode` merge the two.** They add `encoding` to the end of the chain. In the result, `encoding` is
empty. What is left to decode, if anything, is in `encodingChain`. Other functions that copy a file resource or a
reference keep both fields.

**So only one layer has to know about chains: the virtual file system.** What is below it works without the field,
because it is optional:

- **On a read**, it gives back what it knows, often nothing or one encoding. The virtual file system puts what the
  caller knows before that.
- **On a write**, it gets only bytes. The reference that it gives back can name an encoding that it added. The virtual
  file system puts the chain before that.

**Code that only knows `encoding` isn't told anything wrong.** When the content has a chain that was merged, `encoding`
is empty, which means that the encoding is unknown.

### What it means

**A chain says what still has to be decoded** to get the string or the data. When nothing is left to decode, the chain
is empty. A chain isn't a request to convert the content.

**A chain holds only what is known.** An encoding that nobody knows is left out, not filled in with a default. For
example, the text encoding of a dictionary file is often unknown.

### Text encodings and containers

**A container can hold anything:** text, data, or another container. Compression is a container like any other, and has
no option of its own.

**A text encoding represents text.**

Each decoding step works on what the step before it gave:

| Decoding                        | Works on                     | Gives    |
| ------------------------------- | ---------------------------- | -------- |
| `base64`, `base64url`, `hex`    | Characters                   | Bytes    |
| `gzip`                          | Bytes                        | Bytes    |
| A text encoding, such as `utf8` | Bytes. A string is preserved | A string |

**A text encoding that is named is used.** The content isn't checked first. When the wrong one is named, the text is
garbled. Code that doesn't know the text encoding leaves it out. It can then be recognized from the content, in the
places described under [Implicit encodings](#implicit-encodings).

For example, `base64, utf16le` is base64 that is stored as UTF-16. Decoding `utf16le` gives the base64 characters, and
decoding `base64` gives the bytes they hold.

The order of the encodings in a chain isn't checked.

### The type

**The type of a chain checks the common cases, not everything.** It checks the names to a reasonable depth. After that,
any string is allowed. It isn't there to protect people from every wrong encoding.

## Implicit encodings

An implicit encoding can be recognized from the first bytes of the content. There are three:

- **A byte order mark.** It is part of the content, and says which text encoding the text is in, such as `utf16le`.
- **The bytes that every gzip file starts with.**
- **Null bytes where UTF-16 has them.** Text in UTF-8 doesn't have them, so they say that the text is in UTF-16.

**The chain normally names the implicit ones too.** Content that is stored correctly has `gzip` and `utf16le` in its
chain. The implicit encoding then confirms the named one. They are the same encoding, not two.

### When they are applied

**Decoding looks for them at the end of the chain**, before the first decoding step. An implicit encoding there was
added last, often by someone the caller doesn't know about. The first step can't start until it is decoded. They aren't
looked for anywhere else in a chain.

- **Gzip is decoded**, also when there is no encoding at all. This is one layer at the end of each chain.
- **A byte order mark and null bytes are used when the chain ends in `base64`, `base64url`, or `hex`.** Decoding those
  needs characters. For example, base64 characters can be stored as UTF-16, with an encoding that only says `base64`.
  Without a byte order mark or null bytes, they are read as UTF-8.

Both can be found at the same end: first gzip, and then UTF-16.

**A chain that is given to `decode` has its own end.** Implicit encodings are looked for there too. The chain
describes what comes out after the chain of the file resource is decoded. The file resource says what it knows, and
the caller says what they know. An encoding that neither of them knows about is most likely between the two. When the
file resource has no chain, they are looked for only once.

```text
file.encoding = 'base64'
file.decode('utf16be')

base64 characters
  1. decode base64        the encoding of the file resource
gzip data
  2. decode gzip          implicit, at the end of the chain 'utf16be'
UTF-16 data
  3. decode utf16be       the encoding that is given to decode
string
```

**A byte order mark and null bytes say how to read text, not that it should be read.** Besides at the end of a chain,
only `getText()` uses them, when the caller names no text encoding.

### When they are not applied

- **What is left when the whole chain is decoded is given back as it was put in.** In content that is labeled `base64`,
  the base64 can hold compressed text. The result of `decode()` is then the compressed data. To decode the gzip too,
  name it, or call `decode()` on the result.
- **Nothing is looked for between two encodings in the same chain.** In content that is labeled `utf8, base64`, what
  comes out of the base64 is read as UTF-8. In content that is labeled `base64, gzip`, the base64 characters are read as
  UTF-8.
- **Further layers of gzip stay.** Data that was compressed three times, with no chain on the file resource, takes
  three calls to `decode()`.
- **A byte order mark or null bytes alone don't turn data into a string.** The data is preserved.
- **A byte order mark or null bytes don't override a text encoding that is named.** Whoever named it knows what the
  content is.
- **`getText()` doesn't decode gzip.** It gives the compressed data as base64.
- **`encode` doesn't look for gzip.** Content that is compressed needs `gzip` in its chain.
- **A read with `decode: false` applies none of them.** It gives back the content as it is stored.

**Other compression is never implicit.** It has to be named.

## `decode`

`decode` turns a file resource into its string or its data. It is for code that has a file resource with encoded
content, wherever the resource came from.

**It decodes every encoding that is named.** At the [end of the chain](#implicit-encodings), it also decodes gzip that
wasn't named. The content of the result is then one of two things, and neither has a chain:

- a string, when the last decoding step is a text encoding, or when it already was a string without a chain;
- data, in every other case. What the data is isn't known.

**Each encoding in the chain is decoded as it is named.** `decode` doesn't check first whether it is the right one.
When compression is named, such as `gzip`, and the content isn't compressed in that format, it is an error.

**Code that doesn't know whether the content is compressed doesn't name `gzip`.** For example, `fetch` may have
decompressed the content already. `decode('utf8')` gives the text in both cases, because gzip at the end of the chain is
recognized.

**It gives a string only when it is asked for text.** A text encoding at the beginning of the chain asks for it. When
the call gives a chain, that one counts. Otherwise it is the chain of the file resource. Without a text encoding there,
text stays data in the form it was in, whether it is UTF-8 or UTF-16 with a byte order mark. `getText()` reads both
correctly. What the caller gets depends on what was named, not on a byte order mark.

**To get text in an unknown text encoding, call `decode()`, and then `getText()`.** `decode('utf8')` is for text that is
known to be UTF-8.

**With an encoding, it can go further.** The caller can know more than the file resource does. `decode` first decodes
the chain of the file resource, and then the one that the caller gives. When the file resource has no chain, there is
only the chain that the caller gives. The caller can give more than one encoding, such as `decode('utf8, gzip')`.

**It can be called again on its result.** The caller can pass an encoding that it knows now. For example, the result is
a string, and the caller knows that it is base64. Without an encoding, there is normally nothing left to do, and the
call gives back a file resource with the same content. When the result is gzip data, the call decodes that.

**A string doesn't keep the encoding it had.** That would say what the content used to be, not what it is. Code that
wants the string in another encoding calls `encode`. Code that needs to know how a file was stored looks at the original
file resource.

**It doesn't change the file resource it is called on.** The result has the same interface, and can be passed on to
other code.

**It is asynchronous.** A browser can only decompress asynchronously.

| Content                                  | Chain                | Call               | Result                  |
| ---------------------------------------- | -------------------- | ------------------ | ----------------------- |
| Compressed text, as base64               | `utf8, gzip, base64` | `decode()`         | The text, as a string   |
| Compressed UTF-8 text, as base64         | `gzip, base64`       | `decode('utf8')`   | The text, as a string   |
| Compressed text, as base64               | `gzip, base64`       | `decode()`         | The text, as data       |
| Compressed text, as base64               | `base64`             | `decode()`         | The compressed data     |
| Compressed UTF-8 text, as base64         | `base64`             | `decode('utf8')`   | The text, as a string   |
| UTF-16 with a byte order mark, as base64 | `base64`             | `decode()`         | The UTF-16 data         |
| UTF-16 with a byte order mark, as base64 | `base64`             | `decode('utf8')`   | Garbled text            |
| A compressed compiled dictionary         | None                 | `decode()`         | The dictionary, as data |
| A string of base64 characters            | None                 | `decode('base64')` | What the base64 holds   |

The characters of base64 can be stored as UTF-16 too:

| How the base64 characters are stored | Chain             | Call       | Result                |
| ------------------------------------ | ----------------- | ---------- | --------------------- |
| UTF-16                               | `base64, utf16le` | `decode()` | What the base64 holds |
| UTF-16 with a byte order mark        | `base64`          | `decode()` | What the base64 holds |
| UTF-16 without a byte order mark     | `base64`          | `decode()` | What the base64 holds |

## `encode`

`encode` applies encodings to the content of a file resource. It is for code that needs content in a certain form, for
example to store it. Without it, each caller writes its own version.

**Without an encoding, it turns a string into bytes.** It uses the text encoding at the end of the chain, or else UTF-8.
Bytes are preserved. This is the counterpart of `decode()`.

**A string can have a text encoding at the end of its chain.** That says which bytes the string stands for. Someone who
makes a file resource from a string and names `utf16le` means that the text is stored as UTF-16.

**With an encoding, it can go further.** It applies the encodings it is given, in order, and adds them to the chain. The
first one decides how it starts:

- A container, such as `gzip`, works on bytes. So the string is first turned into bytes, the same as without an
  encoding.
- A text encoding, such as `utf16le`, turns the string into bytes itself.

**A text encoding replaces the text encoding at the end of the chain.** Text is only in one text encoding at a time. So
`encode('utf8')` on UTF-16 text converts it to UTF-8. Containers in the chain aren't decoded.

The same goes for text encodings that directly follow each other in one call: only the last of them is in the result.
A container between them keeps them apart. After `encode('utf16le, utf8, gzip, base64, utf8, utf16le')`, the chain is
`utf8, gzip, base64, utf16le`.

**A text encoding doesn't change bytes that have none at the end of their chain.** It is only added to the chain. The
caller only says what the bytes are, and `encode` doesn't check it. For example, a file is labeled `base64`, and holds
UTF-16 text. Decoding it gives bytes without an encoding. With `encode('utf16le')`, the caller says that they are
UTF-16.

To convert such bytes, name the text encoding they are in first, and then the one they should get. For UTF-8 bytes that
become UTF-16, that is `encode('utf8, utf16le')`.

**`decode()` undoes it**, as long as the encodings that were named are right. The chain says everything that was
applied, so nothing has to be named again. When UTF-8 was used because no text encoding was named, the chain gets
`utf8`, because it is known now. `decode()` also decodes what was in the chain before.

**It takes a whole chain in one call**, such as `encode('utf8, gzip, base64')`. Otherwise each encoding would need its
own call and its own `await`, because `encode` is asynchronous.

**It doesn't change the file resource it is called on.** It gives back a new one, with the same interface, that can be
passed on to other code.

**It is asynchronous.** A browser can only compress asynchronously.

Without an encoding:

| Content         | Chain          | Call       | Result                   | Its chain            |
| --------------- | -------------- | ---------- | ------------------------ | -------------------- |
| A string        | None           | `encode()` | UTF-8 bytes              | `utf8`               |
| A string        | `utf16le`      | `encode()` | UTF-16 bytes             | `utf16le`            |
| A base64 string | `gzip, base64` | `encode()` | Its characters, as bytes | `gzip, base64, utf8` |
| Bytes           | Any            | `encode()` | The same bytes           | The same             |

With an encoding:

| Content         | Chain        | Call                           | Result                | Its chain            |
| --------------- | ------------ | ------------------------------ | --------------------- | -------------------- |
| A string        | None         | `encode('utf16le')`            | UTF-16 bytes          | `utf16le`            |
| A string        | None         | `encode('gzip')`               | Compressed text       | `utf8, gzip`         |
| A string        | None         | `encode('utf8, gzip, base64')` | A base64 string       | `utf8, gzip, base64` |
| Compressed text | `utf8, gzip` | `encode('base64')`             | A base64 string       | `utf8, gzip, base64` |
| Bytes           | None         | `encode('utf16le')`            | The same bytes        | `utf16le`            |
| Bytes           | None         | `encode('utf8, gzip')`         | The bytes, compressed | `utf8, gzip`         |
| Data            | None         | `encode('gzip')`               | Compressed data       | `gzip`               |

When the chain already ends in a text encoding:

| Content          | Chain                   | Call                   | Result                | Its chain            |
| ---------------- | ----------------------- | ---------------------- | --------------------- | -------------------- |
| A string         | `utf16le`               | `encode('utf8')`       | UTF-8 bytes           | `utf8`               |
| UTF-16 bytes     | `utf16le`               | `encode('utf8')`       | UTF-8 bytes           | `utf8`               |
| UTF-16 bytes     | `utf16le`               | `encode('utf8, gzip')` | Compressed UTF-8 text | `utf8, gzip`         |
| Base64 in UTF-16 | `gzip, base64, utf16le` | `encode('utf8')`       | Base64 in UTF-8       | `gzip, base64, utf8` |

## `getText`

`getText()` gives the content as a string. It is for code that wants the text of content that is already decoded, such
as the result of a read.

**It doesn't decode the chain.** That is what `decode` is for.

- When the content is a string, it gives that string.
- When the content is gzip data, it gives that data as base64.
- When the content is any other bytes, it reads them in the text encoding that the caller names. Without one, it reads
  them as UTF-8, or as UTF-16 when it recognizes that.

**It doesn't use the encoding or the chain of the file resource.** For a string that is labeled `base64`, it gives the
same string.

**When the caller names no text encoding, `getText()` recognizes UTF-16.** A byte order mark at the start says which
text encoding it is. Without one, null bytes where UTF-16 has them mean UTF-16. Word lists made on Windows can be UTF-16
without a byte order mark.

**When the caller names one, it is used.** The only exception is gzip data.

**Gzip data is recognized by its first bytes**, whatever the chain of the file resource says, or the one that the
caller names. Read as text, the data would be lost. As base64, all of it is still there. Text that is labeled `gzip`,
but was already decompressed, is read as text.

**It gives a string, also when the bytes aren't text.** Other data, such as a binary dictionary, gives garbled text,
the same as with any other file API. That isn't an error.

**It has to stay synchronous.** Code that uses it can't wait. That is also why it can't decode the chain.

| Content                          | Chain    | Call                 | Result                        |
| -------------------------------- | -------- | -------------------- | ----------------------------- |
| A string                         | None     | `getText()`          | The same string               |
| A string of base64 characters    | `base64` | `getText()`          | The same string, still base64 |
| UTF-8 bytes                      | None     | `getText()`          | The text                      |
| UTF-16 with a byte order mark    | None     | `getText()`          | The text                      |
| UTF-16 without a byte order mark | None     | `getText()`          | The text                      |
| UTF-16 without a byte order mark | None     | `getText('utf16le')` | The text                      |
| UTF-16, with or without the mark | None     | `getText('utf8')`    | Garbled text                  |
| Compressed text                  | `gzip`   | `getText()`          | The compressed data as base64 |
| Compressed text                  | None     | `getText()`          | The compressed data as base64 |
| Text, already decompressed       | `gzip`   | `getText()`          | The text                      |
| A binary dictionary (`.btrie`)   | None     | `getText()`          | Garbled text                  |

## `getBytes`

`getBytes()` gives the bytes in their decoded form. It is for content that `getText()` can't handle, such as compressed
data.

**It always decodes, the same as `decode`.** It can do that because it is asynchronous.

- Most of the time, the result is data, and `getBytes()` gives that data.
- Only when the content was decoded into a string does it give the string as UTF-8.

**It gives text in the form it was in, unless a text encoding was named.** UTF-16 data comes back as UTF-16. It isn't
turned into a string and then into UTF-8.

**It doesn't take an encoding.** What code does with the bytes after that is up to that code.

| Content                          | Chain     | Result               |
| -------------------------------- | --------- | -------------------- |
| A compressed compiled dictionary | `gzip`    | The dictionary       |
| Data, as base64                  | `base64`  | The data             |
| Compressed data, as base64       | `base64`  | The compressed data  |
| UTF-16 with a byte order mark    | None      | The same UTF-16 data |
| UTF-16 text                      | `utf16le` | The text as UTF-8    |
| A string                         | None      | The string as UTF-8  |
| Data that isn't compressed       | None      | The same data        |

## `with`

`with` creates a copy of a file resource with other values, such as a new URL. It is for code that wants to change a
part of a file resource, and keep the rest.

**It always gives back a new file resource**, even when nothing changes. The original isn't changed.

**It only changes the values that are given.** A new URL doesn't change a base filename that is set, and a new encoding
doesn't convert the content. To convert it, use `encode`.

## `createFileReference`

`createFileReference` creates a file reference from a URL or from another file reference. It is for code that knows how
a file is encoded, and wants to pass that on without reading the file.

**A chain that is given to it is added before what the file reference says.** For example, `utf8, gzip` and a reference
in `base64` become `utf8, gzip, base64`. That is the same as in a [read](#reading).

## Reading

**Most code only wants the text or the data.** It doesn't care how the file was stored.

**So a read decodes by default.** The host only gives the content. `cspell-io` decodes it, waits for the result, and
gives back that new file resource. `getText()` then gives the text, and `getBytes()` the data. The read has no decoding
rules of its own.

**That keeps `getText()` synchronous.** Decoding is asynchronous, so it has to be done before code gets the file
resource.

**A read through the virtual file system gives back a file resource with `decode` and `encode`.** What is below the
virtual file system doesn't have to do that.

**The `decode` option can disable the decoding.** With `decode: false`, the read gives back the original file resource,
with nothing decoded. Its chain holds what the caller and the host know.

**A read that decodes is the same as a read with `decode: false`, and then `decode()`.** So code that knows more about
the content can call `decode` with an encoding on either one. Here, both give the same bytes:

```ts
const fileA = await read('file.bin', { encoding: 'base64', decode: true });
const bytesA = await (await fileA.decode('utf8')).getBytes();

const fileB = await read('file.bin', { encoding: 'base64', decode: false });
const bytesB = await (await fileB.decode('utf8')).getBytes();
```

**A read always gives back the same kind of file resource**, whatever the options are. It can be used wherever an
ordinary file resource can. Code that reads a file doesn't have to know about chains. After a read that decodes, both
fields are empty.

**The chain describes what is left to decode.** A read that decodes also decodes gzip at the end of the chain. Naming
that `gzip` in a call to `decode` on the result is an error, because the content isn't gzip anymore.

**The caller and the host each know a part of the chain.** The caller knows what the content is, and can give a chain,
in an option of its own next to `encoding`. The host can know what was done to it on the way, and can name that, as
one encoding or as a chain. The caller's part is at the beginning, and the host's part is at the end. A host may know
nothing, and give back only bytes.

**What is given to a read is added to what the file reference says.** The caller has more information, not different
information. So the encodings in the options go before the ones in the reference. For example, a reference in `base64`
that is read with `utf8, gzip` has the chain `utf8, gzip, base64`. To leave out what the reference says, read its URL.

**The host isn't given the caller's part.** It can come from a third party. If it were given the encoding, nobody could
tell whether it had been applied or ignored.

## Writing

**A write calls [`encode()`](#encode), and the host stores the bytes.** A string becomes bytes, and bytes are preserved.
The write has no encoding rules of its own.

**The host isn't told the encoding**, and isn't expected to understand an encoding chain.

**The name of a file can ask for compression.** When `cspell-io` stores the file itself, and not a host such as VS Code,
a name that ends in `.gz` compresses the content, unless it already is compressed.

**A write gives back a reference that holds what is needed to read the file.** Stored bytes don't say how they are
encoded, so that information would be lost. The host isn't told it, so `cspell-io` adds it to the chain of the
reference.

**The host's part is kept.** A host can put an encoding on top of the bytes that it gets. Only the host knows that, and
it says so in the reference that it gives back. So its part comes after what `cspell-io` adds, the same as on a read.
For example, when `utf8` text is stored by a host that says `base64`, the chain of the reference is `utf8, base64`.

**So a read undoes a write.** A read of that reference uses its chain, and gives the text or the data back:

```ts
const packed = await file.encode('utf8, gzip, base64');
const reference = await write(packed);
const text = (await read(reference)).getText();
```
