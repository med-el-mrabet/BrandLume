"""Merge translated keys into apps/web/messages/{en,fr,ar}.json.
Usage: python3 scripts/i18n/merge.py <keys.json>
keys.json: { "ns.path.key": {"en": "...", "fr": "...", "ar": "..."}, ... }  (ar falls back to en if missing)
A value of null deletes the key in every language."""
import json, sys
src = json.load(open(sys.argv[1]))
for lang in ("en", "fr", "ar"):
    p = f"apps/web/messages/{lang}.json"
    d = json.load(open(p))
    for path, vals in src.items():
        parts = path.split(".")
        node = d
        for k in parts[:-1]:
            node = node.setdefault(k, {})
        if vals is None:
            node.pop(parts[-1], None)
        else:
            node[parts[-1]] = vals.get(lang) or vals["en"]
    json.dump(d, open(p, "w"), ensure_ascii=False, indent=2)
    open(p, "a").write("\n")
print("merged", len(src), "keys")
