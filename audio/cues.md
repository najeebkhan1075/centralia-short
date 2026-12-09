# Centralia Mine Fire - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed lean (`render_cache.py` + `lean_mix.py` + ffmpeg limiter).
Voice = `voice/voice.wav` (avocado_v2:vdc_3756, speed 135), gain only. Music +3 dB standard section targets (ducked under speech), SFX events -6 dB under naive level, ambience beds unreduced.

## Master
- mix.wav: **-14.0 LUFS** integrated, true peak **-1.4 dBFS** (ffmpeg ebur128 verified; ceiling spec -1.2 dBTP), 48 kHz stereo 24-bit, exactly 69.498 s.
- Premaster -20.0 LUFS / TP -2.1; master gain +6.3 dB into ffmpeg alimiter (limit 0.84). Stems at +6.2 dB pre-limiter gain.
- Voice stem reference -20.13 LUFS before master gain.

## Music cues
| time s | cue |
|---|---|
| 0.00 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'everyone lived.' |
| 4.50 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.50 | full band: theme A3-A4 (cymbal) under busy coal town |
| 10.75 | action march: landfill burn, creeping seam, smoke, hot gasoline (theme repeats) |
| 33.55 | action: snare roll crescendo into the dead stop as the ground opens |
| 34.54 | DEAD STOP as the ground opens - music silent through the fall |
| 38.10 | warm return: pad Bb - F7, soft low brass, vibes for the root rescue |
| 45.20 | analogy: music-box theme A1 over the barbecue-coals analogy |
| 49.65 | attempts + buyouts: march returns, 6 whistlers, theme A1-A4 |
| 56.40 | DEAD STOP on demolished - held breath over empty lots |
| 57.80 | handful remained: warm pad returns over empty lots |
| 63.40 | callback: tidy-up / still burning golden, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 68.90 | final Bb chord on still burning, rings out to the end |

## SFX cues
| time s | frame | cue | what | kind | naive LU | applied LU | measured rel voice |
|---|---|---|---|---|---|---|---|
| 0.00 | 0 | amb_farm | Pennsylvania town air: breeze, birds (hook-setting-action) | bed | -29 | -29.0 | -29.0 |
| 34.54 | 1036 | amb_blast | sinkhole rumble bed (ground opened, gentle) | bed | -18 | -18.0 | -18.0 |
| 38.11 | 1143 | amb_farm2 | warm air returns (rescue-barbecue-buyouts-callback) | bed | -30 | -30.0 | -30.0 |
| 3.90 | 117 | bell_knock | crack clank as smoke rises (hook) | event | -8 | -14.0 | -14.0 |
| 4.32 | 129 | family_murmur | coal-town murmur, miners and townsfolk | event | -10 | -16.0 | -16.1 |
| 11.45 | 344 | warning_clank | landfill burn: fire clank + rattle at the pit | event | -7 | -13.0 | -13.0 |
| 38.11 | 1143 | release_clank | luckily: root grab whoosh + clink | event | -10 | -16.0 | -16.0 |
| 38.11 | 1143 | exploded_hit | cousin pulls Todd out: whoosh + thud | event | -6 | -12.0 | -12.0 |
| 56.40 | 1692 | house_wreck | demolished: house strain whoosh + soft thud | event | -5 | -11.0 | -11.0 |
| 50.42 | 1512 | doors_smash | flood attempt: water rushing at the fire | event | -5 | -11.0 | -11.0 |
| 62.37 | 1871 | fall_whistle | soil covering graffiti highway: earth whoosh | event | -6 | -12.0 | -12.0 |
| 39.29 | 1179 | cat_bell | tree root creak (gentle bell) | event | -16 | -22.0 | -22.0 |
| 63.23 | 1897 | chickens_gone | tidy-up murmur, one holiday | event | -13 | -19.0 | -19.3 |
| 34.54 | 1036 | impact_boom | sinkhole moment: soft thud, then quiet | event | -12 | -18.0 | -18.0 |
| 45.12 | 1353 | squeeze_creak | barbecue coals creak under floorboards | event | -9 | -15.0 | -15.0 |
| 47.12 | 1414 | hands_strain | floorboards strain: soft whoosh + creak | event | -10 | -16.0 | -16.0 |
| 54.43 | 1633 | empty_swell | relief swell as handful remained | event | -10 | -16.0 | -16.0 |
| 57.46 | 1724 | empty_pop | handful: pop + relief | event | -5 | -11.0 | -11.0 |
| 49.55 | 1486 | survived_clank | attempts begin: quiet brass clanks | event | -11 | -17.0 | -17.0 |
| 66.09 | 1983 | crater_steps | quiet steps in the empty town, still burning | event | -16 | -22.0 | -22.0 |
| 66.89 | 2007 | theatre_step | quiet town step 2/3, still burning | event | -16 | -22.0 | -22.0 |
| 67.69 | 2031 | theatre_step | quiet town step 3/3, still burning | event | -16 | -22.0 | -22.0 |
| 68.60 | 2058 | final_chime | soft triangle chime on the final chord | event | -12 | -18.0 | -18.0 |
