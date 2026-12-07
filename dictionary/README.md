# English word draws

The Worker includes all 274,137 distinct entries from [word-list 4.1.0](https://www.npmjs.com/package/word-list/v/4.1.0) by Sindre Sorhus, under the [MIT license](LICENSE). The upstream project uses the [atebits English list](https://github.com/atebits/Words/blob/master/Words/en.txt). Its list omits one-letter words and filters many common profanities. Rare, dated, technical and potentially offensive words can still appear.

Each eligible word has equal probability. The Worker skips words already drawn in the same prompt. No dictionary download or external lookup runs during play. The browser displays a short animation while the Worker supplies the actual result.

To reproduce the bundled data, run these commands from the project root.

```sh
tmp=$(mktemp -d)
(cd "$tmp" && npm pack word-list@4.1.0 && tar -xzf word-list-4.1.0.tgz)
node dictionary/build.mjs "$tmp/package/words.txt"
node --test tests/dictionary.test.js
```

The build script verifies the original file's SHA-256 digest, sorts its entries and groups them into blocks of 128 words. This keeps lookups small in the Worker.
