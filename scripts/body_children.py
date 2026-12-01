import re

html = open("/tmp/dash.html", encoding="utf-8").read()
body = html.find("<body")
seg = html[body:body + 6000]
# list direct children of body
children = re.findall(r'<(/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"]|"[^"]*")*?)(/?)>', seg)
for slash, tag, attrs, selfclose in children:
    cls = re.search(r'class="([^"]*)"', attrs)
    print(("/" if slash else "") + tag, "|", (cls.group(1)[:90] if cls else "")[:90], "|", (attrs[:80] if not cls else ""))
