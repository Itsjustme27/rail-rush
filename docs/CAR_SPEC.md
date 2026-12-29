# What a new car file must look like

`tools/cars/prep_clean.py` turns such a file into raw parts, `tools/cars/pack.mjs` makes `assets/car_<id>.bin` from them.

- glTF binary, metres, nose +z, up +y, the car's left +x, tyres on y = 0. One object `Body`, no wheels, brakes or steering wheel (the game adds them), no pictures.
- Round wheel openings lined with `Arch`: the wheel centres are measured from them.
- 60 000 to 95 000 triangles, smooth normals, separate glass, hollow exhaust tips (`Exhaust`).
- Materials by name: `Paint_Main` (recolourable), `Paint_Stripe`, `Carbon`, `Plastic`, `Piano`, `Frit`, `Gap`, `Arch`, `Under`, `Glass`, `Lens`, `Lens_Red`, `Lamp_Black`, `LED`, `LED_Red`, `Lamp_Amber`, `Mesh_Hex`, `Plate`, `Chrome`, `Exhaust`, `Trim`, `Seat`. `Carbon` and `Mesh_Hex` need texture coordinates of 1 unit per metre.
- No brand names, logos or lettering.
- Wheel donor, paint colour, plate and wheel radii of each car are in the table `CARS` of `prep_clean.py`.
