# The header pictures

How the pictures in `src/site/art/` on `main` were made. This branch is only for keeping: nothing here is published, and nothing on `main` reads it.

`originals/` has the nine finished pictures without any loss of quality, 1600 × 210 pixels. To change one a little, start there. To rearrange one, change its script and run `./make.sh`, which needs Node.js, Google Chrome, and Python with OpenCV, NumPy and a recent Pillow. Then copy the picture from `ready/` to `src/site/art/` on `main`.

| Picture | How it was made | Made from |
| --- | --- | --- |
| Nature | `journals/plants.py` cuts the plants out of their plates and `nature.mjs` arranges them. The lettering is Great Vibes. | Seven plates from Köhler's Medizinal-Pflanzen, 1887, public domain |
| Science | `journals/molecules.py` draws the molecules (needs RDKit), `arrange.py` places them without overlaps, and `science.mjs` puts them together. The results are saved in `mols.json` and `near.json`, so `make.sh` skips the first two. The lettering is League Gothic. | Drawn here |
| Cell | All drawn in `journals/cell.mjs`. The lettering is Dela Gothic One. | Drawn here |
| Commercial Aviation | `news/planes.py`. The masks that cut out the planes came from the U²-Net model. | [Boeing 777](https://commons.wikimedia.org/wiki/File:Boeing_777_in_then-Boeing_livery_K58552.jpg) by Boeing Dreamscape, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/); [Airbus A350](https://commons.wikimedia.org/wiki/File:Airbus_A350-941_F-WWCF_MSN002_ILA_Berlin_2016_22.jpg) by Julian Herzog, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Rapidus | `news/wafer.py` prepares the photo, and `wafer.mjs` draws the lens and the light on top. | [Wafer](https://commons.wikimedia.org/wiki/File:Silicon_Wafer_20190210.jpg) by Enrique Jiménez, [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |
| DRAM Supply | `news/dram.html` draws the memory modules in 3D from their real sizes, `dram.mjs` takes the picture, and `dram.py` sets the light. | Drawn here |
| Frontier AI | All drawn in `news/ai.py`: a loss landscape, and the way down to its lowest valley. | Drawn here |
| New Cars | `news/cars.py` | [Subaru Forester](https://commons.wikimedia.org/wiki/File:Subaru_Forester_Wilderness_Prototype.jpg) at the Japan Mobility Show 2025, by TTTNIS, [public domain (CC0)](https://creativecommons.org/publicdomain/zero/1.0/) |
| Philadelphia | `news/philadelphia.py` | [Philadelphia](https://commons.wikimedia.org/wiki/File:Philadelphia_from_South_Street_Bridge_July_2016_panorama_3.jpg) by King of Hearts, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

The Rapidus and Philadelphia pictures are shared under the licenses of their photos, because those ask for it. The scripts are one-offs: they work, but they were written to be run, not read.
