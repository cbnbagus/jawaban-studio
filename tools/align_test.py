"""Forced alignment of a known script against a voice track (test helper only).
In production, ElevenLabs' /with-timestamps endpoint gives the timings directly."""
import json, re, sys, wave
from pocketsphinx import Decoder

NUM = {"3": ["three"], "4": ["four"], "23": ["twenty", "three"]}
SPECIAL = {"am": ["a.m."]}

script_path, wav_path, out_path = sys.argv[1:4]
text = open(script_path, encoding="utf-8").read()
display = text.split()

d = Decoder(samprate=16000, bestpath=False)

def spoken(tok):
    core = re.sub(r"[^\w']", "", tok).lower()
    if core in NUM:
        return NUM[core]
    if core in SPECIAL:
        return SPECIAL[core]
    core = core.replace("’", "'")
    return [core] if core else []

pairs = []  # (display_index, spoken_word)
for i, tok in enumerate(display):
    for w in spoken(tok):
        if d.lookup_word(w) is None:
            print("OOV:", w, file=sys.stderr)
        pairs.append((i, w))

d.set_align_text(" ".join(w for _, w in pairs))
with wave.open(wav_path, "rb") as wf:
    data = wf.readframes(wf.getnframes())
d.start_utt()
d.process_raw(data, full_utt=True)
d.end_utt()

segs = [s for s in d.seg() if s.word not in ("<s>", "</s>", "<sil>", "(NULL)") and not s.word.startswith("[")]
print("aligned", len(segs), "of", len(pairs), file=sys.stderr)
timing = {}
for (i, _), s in zip(pairs, segs):
    st, en = s.start_frame / 100, (s.end_frame + 1) / 100
    if i in timing:
        timing[i][1] = en
    else:
        timing[i] = [st, en]

words = []
for i, tok in enumerate(display):
    if i in timing:
        words.append({"text": tok, "start": round(timing[i][0], 2), "end": round(timing[i][1], 2)})
json.dump(words, open(out_path, "w"), indent=1)
print(words[:5], words[-3:], file=sys.stderr)
