# Centralia Mine Fire picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 69.498 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.315, 2: 9.484, 3: 13.771, 4: 16.862, 5: 22.117, 6: 27.542, 7: 32.541, 8: 38.109, 9: 41.684, 10: 45.116, 11: 49.545, 12: 54.43, 13: 58.802, 14: 63.231, 15: 66.094}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: Toronto airport
SETTING_END = SENT[2]                    # wrong-part sentence
HOOP = SENT[2]
SLIP = 11.454                            # burned the landfill, fire whoosh/clank
BURST = 38.109                           # Luckily, grabbed root
BURST_SENT = 41.684                      # Unluckily, furnace
BLAST = SENT[8]                          # luckily: cousin pulls Todd out
WALL = 56.4                             # houses demolished thud
GALLONS = 50.416                         # flood attempt: water rushing
WAVE = 62.369                            # soil covers graffiti highway whoosh
TEA = 39.289                             # tree root creak (gentle)
WAKE = SENT[14]                          # tidy up for one holiday murmur
SNAP = 34.536                            # ground opened: sinkhole thud, then quiet
DIED2 = SENT[15]
LUCKILY = 38.109
UNLUCKY = 41.684
VAT = SENT[10]                           # barbecue coals analogy
HOOPS = SENT[10]
STRAIN = 47.124                          # floorboards creak over coals
BALLOON = SENT[12]                       # handful remained swell
POP = 57.464                             # handful pop
AFTER = SENT[11]                         # attempts: march returns / consequence
CENTURY = SENT[15]
THEATRE = SENT[15]                       # still burning callback steps
STILL = SENT[15]
END = DUR

# music dropout: dead stop as the ground opens, silent through the
# fall, returning on Luckily / the root rescue.
QUAKE = 34.536                           # ground opened (music dead stop)
DROPOUT_START = QUAKE
RETURN = SENT[8]                         # Luckily, he grabbed a root
CRASH = SNAP
BOWL_ANALOGY = SENT[10]
LAKE = SENT[14]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
