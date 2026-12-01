import json
d=json.load(open(r"C:\inetpub\wwwroot\cmms-tpt\docs\lighthouse-pwa.json", encoding="utf-8"))
cats=d.get("categories",{})
pwa=cats.get("pwa",{})
print("categories:", list(cats.keys()))
print("PWA score:", pwa.get("score"))
audits=d.get("audits",{})
for k,v in audits.items():
    if v.get("score") not in (1,None) and v.get("scoreDisplayMode") not in ("notApplicable","informative"):
        title = str(v.get("title",""))
        if any(t in (k+" "+title).lower() for t in ["pwa","installable","service-worker","manifest","offline","splash","themed","viewport","maskable","icon"]):
            print(f"- {k}: {v.get('score')} | {title}")