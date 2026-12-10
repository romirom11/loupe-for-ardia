#!/bin/sh
set -eu
repo="https://github.com/romirom11/loupe-for-ardia.git"
target="${XDG_CONFIG_HOME:-$HOME/.config}/ardia/plugins/loupe"
if [ -d "$target/.git" ]; then
  git -C "$target" pull --ff-only
elif [ -e "$target" ]; then
  echo "$target already exists and isn't a git checkout. Move it away and run this again." >&2
  exit 1
else
  mkdir -p "$(dirname "$target")"
  git clone --depth 1 "$repo" "$target"
fi
echo "Loupe is in $target."
echo "In Ardia, open Settings > Plugins, scroll down to Plugin Access and turn on Enabled, Subprocesses and Page Scripts and Styles on the Loupe card."
