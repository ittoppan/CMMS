import re, io

p = "frontend/app/(dashboard)/layout.tsx"
src = open(p, encoding="utf-8").read()
for m in re.finditer(r'<nav[^>]*>', src):
    print("NAV OPEN:", m.group(0))
for m in re.finditer(r'</nav>', src):
    print("NAV CLOSE")
for m in re.finditer(r'aria-label=\{?"([^"]*)"', src):
    print("ARIA:", m.group(1))
for m in re.finditer(r'<header[^>]*>', src):
    print("HEADER OPEN:", m.group(0))
