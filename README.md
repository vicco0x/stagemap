<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/stagemap-dark.png">
    <img src="docs/assets/stagemap-light.png" alt="StageMap" width="410">
  </picture>
  <p>
    <strong>3D LED stage visualizer for macOS</strong><br>
    Lay out screens in meters, map them in pixels, and preview Resolume over NDI.
  </p>
  <p>
    <img src="https://img.shields.io/badge/macOS-local-202327?style=for-the-badge&logo=apple&logoColor=white" alt="Local on macOS">
    <img src="https://img.shields.io/badge/NDI-preview-AD3F14?style=for-the-badge" alt="NDI preview">
    <img src="https://img.shields.io/badge/MCP-stdio-202327?style=for-the-badge" alt="MCP over stdio">
  </p>
  <p>
    <a href="#quick-start">Quick start</a> ·
    <a href="#how-it-works">How it works</a> ·
    <a href="docs/guide.md">User guide</a> ·
    <a href="mcp/README.md">MCP</a>
  </p>
</div>

![StageMap editor with the Three Columns demo, its 3D layout, and the source pixel map](docs/assets/stagemap-preview.png)

Three LED columns can stand meters apart on stage while occupying adjacent rectangles in a Resolume output. StageMap lets you edit their physical positions and video crops independently, then preview the result on the stage. Try the built-in test pattern before connecting a live source.

---

## Quick start

On macOS, use **Node.js 22.12 or newer** and **Python 3.12** as a reference environment. The first launch downloads the dependencies.

```sh
git clone https://github.com/vicco0x/stagemap.git
cd stagemap
./Start\ StageMap.command
```

The launcher opens [StageMap on this Mac](http://127.0.0.1:9010/). You can also double-click **Start StageMap.command** and **Stop StageMap.command** in Finder.

1. **Open the demo.** Click **Try demo** on the welcome screen. Move a screen in **Physical layout** and edit its crop in the **Pixel map**.
2. **Connect Resolume.** Install the NDI runtime, enable an NDI output in Resolume, and add the source in StageMap. Assign it to the screens you want to preview.
3. **Import a mapping.** Save the Advanced Output preset in Resolume. In StageMap, open **Resolume**, choose the preset or XML file, and review the screen assignments before applying it.

---

## How it works

| Workspace | What you can do |
| --- | --- |
| **Physical layout** | Place, rotate, group, and align screens in meters. Navigate the stage in 3D. |
| **Pixel map** | Assign video sources and crops, zoom and pan the map, and pack crops independently of the stage layout. |
| **LED cabinets** | Define native resolution, dimensions, and pixel pitch. Assemble screens from a cabinet grid. |
| **Continuous wall** | Map one image across coplanar screens and their gaps. Switch back to individual crops. |
| **3D objects** | Add boxes, tables, CDJ-3000X players, and DJM-V10 mixers to scale. |
| **Projects** | Resume a recent stage, create, duplicate, rename, import, or recover a project from disk. |
| **MCP** | Read or edit the open StageMap project, capture the 3D view, and create a backup through a local MCP client. |

### From Resolume to the stage

```mermaid
flowchart LR
    A["Resolume Arena"] -->|NDI feed| B["Local bridge"]
    B -->|Video preview| D["Screens in the 3D scene"]
    A -->|Advanced Output XML| C["Crops in the pixel map"]
    C --> D
```

For a mapped NDI output, **Output Transformation** determines where StageMap reads pixels. **Input Selection** is kept as a reference. Cabinet profiles or project dimensions determine the 3D geometry. The importer reads rectangular slices from saved presets and flags transforms that need review. [Resolume Advanced Output](https://resolume.com/support/en/advanced-output)

The local preview handles up to four NDI sources. It uses SDR JPEG at up to 1280 px on the longest side and 25 fps, with alpha composited over black. Install the NDI runtime separately. [NDI documentation](https://docs.ndi.video/)

---

## Projects and recovery

The welcome screen shows recently used projects and the latest disk backup for projects missing from the current browser. StageMap saves changes in the browser and keeps versioned copies in `data/project-library/`. Use **Disk archive** to choose a specific revision, or **Export** to create a portable `.stagemap.json` file. [User guide](docs/guide.md)

![StageMap welcome screen showing the demo, last opened stage, and project library](docs/assets/stagemap-welcome.png)

## MCP

With a project open, register the local stdio server in Codex from the repository root.

```sh
npm run mcp:register
```

See the [MCP guide](mcp/README.md) for setup, tool descriptions, tab selection, and backup behavior.

---

## Development

| Directory | Contents |
| --- | --- |
| [`src/`](src/) | React UI, Three.js scene, pixel map, and project model |
| [`bridge/`](bridge/) | NDI receiver, MJPEG preview, XML import, and local archive |
| [`mcp/`](mcp/) | StageMap MCP server |
| [`tests/`](tests/) | Project, geometry, bridge, and MCP tests |

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r bridge/requirements.txt

npm run build
npm test
npm run test:bridge
npm run test:mcp
```

[GitHub Actions](https://github.com/vicco0x/stagemap/actions/workflows/ci.yml) builds the app and runs the three suites without an active NDI source. Font licenses are in [`public/fonts/`](public/fonts/).
