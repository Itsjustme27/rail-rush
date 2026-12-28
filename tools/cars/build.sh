#!/bin/bash
# rebuild assets/car_*.bin from the owner's GLB files: build.sh <folder with the GLBs> [scratch dir]
set -e; cd "$(dirname "$0")"; G=$1; S=${2:-$PWD/../../.scratch/cars}; f() { ls "$G"/*$1*.glb | head -1; }
NUMBA_NUM_THREADS=${NT:-3} python3 prep.py "$S" ridgeback=$(f american-v8) lumen=$(f electric-super) valko=$(f gt-race) arktis=$(f electric-hyper) aurel=$(f wedge)
node pack.mjs "$S" ../../assets ridgeback lumen valko arktis aurel
