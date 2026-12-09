#!/bin/sh
# Bundles the Originkit components the app uses into small ES modules, one per component, that share
# one chunk of React (and framer-motion where needed). The app loads each only when a screen shows it
# (assets/js/ui/originkit.js), so a page without a component downloads nothing from here.
# Needs: npm i react@18 react-dom@18 framer-motion esbuild (in a folder outside the app).
# Usage: NODE_PATH=/path/to/node_modules tools/build_originkit.sh
set -e
cd "$(dirname "$0")/.."
rm -rf assets/js/vendor/ok
NODE_PATH="${NODE_PATH:-node_modules}" npx esbuild components/originkit/entries/*.jsx --bundle --splitting --format=esm --minify --target=es2019 \
  --jsx=automatic --define:process.env.NODE_ENV='"production"' --legal-comments=eof \
  --chunk-names=shared-[hash] --outdir=assets/js/vendor/ok
