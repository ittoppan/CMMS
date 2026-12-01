import re

for path, name in [("/tmp/sp.html", "spare_parts"), ("/tmp/rv.html", "repair_view")]:
    html = open(path, encoding="utf-8").read()
    navs = [(m.start(), m.group(0)) for m in re.finditer(r'<nav[^>]*>', html)]
    print("=====", name, "navs:", len(navs))
    for pos, tag in navs:
        if "Breadcrumb" in tag or True:
            start = max(0, pos - 200)
            snippet = html[start:pos + 150].replace("\n", " ")
            print("NAV:", tag.strip()[:120])
    # breadcrumb occurrences
    for m in re.finditer(r'aria-label="Breadcrumb"', html):
        pos = m.start()
        start = max(0, pos - 250)
        snippet = html[start:pos + 60].replace("\n", " ")
        print("BCRUMB SNIPPET:", snippet)
        print("-----")
