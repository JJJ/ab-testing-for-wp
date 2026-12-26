#!/usr/bin/env bash
set -euo pipefail

read -r -p "New plugin version (x.y.z): " version
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo 'Expected a numeric plugin version.' >&2
  exit 1
fi

# Update only the package and lockfile root versions, never locked dependencies.
npm version --no-git-tag-version --ignore-scripts "$version"
perl -pi -e "s/^(Stable tag: )[0-9.]+/\${1}$version/" readme.txt
perl -pi -e "s/^([ *]+(?:Version:|\@version) )[0-9.]+/\${1}$version/" ab-testing-for-wp.php
