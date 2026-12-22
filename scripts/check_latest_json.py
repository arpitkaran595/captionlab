import json
import glob
import os

files = glob.glob('data/outputs/*/*.json')
latest_file = max(files, key=os.path.getmtime)
print(f"Latest JSON: {latest_file}")

with open(latest_file, 'r', encoding='utf-8') as f:
    data = json.load(f)

print("Checking words for U+FFFD:")
words_ufffd = [w for w in data.get('words', []) if '\ufffd' in w['word']]
print(f"Total words with U+FFFD: {len(words_ufffd)}")
for w in words_ufffd:
    print(" ", repr(w['word']), w['start'], w['end'])

print("Checking segments for U+FFFD:")
segs_ufffd = [s for s in data.get('segments', []) if '\ufffd' in s['text']]
print(f"Total segments with U+FFFD: {len(segs_ufffd)}")
for s in segs_ufffd:
    print(" ", repr(s['text']))

print("Total words:", len(data.get('words', [])))
print("Metadata:", data.get('metadata'))
