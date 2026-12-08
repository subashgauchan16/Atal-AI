#!/bin/sh
# Bundles the Originkit components (React + react-dom included) into one ES module the app can load
# with a plain import. Needs: npm i react@18 react-dom@18 esbuild (in a folder outside the app).
# Usage: NODE_PATH=/path/to/node_modules tools/build_originkit.sh
set -e
cd "$(dirname "$0")/.."
NODE_PATH="${NODE_PATH:-node_modules}" npx esbuild components/originkit/mount.jsx --bundle --format=esm --minify --target=es2019 \
  --jsx=automatic --define:process.env.NODE_ENV='"production"' --legal-comments=eof \
  --outfile=assets/js/vendor/originkit.js
