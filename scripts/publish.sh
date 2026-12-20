#!/bin/sh
# Publish every public package of the workspace whose current version is not
# on npm yet. The packages must be built already (`pnpm build:all`).
#
# Each package is packed with pnpm, which resolves the `workspace:` ranges,
# and uploaded with npm, which authenticates with `npm login` locally and
# with trusted publishing (OIDC) in GitHub Actions.
#
#   DRY_RUN=true   pack and check, but upload nothing
set -e

cd "$(dirname "$0")/.."
OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT

# in dependency order: wysql first
for dir in $(pnpm -r --filter "./packages/**" --workspace-concurrency=1 exec pwd); do
  name=$(node -p "require('$dir/package.json').name")
  version=$(node -p "require('$dir/package.json').version")
  private=$(node -p "require('$dir/package.json').private === true")

  if [ "$private" = true ]; then
    echo "publish: skipping $name (private)"
    continue
  fi
  if [ -n "$(npm view "$name@$version" version 2>/dev/null)" ]; then
    echo "publish: skipping $name@$version (already on npm)"
    continue
  fi

  echo "publish: packing $name@$version"
  dest="$OUT/$(basename "$dir")"
  mkdir -p "$dest"
  (cd "$dir" && pnpm pack --pack-destination "$dest" >/dev/null)
  tarball=$(ls "$dest"/*.tgz)

  if [ "$DRY_RUN" = true ]; then
    npm publish "$tarball" --access public --dry-run
  else
    npm publish "$tarball" --access public
  fi
done
