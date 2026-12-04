import re, sys, pathlib

root = pathlib.Path(sys.argv[1]).resolve()
p = root / "index.html"
s = p.read_text(encoding="utf-8")
marker = '            <article class="deck-card"'
head, cards = s.split(marker)[0], s.split(marker)[1:]
names = []
for c in cards:
    m = re.search(r'<h3 class="card-name">([^<]+)<', c)
    names.append(m.group(1).strip() if m else "")
if "Clause Check" not in names or "Sentinel" not in names:
    sys.exit("patch_04: cards not found")
if names.index("Clause Check") < names.index("Sentinel"):
    print("patch_04: already ordered")
    sys.exit(0)
blk = cards.pop(names.index("Clause Check"))
cards.insert(names.index("Sentinel"), blk)
out = []
for k, c in enumerate(cards, 1):
    n = "%02d" % k
    c = re.sub(r'<b>\d\d</b><i>\u2666</i>', '<b>' + n + '</b><i>\u2666</i>', c)
    c = re.sub(r'card-ghost" aria-hidden="true">\d\d<', 'card-ghost" aria-hidden="true">' + n + '<', c)
    out.append(marker + c)
p.write_text(head + "".join(out), encoding="utf-8")
print("patch_04: Clause Check moved ahead of Sentinel")
