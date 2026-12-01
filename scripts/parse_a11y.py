import json, glob
for f in sorted(glob.glob("docs/a11y-scan-*.json")):
    for enc in ("utf-8-sig","utf-16","utf-8"):
        try:
            d=json.load(open(f,encoding=enc))
            break
        except Exception:
            continue
    else:
        print("SKIP (unreadable):", f); continue
    vs=d.get("violations",[])
    print(f, "->", len(vs), "violations")
    for v in vs:
        print("   ", v["ruleId"], "|", v["impact"], "|", v["selector"][:40])