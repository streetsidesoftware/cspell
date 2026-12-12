```yaml
name: 'Check spelling'
on:
  pull_request:
  push:
    branches:
      - main

permissions:
  contents: read

jobs:
  spellcheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: streetsidesoftware/cspell-action@v10.0.0
```
