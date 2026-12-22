import json

json_path = 'data/outputs/e0ae98c1-5ad9-4808-bca3-652c379d8695/e0ae98c1-5ad9-4808-bca3-652c379d8695.json'
with open(json_path, 'r', encoding='utf-8') as f:
    data = json.load(f)

print('--- SEGMENTS ---')
for idx, seg in enumerate(data.get('segments', [])):
    print(f"Seg #{idx}: [{seg.get('start', 0):.2f}s - {seg.get('end', 0):.2f}s]")
    print(f"  avg_logprob: {seg.get('avg_logprob')}, no_speech_prob: {seg.get('no_speech_prob')}, compression: {seg.get('compression_ratio')}")
    print(f"  text: {seg.get('text')}")

print('\n--- ALL WORDS BETWEEN 14s and 35s ---')
for w in data.get('words', []):
    if 14.0 <= w['start'] <= 35.0 or 14.0 <= w['end'] <= 35.0:
        print(f"  [{w['start']:.2f}s - {w['end']:.2f}s] {repr(w['word'])} (conf: {w.get('probability', 0):.3f})")

print('\n--- ALL WORDS BETWEEN 44s and 51s ---')
for w in data.get('words', []):
    if 44.0 <= w['start'] or 44.0 <= w['end']:
        print(f"  [{w['start']:.2f}s - {w['end']:.2f}s] {repr(w['word'])} (conf: {w.get('probability', 0):.3f})")
