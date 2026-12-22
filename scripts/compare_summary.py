import json

with open('data/temp/diagnostics_result.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

print(f"{'Config':<55} | {'Time':<7} | {'15-32s':<8} | {'Total':<7} | {'U+FFFD':<6}")
print("-" * 90)
for k, v in data.items():
    print(f"{k:<55} | {v['elapsed']:>5.2f}s | {len(v['words_15_32']):>8} | {v['total_words']:>7} | {v['ufffd_count']:>6}")

print("\n--- Detailed text in 15s-32s for each config ---")
for k, v in data.items():
    txt = " ".join([w['word'] for w in v['words_15_32']])
    print(f"\n[{k}]:")
    print(f"  {txt}")
