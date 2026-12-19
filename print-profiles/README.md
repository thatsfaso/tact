# Print profiles

Ready-made slicer settings for Tact pages, so nothing has to be worked out by
hand. Import the one that matches your slicer, select it, and print.

Everything Tact makes, story pages, cards and labels, is already standing on its
bottom edge in the file. That position gives the roundest dots, because their
curve is drawn by the nozzle and not by the layers, and it lets a card have
something to touch on both sides. It also means a tall piece on a narrow foot,
so the brim matters more than anything else here.

## What these profiles set

| Setting | Value | Why |
|---|---|---|
| Layer height | 0.2 mm | standing, a dot is 8 layers tall and its curve lies inside each layer |
| Perimeters | 3 | they fill the 2 mm plate by themselves |
| Top and bottom layers | 3 | only the edges of the piece |
| Infill | 15 % | almost nothing is left to fill |
| Supports | off | they would scar the dots, even if the slicer suggests them |
| Brim | 8 mm | holds up to 150 mm of height on a foot 2 mm deep |
| Print speed | 40 mm/s | slower gives cleaner small features and shakes the piece less |

With these values PrusaSlicer estimates about five and a half hours and 58 g of
PETG for a story page. Your printer will differ. These settings come from
calculation and from the slicer: test prints of the 2 mm pieces are still under
way, so start small, with a label or a single card.

## Files

| File | Slicer |
|---|---|
| `tact-orcaslicer.json` | OrcaSlicer, Bambu Studio |
| `tact-prusaslicer.ini` | PrusaSlicer, SuperSlicer |
| `tact-cura.curaprofile` | UltiMaker Cura |

## Importing

**OrcaSlicer or Bambu Studio.** File, Import, Import Configs, then pick the
`.json`. It appears in the process dropdown as "Tact Braille page".

**PrusaSlicer or SuperSlicer.** File, Import, Import Config, then pick the
`.ini`. Switch to Expert mode if the profile does not appear.

**Cura.** Preferences, Configure Cura, Profiles, Import, then pick the
`.curaprofile`.

## After importing

Load the `.stl`, do not rotate, lay down or scale it, and slice. The bed must be
at least 180 x 180 mm, to leave room for the brim, with 150 mm of height for a
story page. If the foot will not stick, clean the bed, then raise its
temperature by five degrees.

Imported an older version of these profiles (0.12 mm layers, 5 mm brim)? Import
them again: those were for pages lying flat.

## Materials

Start with **PLA**. It is cheap and forgiving, and it tells you whether the
settings are right before you spend a difficult filament on it.

Move to **PETG** once that works. It survives handling and does not soften in a
warm room, which matters for something a child will hold repeatedly.

**TPU** bends instead of snapping, but it is the hardest to print, even more so
standing up. Leave it until the other two have worked. With TPU, drop the speed
to 20 mm/s and turn retraction down.

These profiles are tuned for PLA and PETG at a 0.4 mm nozzle. TPU needs the
speed change above.
