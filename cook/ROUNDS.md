# Cook ledger: Gingerbread Village Explore

Started: 2026-12-06 13:13 +07:00
Time: floor none | cap about 3h (until about 16:15)
Bar: composition 99 | light 99 | color 99 | materials 99 | detail 99 | motion 9/10
Calibration offset: none yet
Usage: not readable
Gate: stills approved no | final render not needed (deliverable is the playable game)
Best so far: none yet

## Decisions

- 13:20 Interiors render as separate THREE scenes swapped into the render pass, so rooms stay bright and cheap and the outside fog does not leak in.
- 13:20 Lamp light pools are additive ground decals instead of real point lights, to keep the light count low for weak GPUs.
- 13:20 No celebration particles (slop ban list). The win state turns on string lights and the tree star, like R09.
- 13:20 Shapes for the 7 houses come from the Workshop shapes (cozy, tall, wide, tiny) so the street varies like R08.

## User feedback inbox

- 13:13 "improve the 3d maybe we can explore the world? then go get canday in the house" | round 1 | open

---

## Round 1 (stills cook/stills/r01, compare cook/compare/r01)

Built Explore mode: third-person walk, ring of 7 fancy houses, forest path with lamps, enterable rooms with 5 candy each, string lights, HUD, touch joystick.
Critic scores (fresh subagents, eyeballed from side-by-sides), composition/light/color/materials/detail:
S01 45/35/35/40/25 | S02 50/45/50/40/30 | S03 50/40/45/40/30 | S04 45/30/40/30/30 | S05 20/30/35/30/20 | S06 45/40/45/35/30 | S07 30/35/40/20/20 | S08 35/45/50/35/30 | S09 35/25/30/30/25
Weakest: S05 and S07 (bloom blowout, plain tree, unreadable pickups).
Measured bug from playtest: walking into a door did not enter. Cause: lookAt gave an equivalent Euler with rotation.y flipped, so door checks, props and collision used the wrong yaw.

## Round 2

- 13:35 Fixed house yaw (set rotation directly). Door props now sit beside doors instead of in front.
- Bloom 0.7/0.85 to 0.45/0.95, moon and lamp bulbs dimmed, aurora toned down, hemisphere 0.9 to 0.7.
- Big tree rebuilt: 5 tiers with snow rims and caps, 34 glossy ornaments, 140-bulb spiral garland.
- Room: darker walls, cooler fire, mantle candy stripe and icing drips, armchair, shelves moved off the wall, smaller pickups.
- Playtest (measured): enter, collect 5, house lit, exit all pass. Found re-entry when the key stays held; fixed by waiting for input release after a door. Exit camera clipped into the house; it now starts beside the kid.

## Round 3 (stills r03)
Round 3 critics (eyeballed): S01 62/50/52/40/35 | S02 55/55/58/42/35 | S03 55/52/55/40/32 | S04 60/62/65/45/42 | S05 40/50/55/40/30 | S06 50/35/40/35/25 | S07 30/25/30/25/20 | S08 40/40/45/40/30 | S09 50/30/35/35/30

## Rounds 4-6

- Fire light moved off the bricks and dimmed, flames less hot, ceiling beams, per-pickup sizes so table and shelf candy stop clipping jars.
- Warm light pools at every door (brighter once lit), gumdrops raised above ridge snow, dimmer star and lamp bulbs, softer aurora.
- Tree snow rings and then lumps both read as floating plates from low angles; removed, tier caps kept.
- S07 and S08 cameras moved off props.
- Win state: brighter, larger string light bulbs, stronger house lights and door pools.

Round 6 critic (one fresh subagent, eyeballed): S01 62/40/45/45/38 | S02 55/50/52/42/35 | S03 55/45/50/40/35 | S04 65/60/62/50/48 | S05 40/50/55/45/35 | S06 55/40/48/38/30 | S07 65/62/60/45/50 | S08 45/45/50/42/38 | S09 60/45/48/45/38

## Stop

Stopped after round 6. The 99 bar is not reachable with code-made, real-time art; scores rose from about 35 to about 50 on average. Open critic notes: colder snow than the refs, plainer house facades, S05 framing, lanterns on lamps, closed doors.
Measured: playtest walk, enter, collect 5, house lit, exit, no re-entry all pass; type check and build pass; Workshop loads with no console errors. Not measured: frame rate on a real GPU (only software GL here, about 6 fps).
