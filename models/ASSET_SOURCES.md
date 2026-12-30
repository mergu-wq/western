# Model asset sources

This folder keeps the models that the Western game can load locally.

## Horse

- File: `horse.glb`
- Model: **Horse**, by Quaternius.
- Collection: [Ultimate Animated Animal Pack](https://quaternius.com/packs/ultimateanimatedanimals.html).
- Model listing: [Poly Pizza — Horse by Quaternius](https://poly.pizza/m/qvTrSG9pZF).
- License: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). The model may be copied, modified and redistributed.
- The model is intended to be loaded from `./models/horse.glb` in the game.
- The source GLB includes an animated rig and clips such as idle, walk and gallop.

## Joe and Erika Archer (Mixamo)

The reference project identifies these characters as Mixamo assets:
- Joe — Mixamo character **Joe** (Cowboy).
- Erika Archer — Mixamo character **Erika Archer** (Cowgirl).
- Official source: [Mixamo](https://www.mixamo.com/).
- Reference provenance: [Online-Western sources.txt](https://github.com/kei3375/Online-Western/blob/main/sources.txt).

The reference project's own source notice says Mixamo characters/animation files may be used in games, but the original model and animation files may not be shared. For that reason, their FBX files are **not** copied into this public repository.

To use your own authorised local copies, download Joe and Erika Archer from your Mixamo account and place them here:
- `models/private-mixamo/joe.fbx`
- `models/private-mixamo/erika.fbx`

The `.gitignore` at the repository root excludes that folder so the original Mixamo files are not accidentally published.
