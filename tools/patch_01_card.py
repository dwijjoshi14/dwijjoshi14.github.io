import pathlib, sys

root = pathlib.Path(sys.argv[1]).resolve()
p = root / "index.html"
s = p.read_text(encoding="utf-8")
if "Clause Check" in s:
    print("patch_01: already done")
    sys.exit(0)

CARD = (
'            <article class="deck-card">\n'
'              <span class="card-corner tl"><b>08</b><i>\u2666</i></span>\n'
'              <span class="card-corner br"><b>08</b><i>\u2666</i></span>\n'
'              <span class="card-ghost" aria-hidden="true">08</span>\n'
'              <span class="card-sheen" aria-hidden="true"></span>\n'
'              <div class="card-body">\n'
'                <p class="card-badge">solo project \u00b7 javascript \u00b7 security \u00b7 2026</p>\n'
'                <h3 class="card-name">Clause Check</h3>\n'
'                <p class="card-desc">A contract reader for freelancers. Paste a client contract and it quotes the clauses that usually cause trouble, explains each one in plain English, and gives wording to send back. One static page, no server and no upload, with a security policy that blocks the page from talking to the network at all.</p>\n'
'                <ul class="card-tags"><li>JavaScript</li><li>vanilla, no framework</li><li>Content Security Policy</li><li>pattern matching</li><li>information design</li><li>GitHub Pages</li></ul>\n'
'                <div class="card-links">\n'
'                  <a href="https://dwijjoshi14.github.io/clause-check/" target="_blank" rel="noopener" class="card-link is-live">open the tool \u2197</a>\n'
'                  <a href="https://github.com/dwijjoshi14/clause-check" target="_blank" rel="noopener" class="card-link">view on github \u2192</a>\n'
'                </div>\n'
'              </div>\n'
'            </article>\n'
'\n'
)

anchor = '            <article class="deck-card" data-index="4">\n              <span class="card-corner tl"><b>07</b>'
if anchor not in s:
    sys.exit("patch_01: heat card anchor not found")

p.write_text(s.replace(anchor, CARD + anchor, 1), encoding="utf-8")
print("patch_01: card inserted")
