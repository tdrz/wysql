# Changesets

Releases of the packages in this repository are managed with
[changesets](https://github.com/changesets/changesets).

Add a changeset to every pull request that changes a published package:

```sh
pnpm changeset
```

When changesets reach `main`, the `Build and test` workflow opens (or
updates) a "chore: publish new package versions" pull request. Merging that
pull request publishes the new versions to npm and tags them.
