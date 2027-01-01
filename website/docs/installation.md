---
title: 'Installing CSpell'
categories: docs
# parent: Docs
sidebar_position: 2
sidebar_label: Installation
---

import CspellActionWorkflow from '@site/src/snippets/cspell-action/workflow.md';
import CspellCompatibility from '@site/src/snippets/cspell/compatibility.md';

# Installation

## Project

### Compatibility

CSpell runs on any of these:

<CspellCompatibility />

### Install

The below commands install CSpell.

```sh npm2yarn
npm install -g cspell@latest
```

#### Usage

- ```sh
  cspell .
  ```
- ```sh
  npx cspell .
  ```
- ```sh
  yarn cspell .
  ```

#### Resources

- [Downloading and installing Node.js and npm - npm Docs](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm)
- [Download - Node.js](https://nodejs.org/en/download/)
- [Releases - Node.js](https://nodejs.org/en/about/releases/)

## CI

### Github

The Github action will automatically configure a Github reporter which will result in issues being created as annotations on the source code making them visible in pr's etc.

#### Usage

Example `spellcheck.yaml`

<CspellActionWorkflow />

# See Also

- [Getting Started](./getting-started)
