import sys, pathlib

root = pathlib.Path(sys.argv[1]).resolve()
p = root / "app.js"
s = p.read_text(encoding="utf-8")
if '"Clause Check": {' in s:
    print("patch_03: already done")
    sys.exit(0)

ENTRY = '''    "Clause Check": {
      kicker: "solo project / javascript / security",
      intro: "A contract reader for freelancers that has no server to lose the contract in.",
      body: [
        "Freelancers get sent contracts they have no way to judge. Searching whether net 60 is normal returns law firm marketing and paid review services, nothing that tells you if the clause in front of you is ordinary or the kind that ends badly.",
        "The rules came from real complaints in r/freelance and r/Upwork, plus a well known writer's list of clauses he refuses to sign. Thirty one patterns across three severities, each quoting the exact sentence, saying why it matters and offering wording to send back to the client.",
        "Client contracts are confidential, so there is no backend at all: one static page, all logic in the browser, no accounts, no database, no AI API, no analytics, and a Content Security Policy that stops the page making network requests. The privacy claim is enforced by the browser instead of promised in a document, and you can watch it in dev tools.",
        "Half the work was the trust layer: privacy policy, terms with liability capped at zero, a plain security page, security.txt, and two Node scripts. One runs 31 rule cases plus nine clean sentences at zero false positives; the other audits every shipped file for network calls, storage, dead links and placeholders.",
      ],
      facts: [["patterns", "31"], ["dependencies", "0"], ["network calls", "0"], ["page", "40 KB"]],
      stack: ["JavaScript", "HTML + CSS", "Content Security Policy", "regex and pattern matching", "Node test harnesses", "GitHub Pages"],
      links: [["open the tool", "https://dwijjoshi14.github.io/clause-check/", true], ["view on github", "https://github.com/dwijjoshi14/clause-check"]],
    },
'''

anchor = '    "Heat Management System": {'
if anchor not in s:
    sys.exit("patch_03: anchor missing")
s = s.replace(anchor, ENTRY + anchor, 1)

s = s.replace('"Eight projects: RTOS', '"Ten projects: RTOS', 1)
s = s.replace('ClearShift (clinical handoff, live on Vercel), Sentinel',
              'ClearShift (clinical handoff, live on Vercel), Clause Check (free contract reader for freelancers, 31 rules, nothing uploaded), Sentinel', 1)

CHAT = '''    if (/clause|contract|freelance|legal/.test(q))
      return "Clause Check \u2014 a free contract reader for freelancers. Paste a client contract and it quotes the clauses that usually cause trouble, explains why, and gives wording to send back. One static page, no server, no account, no upload, with a Content Security Policy that blocks network requests entirely. <a href='https://dwijjoshi14.github.io/clause-check/' target='_blank' rel='noopener'>open the tool \u2197</a>";
'''
chat_anchor = '    if (/rtos|freertos|semaphore|queue|mutex/.test(q))'
if chat_anchor in s and 'clause|contract' not in s:
    s = s.replace(chat_anchor, CHAT + chat_anchor, 1)

p.write_text(s, encoding="utf-8")
print("patch_03: project panel and chat answers updated")
