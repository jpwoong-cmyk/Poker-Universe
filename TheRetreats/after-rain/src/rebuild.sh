#!/usr/bin/env bash
# Rebuild the original interior textures and geometry with Blender 4.3.2.
# Requires g++, Python with numpy, scipy and xatlas, and ffmpeg.
set -euo pipefail
export PACK_PYTHON="$(command -v python)"
g++ -O3 -shared -fPIC bake.cpp -o bake.so
SPP=44 blender -b --python-exit-code 1 -P room.py
mv lit.npy on.npy
KEEP=1 OFF=1 SPP=30 blender -b --python-exit-code 1 -P room.py
mv lit.npy off.npy
python textures.py
python finish.py
python -c "import numpy as n; p='../loft.bin'; a=n.fromfile(p,'f').reshape(-1,9);a[:,[0,1,2,6,7]].copy().tofile(p)"
rm ../grain.png
