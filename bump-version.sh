#!/bin/sh
# Usage: ./bump-version.sh 15
# GitHub Pages lets browsers cache each page for ~10 minutes, so a visitor who clicks "Home"
# can see an older copy. Every internal page link and shared asset carries ?v=N; changing N
# makes browsers fetch the new copy straight away. Run this before each release.
set -e
[ -n "$1" ] || { echo "usage: $0 <number>"; exit 1; }
sed -i -E "s/(href=\"(index|about|projects|skills|interests|resume|contact)\.html\?v=)[0-9]+/\1$1/g; s/(site\.js\?v=)[0-9]+/\1$1/g; s/(Collins-Njoku-CV\.pdf\?v=)[0-9]+/\1$1/g; s/(styles\.css\?v=)[0-9]+/\1$1/g; s/(robot\.js\?v=)[0-9]+/\1$1/g" *.html
echo "version tags set to $1"
