# Epure 1.0 Beta

Epure is an offline engineering drawing app for Windows. Enter a part's dimensions or trace two views to build orthographic projections, sections and surface developments. Rotate the model in 3D, follow the compass-and-straightedge construction, or print a light guide for drawing by hand.

[Download for Windows x64](https://github.com/kiran-why/Epure/releases) · [First drawing](#your-first-drawing) · [Sketch tools](#sketch-tools) · [Printing and export](#printing-and-export) · [Examples](#example-files) · [Build from source](#build-from-source)

![Three linked views of a cone intersecting a cylinder, with numbered points and construction lines in Epure](assets/epure.png)

## Install

1. In [Releases](https://github.com/kiran-why/Epure/releases), open **Epure 1.0 Beta** (`v1.0.0-beta.1`) and download `Epure-1.0.0-beta.1-Windows-x64.zip`.
2. Extract the entire ZIP and run **Epure.exe** on Windows 10 or 11 x64. If Windows reports a missing runtime, install [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/).
3. Select **EN** in the upper-right corner for English or **RU** for Russian. Once the runtime is installed, Epure works offline.

> **Beta limitations**
>
> Start with a supplied exercise or a template under **Your dimensions**. Complex outlines and cuts in **Start fresh** may need manual correction. Some dimensions were estimated from photos. Check diameters, distances and print scale against your handout before submitting a drawing. See [Known assumptions](#known-assumptions) for details.

## Your first drawing

1. Open **Variants** and select your handout number. Epure starts on Variant 9. The catalogue has 33 sheets across Variants 4, 9, 13, 15, 21 and 24. Album 1 covers geometric constructions and Album 2 covers machine parts. Gaps in the numbering match the available handouts.
2. Choose a sheet and open **Parameters**. Enter dimensions in millimetres using a decimal point or comma. To work from your own measurements, choose a template under **Your dimensions**. **Paste table** accepts coordinates copied from Excel.
3. Check the result in **Drawing**. The four-node button reveals draggable points. Hold **Shift** for finer adjustments. If an edit produces invalid geometry, the last valid drawing stays visible.
4. Open **Construction** to follow the drawing steps. In **3D**, drag to rotate the model and use the **Cut** slider to inspect the interior.
5. Open **Sheet**, check the paper size and scale, then select **PDF**. To save an editable project, press **Ctrl+S** and choose a JSON file.

Click the Epure logo to return to the catalogue. **Continue** reopens the last exercise. Epure automatically saves the last valid settings for each sheet on this computer. Save separate JSON files to keep multiple revisions.

### Projections and point labels

Exercise 1.1 draws the pyramid in three orthographic views. Exercise 1.2 draws its isometric view on a separate sheet. Both use the same coordinate table for vertices A, B, C and D. Editing, resetting or loading coordinates affects both sheets. Each keeps its own title block and print settings.

On the drawing and the sketch grid, positive X points left and positive Z points up. Positive Y points down in the top view and right in the left view. The 45° line transfers depth between those views.

| View | Position on the grid | Plane | Projection of vertex A |
| --- | --- | --- | --- |
| Front | Upper left | XZ | A₂ |
| Top (plan) | Lower left | XY | A₁ |
| Left | Upper right | YZ | A₃ |

A subscript identifies the view. A prime distinguishes separate points in space. For example, two points on a sphere may coincide as **3** in the front view and appear as **3** and **3′** in the top view. When projections coincide, parentheses mark the hidden point. At a tangent, Epure draws a single point.

Older sketches retain their numeric coordinates. A sketch made in a build where X pointed right can appear mirrored. In part templates, follow the field hints for offsets measured from the local centre.

## Sketch tools

Choose **Start fresh** to draw directly on the grid. Use **From views** when the handout gives projections, or **Shapes** to build the part from solids.

### Build three projections from two views

1. Open **Start fresh → From views**. A new sketch starts in **Front XZ**. Hover over another view to preview the first point and its coordinates. Click to place the point and activate that view in one action. Close to an axis, the current view stays active.
2. Draw the outer silhouette. For a rectangle, select opposite corners. For a polygon, place the vertices in order. The last vertex connects to the first automatically. You can paste exact coordinates from a table or hold **Shift** to draw between grid marks.
3. Move to **Top XY** or **Left YZ**. The current tool stays selected. You can also use **Second view**. Dashed lines transfer shared dimensions. If the views have different scales, Epure aligns the shared dimension to the first view. Choose **Exact input** to require matching dimensions.
4. Choose **Through cut**, then the view and cut type. For a blind recess, set the side and depth. For **Opposed notches**, specify the thickness of the central web and draw the profile once. Use **Another cut** for additional openings.
5. Turn on **Constructions** to inspect points and auxiliary lines. Select **Three projections** for the printable drawing. Check the remaining material in **3D**.

A cut that misses the part or removes it entirely stays in the project as a draft. Move the profile or adjust the part until the cut intersects the material. Drafts are saved in JSON.

While you trace a polygon, the vertices stay where you place them. Grey dashed lines preview alignment. If the closing segment crosses another edge, keep adding vertices along the outline. The solid reappears when the polygon can close cleanly.

**Two silhouettes can describe more than one solid.** Automatic mode recognises some common combinations, such as two circles for a sphere or a circular base and a triangle for a cone. **Common volume** keeps the material consistent with both silhouettes. Use cuts to define openings and sections to check the result.

The grid and zoom stay fixed while you draw. Press **0** to fit all three views, including negative coordinates, both Y scales and the photo overlay.

### Trace a photo

In **Photo**, use the ruler to measure a known segment, then choose **Set length** to calibrate the image. Measurements from a perspective photo are approximate. To bring an outline into a sketch, follow these steps.

1. In **Start fresh**, select a view and choose **Photo on grid**. Open a JPEG, PNG or WebP image up to 25 MB. Mark both ends of a known segment and select **To grid**. Enter the length in millimetres and the coordinates of the first point. Choose **Horizontal** or **Vertical** to correct rotation.
2. Select **Apply to grid → Trace from photo**. Drag a box around one silhouette with a small margin. Keep text and neighbouring views outside the box. Use the wheel to zoom and right-drag to pan.
3. Check the preview on the right. Adjust sensitivity or select a circle, diamond, rectangle or custom outline. Enter the dimensions from the handout and choose **Place on grid**.
4. For the next view, choose **Second view → Trace from the same photo**. Epure keeps the scale. Recalibrate each view separately if perspective distortion is significant. To trace manually, hold **Alt** and drag with the left mouse button to move the overlay.

Epure extracts one closed outer outline at a time. Check slots, holes and dimensions separately, especially if the photo contains hatching, handwritten notes or gaps. Processing takes place locally. JSON projects and PDF exports contain the geometry without the source photo.

### Place and edit points

- Select **Points**. Choose **Near**, **Far** or **Pair** to pick surfaces along the viewing direction. Click the material or an edge. Click repeatedly to cycle through coincident points.
- Drag a point to see its projections move in the other two views. Hold **Shift** to disable edge snapping. **Delete** removes the selected point, **Reset points** restores automatic points and **Esc** returns to shape editing. The project remembers manual points and exclusions.
- In the sphere exercise, dragging a vertex changes the cut. Dragging an intermediate point along an edge leaves the part unchanged. Zoom in or choose **Spread across views** for crowded labels.
- In supported exercises, **Edit in Start fresh** creates a copy using the current dimensions. You can save an existing sketch before replacing it. Press **Ctrl+Z** immediately after the transfer to restore the previous sketch.

### Combine shapes

Open **Start fresh → Shapes** and choose a view. Hover over a tool to see its name.

| Toolbar row | Tools |
| --- | --- |
| 1 | Sphere, hemisphere, ellipsoid, cylinder, cone, truncated cone |
| 2 | Box, prism, pyramid, torus, tube, solid of revolution |
| 3 | Closed profile, polyline, rectangle, circle, ellipse, arc |

Use two clicks or one drag to set the centre and radius, or the opposite corners of a rectangle. You can also choose **Place at origin** or type a radius. For a circle, point 1 moves the centre and point 2 sets the radius.

Leave the depth at zero for a flat closed profile. Enter a positive or negative depth to extrude it. For a solid of revolution, draw a closed profile on one side of the axis. A profile on XZ rotates around a line parallel to Z.

To add another shape, select its icon and choose **Add**, **Subtract** or **Intersect**. Use the list to revisit earlier shapes. Each sketch holds up to 16 contours. Right-drag to pan and scroll to zoom.

The selected shape appears bright and the previous part appears grey. **Constructions** shows the result with points and auxiliary lines. Use **Sheet** to choose which lines to print.

#### Example — position a sphere on an existing part

Open `projects/sketch-pair.json` with **Ctrl+O** or try the following steps.

1. Draw a rectangle in the front view. Set **Start on Y** to 10 mm and **Depth** to 30 mm.
2. Choose **Sphere** and place the centre in the same view. As you adjust the radius, dashed outlines preview the sphere in the two adjacent views.
3. The part extends from Y = 10 to Y = 40 mm, so the sphere initially sits halfway through it at Y = 25 mm. To change only its depth, drag the centre arrow in the top or left view, or enter **Centre on Y**. The front outline stays in place.

The next extrusion inherits the part's starting position and depth. **Ctrl+Z** undoes an entire drag in one step.

### Intersect two surfaces

For a cone, cylinder or truncated cone, **Axis tilt** offsets the apex or upper base. Enable **Constructions** to inspect the intersection. If both surfaces have circular sections at intermediate heights, Epure draws the auxiliary circles and their intersection points.

Change **Section intervals** to adjust the number of levels. In **Points**, drag an intermediate point along the intersection curve. The paired points and auxiliary circles move together. The geometry fixes the end points at tangencies.

For solids with differently oriented axes or flat faces, Epure finds shared edges from the 3D mesh. The approximation of curved surfaces depends on mesh resolution.

### Cut an inclined section through a sphere

1. On XY, choose **Sphere**, leave Z at 0, enter a radius of 40 mm and press **Enter**.
2. Choose **Cylinder → Subtract**. Set the start on Z to −45 mm, the height to 90 mm and the radius to 12 mm. This creates a through hole of Ø24 mm.
3. Choose **Two-point section**. On XZ, draw a line from (45, −15) to (−45, 15). The cutting plane passes through the line perpendicular to the selected view.
4. The drawing shows the removed section A–A at the same scale as the views. **Section only** keeps the whole model. To remove material in the projections, 3D view and STL export, choose which side to keep. Left and right follow the direction from point 1 to point 2. Epure applies cutting planes after the solid operations.

The files `sketch-sphere.json`, `sketch-section.json` and `sketch-half.json` in `projects/` illustrate these stages. For other examples, open `sketch-revolve.json` or `sketch-plate.json`.

## Surface developments

### From a sketch

1. Build a right circular cone or cylinder, either with **Shapes** or from two silhouettes.
2. Select **Two-point section** and draw a line across the axis that crosses every generator. For a cone, keep the portion with the base. In **Section only**, the development covers the surface from the base to the cut while the 3D model remains whole.
3. Select **Development** and choose the number of divisions and the transfer method. Epure saves these settings, the cut line and the selected sheet. Choose **Three projections** to return to the views and section A–A.

### From handout dimensions

Open Exercise 5 in Variant 9 or 21, or choose **Your dimensions → Development**. Select the solid, then enter the base diameter, full height, cut angle and distance from the angle vertex to the axis along the base. A negative angle changes the side from which the distance is measured.

For a horizontal cut, select **Cut height** and enter the radius and height on the axis. Switching input methods preserves the cutting plane. Use **Compass chord** to step off chords by hand or **Arc length** to transfer the developed length without allowances.

## Title pages

Select **Title page** beside an album name. Fill in the institution, department, heading, subject, signature labels, group, names and year. On first use, the editor copies the group and names from the most recent title block. Leave fields blank to fill them in by hand. The suggested subject for Album 2 is editable.

The default sheet is A3 with 20 mm capitals and a 75° slant. The light lettering follows the sample sheet. Type A and Type B use the proportions and stroke widths in GOST 2.304-81. Letters consist of individual strokes. Ruling marks letter height, slant and the centre of the frame. Long lines shrink to fit.

**PDF** saves the title page separately. Select **Include in PDF for album** to prepend it when exporting that album from the catalogue. Each album shares its title-page settings across variants on this device.

## Printing and export

- **Paper and frame.** In **Sheet**, choose A4, A3 or A2. **By album** gives Album 1 a blank title block and Album 2 a filled one. You can also select the block manually, keep only the border or omit the frame. Check the displayed scale, since Epure can enlarge small parts or reduce a drawing to fit.
- **Tracing.** **For tracing** uses 0.12 mm lines at 42% ink density by default. Print at actual size (100%) with page fitting, headers and footers disabled. On a 1:1 sheet, verify a known length with a ruler.
- **Line visibility.** Clear **Print projectors** to hide thin projection lines in the preview, PDF, SVG and PNG. **Print auxiliary constructions** controls construction geometry separately. Both layers remain available in the editor.
- **Batch export.** **Apply to this variant** copies the paper size, print settings, names and group. Each sheet keeps its scale, designation and working layers. The PDF button beside an album exports all its sheets with their current settings.

Click the arrow beside **PDF** for additional formats. Exports include the complete solution, even when you are viewing an intermediate construction step.

| Format | Contents |
| --- | --- |
| PDF | A printable sheet or an album |
| SVG, PNG | The sheet as vector artwork or a 300 dpi image |
| DXF | Geometry in millimetres at 1:1, using the working layers |
| STL | The 3D mesh for solid models |
| JSON | An editable project, including draft cuts and manual point edits |

### Keyboard shortcuts

| Keys | Action |
| --- | --- |
| F11 | Toggle full screen |
| F / Esc | Hide or restore panels. In full screen, Esc exits full screen first |
| F1 | Open help |
| 1 / 2 / 3 / 4 | Switch to Drawing, 3D, Photo or Sketch when available |
| 0 | Fit the drawing or the three sketch views |
| Ctrl+O / Ctrl+S | Open or save a JSON project |
| Ctrl+Z / Ctrl+Y | Undo or redo |
| Ctrl+P | Print |

## Example files

The Windows ZIP includes `pdf/`, `projects/`, `svg/` and `dxf/` alongside `Epure.exe`. In a source build, these folders appear under `output/` after you run the sheet generator. The examples use the original dimensions. Export new files after changing any values.

| File in `pdf/` | Contents |
| --- | --- |
| `Epure.pdf` | All 33 exercise sheets in variant order |
| `Epure-09.pdf` | Six construction sheets and three part drawings for Variant 9 |
| `Epure-09-Review.pdf` | Dimensioning notes for the three parts in Album 2 and section A–A |
| `Epure-09-2-1-AA.pdf` | Section A–A with a 50 mm scale check |
| `Epure-09-trace-no-guides.pdf` | Tracing sheets with projectors hidden and auxiliary constructions visible |
| `Epure-09-Sketch.pdf` | Exercises 2–5, with projects `sketch-09-2.json` through `sketch-09-5.json` |
| `Epure-15-Album-2.pdf` | Two part drawings for Variant 15 |
| `Epure-21.pdf` | Six sheets including a separate isometric drawing |
| `Epure-Housing.pdf` | A housing with a cavity from Your dimensions |
| `Epure-Intersections.pdf` | Exercise 4 from Variants 9, 15, 21 and 24 |
| `Epure-Views.pdf` | Two-view construction, through cut, cone and sphere |
| `Epure-Sketch.pdf` | Eight examples with editable projects |
| `Epure-Section.pdf` | An inclined section of a drilled sphere and a cutaway |
| `Epure-Title-1.pdf`, `Epure-Title-2.pdf` | Title pages with blank names and group fields |
| `Epure-Title-1-ruled-trace.pdf` | A light title page with lettering guides |

## Known assumptions

Check these values against your handout before printing. The layout check can detect overlapping labels, but it cannot verify a measurement taken from a photograph.

- **Variants 9, 15 and 21.** The coordinate table shows “5” inside it. Epure uses the variant number in the heading and the coordinates from the same photo.
- **Variant 9.** Notch dimensions were estimated from annotations. The opposed notches assume a 5 mm web. Several dimensions in Album 2 are approximate.
- **Variant 21.** The prism and cut cylinder use estimated proportions. In Exercise 4, the diameters are 50 and 25 mm. The 40 mm overall height is an editable estimate.
- **Exercise 5, Variants 9 and 21.** The handouts omit dimensions. The defaults come from a notebook example with an 80 mm diameter, a 40° angle, a 70 mm distance to the axis and an assumed height of 80 mm. The handwritten height is unclear. With these values the cut rises above an 80 mm cylinder, so changing the default cone to a cylinder sets the height to 100 mm.
- **Variant 15.** The top view is missing from Exercise 4. You can change the base shape.
- **Variant 13.** With a centre distance of 62 mm and a 30° angle, the fork length is 119.69 mm. If you specify 125 mm as the overall length, Epure recalculates the centre distance.
- **Variant 4.** The designation of the stepped shaft is provisional.
- **Sections.** Mesh resolution limits the precision of sections through compound curved solids. For a longitudinal section through a stiffening rib, use the matching part template. The general sketch editor hatches all material crossed by the cutting plane.

To [report an issue](https://github.com/kiran-why/Epure/issues), include the variant and exercise numbers, dimensions, expected result and a screenshot with personal details removed.

## Build from source

The Windows build requires Node.js with native TypeScript support (tested with Node.js 26.x) and the 64-bit .NET Framework compiler. The first build needs access to npm and NuGet. Run these commands from the project root in **Git Bash**.

```bash
npm ci
npm run check
npm run language
npm test
npm run check:print
EPURE_PUBLIC=1 npm run windows
npm run sheets
```

In **PowerShell**, use `npm.cmd` instead of `npm`. Set `$env:EPURE_PUBLIC = '1'` before running `npm.cmd run windows`.

The build writes `Epure.exe` next to `package.json`. If the executable is in use, the new copy goes to `output/windows/Epure.exe`. The sheet generator writes examples to `output/`.

The public build excludes student photographs and handout scans. Set `EPURE_PUBLIC=1` when building for distribution to exclude local reference photos even if they exist on your computer. Users can still open their own images in **Photo**.

To check a Windows build, run the following in PowerShell. The self-test uses an isolated profile and checks drawing generation, 3D rendering, tracing, project import and PDF export. A successful run returns exit code 0.

```powershell
$test = Start-Process .\Epure.exe -ArgumentList '--self-test' -Wait -PassThru
$test.ExitCode
```

## Credits

The Epure wordmark uses [Crimson in Patorjk's Text to ASCII Art Generator](https://patorjk.com/software/taag/#p=display&f=Crimson&t=Epure&x=none&v=4&h=4&w=80&we=false&ft=thedraw) in TheDraw mode with colour disabled. Drawings use [OpenGOST](https://github.com/ingenium-am/open-gost-arm). Third-party licences and notices are in [licenses/](licenses/).
