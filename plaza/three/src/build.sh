#!/bin/sh
set -eu
cd "$(dirname "$0")"
node_modules/.bin/esbuild scene.js --bundle --format=iife --minify --outfile=../view.js
node_modules/.bin/asc soft.ts -O3 --noAssert --runtime stub --initialMemory 256 -o ../soft.wasm
