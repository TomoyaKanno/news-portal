#!/bin/sh
# Draws all nine headers again and saves the small versions in ready/.
set -e
cd "$(dirname "$0")"
npm install --silent
(cd journals && python3 plants.py && node nature.mjs && node science.mjs && node cell.mjs)
(cd news && python3 planes.py && python3 philadelphia.py && python3 wafer.py && node wafer.mjs && node dram.mjs && python3 dram.py && python3 cars.py && python3 ai.py)
mkdir -p ready
python3 - <<'PY'
from pathlib import Path
from PIL import Image
Image.open("news/rap2x.png").convert("RGB").resize((1600, 210), Image.BOX).save("originals/rapidus.png")
for picture in Path("originals").glob("*.png"):
    Image.open(picture).convert("RGB").save(f"ready/{picture.stem}.avif", quality=62, speed=1)
PY
