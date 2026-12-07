# review-config.ts

Reads the review system's settings from `<repo>/docs/review/config.json`. The file holds the `ignore` list.

## Exports

- `reviewDirOf(rootDir)`: the `docs/review` directory of the repository.
- `configPathOf(rootDir)`: the path of `docs/review/config.json`.
- `isBootstrapped(rootDir)`: whether the config file exists.
- `readReviewConfig(rootDir)`: the config, or an error saying to run `/review:bootstrap` first.
