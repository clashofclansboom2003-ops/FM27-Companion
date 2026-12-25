# Player exports

[FM27 Europe](FM27-Europe-2027-06-25.zip) contains 174,032 players, clubs and nation IDs from a career on 25 June 2027. [Preview 146 records](FM27-preview.csv) or read the [source and coverage report](FM27-Europe-2027-06-25.txt). Ratings reflect that career. The reader marks CA and PA as unconfirmed.

The [legacy benchmark](Legacy-2023-09-12-Benchmark.txt) contains 434,412 player records from an older database carried into FM27. Keep the two snapshots separate. They overlap and use different game data.

GitHub's file size limit requires three parts for the legacy ZIP. From this folder on Linux, restore the original ZIP and check all seven original files with the following commands.

```sh
cat Legacy-2023-09-12-Benchmark.zip.part0[123] > Legacy-2023-09-12-Benchmark.zip
sha256sum -c SHA256SUMS
```

The [Colab notebook](FM27-export.ipynb) is an optional tool for future saves. These exports were made using the fmsave command line. The [109-row sample](FM27-sample-109.csv) is a separate [FM Scout Reporter fixture](https://github.com/SebastianFoder/fm-scoutreporter/blob/main/packages/core/fixtures/attribute-fm27-hidden.csv) with a different format.
