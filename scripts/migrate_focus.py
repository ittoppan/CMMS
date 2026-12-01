import re, glob, os
root = r"C:\inetpub\wwwroot\cmms-tpt\frontend"
files = []
for dirpath,_,fs in os.walk(root):
    if "node_modules" in dirpath: continue
    for f in fs:
        if f.endswith((".tsx",".ts",".css")):
            files.append(os.path.join(dirpath,f))
repls = [
    ("focus:outline-none", "focus-visible:outline-none"),
    ("focus:border-", "focus-visible:border-"),
    ("focus:shadow-", "focus-visible:shadow-"),
    ("focus:ring", "focus-visible:ring"),
]
total=0
for fp in files:
    s=open(fp,encoding="utf-8").read()
    orig=s
    for a,b in repls:
        s=s.replace(a,b)
    if s!=orig:
        open(fp,"w",encoding="utf-8").write(s)
        total+=1
print("files changed:", total)