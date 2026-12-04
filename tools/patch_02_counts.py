import re, sys, pathlib

root = pathlib.Path(sys.argv[1]).resolve()
p = root / "index.html"
s = p.read_text(encoding="utf-8")
if "<i>/</i>10" in s:
    print("patch_02: already done")
    sys.exit(0)

parts = s.split('            <article class="deck-card')
out = [parts[0]]
for i, blk in enumerate(parts[1:], 1):
    n = "%02d" % i
    blk = re.sub(r'<b>\d\d</b><i>\u2666</i>', '<b>' + n + '</b><i>\u2666</i>', blk)
    blk = re.sub(r'card-ghost" aria-hidden="true">\d\d<', 'card-ghost" aria-hidden="true">' + n + '<', blk)
    out.append(blk)
s = '            <article class="deck-card'.join(out)

s = s.replace('Nine builds across', 'Ten builds across', 1)
s = s.replace('<b id="deckIndex">01</b><i>/</i>09', '<b id="deckIndex">01</b><i>/</i>10', 1)

names = ["TANDEM-SIM", "RTOS Task Scheduler", "DC Circuit Analyzer", "Parallax Research",
         "IMU Robotic Arm", "ClearShift", "Clause Check", "Sentinel",
         "Heat Management System", "Smart Parking Assistant"]
dots = "\n".join(
    '            <button type="button" class="%s" aria-label="Project %d, %s"></button>'
    % ("is-on" if i == 0 else "", i + 1, nm)
    for i, nm in enumerate(names)
)
s = re.sub(r'(<div class="deck-dots" id="deckDots">\n).*?(\n          </div>)',
           lambda m: m.group(1) + dots + m.group(2), s, count=1, flags=re.S)

p.write_text(s, encoding="utf-8")
print("patch_02: renumbered, counter and dots updated")
