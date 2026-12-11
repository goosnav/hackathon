# Constraint machine artwork

Original models, textures and character artwork by Goosnav. These sprites come from the active [Goosnav 3D asset library](https://github.com/goosnav/goosnav-3D-assets/tree/ef842574fd6c6c4f8b2b1702f78247f144bf5f01).

The sheet has 48 transparent, 128 × 128 cells arranged in eight columns. `art.js` lists stable IDs, matching terms and zero-based offsets in reading order. The browser loads one local WebP file.

- Klerf uses a waving frame from the original companion sheet in `characters/klerf-sprite`.
- Characters, machines, creatures, furniture and odd products use the library’s portable models in `exports`.
- The Reader uses the printable sculpture. Books, bricks, the Mystery Box, the booster card and balls use the original PS1 exports and their embedded artwork.
- The ferry, observatory, floating house, pyramid and stage props are isolated from the environment and theatre sets.

Each sprite’s exact source path, selection and camera are in `scripts/build-machine-art.py`. The script uses Blender and Pillow during the build. It needs no network access once the source library, including its Git LFS files, is available.
