html = open("/tmp/dash.html", encoding="utf-8").read()
idx = html.find("cmms-mobile-app-bar")
n = 0
while idx >= 0:
    start = max(0, idx - 120)
    print("IDX=%d" % idx)
    print(html[start:idx + 260])
    print("======")
    idx = html.find("cmms-mobile-app-bar", idx + 1)
    n += 1
print("TOTAL_LEN=%d" % len(html))
print("HAS_header_appbar=" + ("<header" in html and "cmms-mobile-app-bar" in html))
print("HAS_div_appbar=" + ('<div' in html and "cmms-mobile-app-bar" in html))
print("HAS_header_any=" + ("<header" in html))
print("HAS_main=" + ("<main" in html))
m = re.search(r'<html[^>]*>', html) if (re := __import__("re")) else None
print("HTML_TAG=" + (m.group(0) if m else "NOT FOUND"))
mt = re.search(r"<title[^>]*>(.*?)</title>", html, re.S)
print("TITLE=" + (mt.group(1).strip() if mt else "NOT FOUND"))
