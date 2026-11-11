# StageMap user guide

## Open a project

Run **Start StageMap.command** on macOS. The launcher opens [StageMap](http://127.0.0.1:9010/). The first build needs an internet connection. **Stop StageMap.command** stops the local service.

The welcome screen shows the last project you opened, projects saved in this browser, and the latest disk backup for projects missing from this browser. Use **New project** for a blank stage, **Import project** for a `.stagemap.json` file, or **Try demo** for an editable Three Columns project with a built-in test pattern. Search by name and use the row controls to rename or duplicate a project. Click **Projects** in the editor to return to the welcome screen.

## Work in meters and pixels

1. Add a screen. In **Physical**, set its width and height in meters, LED resolution, position, and orientation. **Upright** and **Floor** set its orientation.
2. In **Mapping**, choose a source and enter the crop offset and size in pixels. You can also drag the crop in the pixel map or drag its lower corner to resize it.
3. Shift-click to select several screens. **Group** creates a group and selecting its row selects its members. Double-click the group name or use its pencil button to rename it. **Pack crops** arranges the selected crops in their source.
4. Use alignment, distribution, mirroring, or **Snap to grid** for physical positions. The lock excludes a screen from physical movement and alignment. Dimensions and crops remain editable.

In the 3D view, drag to orbit and scroll to zoom. Use **Pan 3D view**, middle-drag, or Space + drag to move the camera. Focus the view and use **WASD** and **Q/E** to move in three dimensions. **Move selection** drags screens in X/Y and objects in X/Z. Use **Frame selection**, **Front**, or **Reset camera** to find your bearings.

In the pixel map, scroll to zoom around the pointer. Use Space + drag or the hand tool to pan. The toolbar can fit the source, show it at 100%, or frame the selected crops.

## Connect Resolume over NDI

Install the NDI runtime on the Mac and allow local network access if macOS requests it. In Resolume, enable **Output → NDI** or configure named NDI outputs in **Advanced Output**. In StageMap, use **Add NDI source** and assign it in a screen’s **Mapping** tab. If the source list is empty, check that Resolume is sending and refresh the list.

StageMap detects the format of an active NDI source. When it differs from the map, **Scale crops to fit** adjusts the affected crops proportionally and keeps the physical layout. Preview uses SDR JPEG, up to 1280 pixels on the longest side and 25 fps, with alpha composited over black. Up to four NDI sources can be used concurrently. StageMap previews video while Resolume handles live output and audio.

## Import Advanced Output

1. Save the preset in Resolume. Open **Resolume** in StageMap, choose a saved preset and click **Read preset**, or use **Open XML**.
2. Bind each output to a StageMap video source. Review the screen matches suggested by slice ID, name, or output area. You can choose existing screens or create new ones.
3. Review warnings, select the slices to import, and click **Import into project**. Existing screen positions, rotations, and objects stay in place. New screens need their physical dimensions checked.
4. Use **Restore pre-import backup** to restore the prior project, or **⌘Z** to undo the import in the current editing session.

**Output Transformation** determines where the slice appears in the mapped NDI frame. **Input Selection** is retained as a reference. Virtual outputs are skipped and unsupported geometry is reported. Warped slices can be approximated by their rectangular output when supported. StageMap reads the preset for preview and keeps the original XML in Resolume.

## Set up LED cabinets

In **Cabinets** or the Resolume import dialog, add a profile with the native pixel dimensions of one cabinet and either its dimensions in mm or its pixel pitch. If both are provided, StageMap checks their consistency. Assign the profile to a screen and enter its cabinet columns, rows, and orientation.

Use **Calculate cabinets from 1:1 LED output** only if the slice’s output pixels correspond to native LED pixels. Scaled or partial slices need the actual cabinet count. The physical assembly determines the screen dimensions and native resolution. The video crop comes from the mapped source.

Screens linked to a profile update when the profile changes, preserving their centers, rotations, and crops. Unlink them to keep their current dimensions as independent values.

## Set up a continuous wall

Select a group of coplanar screens or select the screens directly. Open **Continuous wall**, create a wall, select a source containing the full image, and set its crop and fit (**Cover**, **Contain**, or **Stretch**). The mapping follows the physical bounds and gaps between screens. Disable the wall to return to the individual crops. A processor output with separately packed crops requires a separate full-image source for continuous wall preview.

## Save, export, and recover

Changes are saved in the browser and mirrored to versioned backups in `data/project-library/`. The editor reports browser save and disk backup status separately. **Export** or **⌘S** downloads the current stage as a portable `.stagemap.json` file.

In a new browser or at another address, the **Projects** list shows disk backups when the same local server and data directory are available. Open a backup to recover its latest version, or use **Disk archive** to choose a specific revision. A recovered copy keeps its pre-import Resolume backup when present. The source backup stays in the archive.

If another tab updates the project first, StageMap reports a conflict. Use **Continue in a copy** or **Export current work** to keep your edits. **⌘Z** undoes an edit, **⌘⇧Z** redoes it, and **⌘D** duplicates selected items.

## Related guides

- [3D objects and DJ booth](objects-3d.md)
- [MCP setup and tool reference](../mcp/README.md)
- [Resolume Advanced Output](https://resolume.com/support/en/advanced-output)
- [Resolume NDI inputs and outputs](https://resolume.com/support/en/NDI_inputs_and_outputs)
- [NDI receiver documentation](https://docs.ndi.video/all/developing-with-ndi/sdk/ndi-recv)
