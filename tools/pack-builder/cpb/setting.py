"""战斗: what a fight in the story is judged by — the setting's concepts, rules and abilities as a graph, the original
story's fights, the precedents they set, and each person's links into the graph and 对抗倾向 (how they act in a confrontation).

The builder only proposes; a person reads every item and keeps what holds (the review file), which makes the verified
pool (work/<project>/setting/pool.json: the setting's nodes, the people's links, abilities and 对抗倾向, the fights)
and from it the golden file, projects/<project>.setting.json, in the pack's shape: what belongs to one entity — a
person's own abilities, an object's, what an organization is in a fight — written on that entity (the review's
"placement"), the setting keeping only what belongs to no one entity, and who holds an object or belongs to an
organization a fact of the world (its "ties" and "holders"). `build` puts the golden file into the pack. Three
proposal passes, each cached per item:
- setting: one call per wiki page about the setting (powers, magic, terms, items): the nodes it gives;
- people: one call per person (pack description, 常态, wiki page, the setting's concepts and abilities): their links,
  their own abilities, their 对抗倾向 in versions;
- fights: one call per pack event that tells a fight: who fought whom, the result and the reason the story gives.
Where a source says nothing, the model may write it and marks it generated (the pack says so too)."""
import json
import os
import re
import unicodedata

from .llm import LLMError
from .nature import clean_wikitext, event_lines
from .util import ROOT, aspects, log, read_json, warn, write_json

COMBAT_VERSION = 'combat-1'   # with the task names 'combat_*' below: the keys of the answers already paid for, kept as they are
PARTS = ('principle', 'effect', 'conditions', 'cost', 'limits', 'counters')
KINDS = ('concept', 'rule', 'ability')
STYLE = ('start', 'force', 'response', 'limit', 'stop')
# part names a model wrote otherwise (singular, or in the work's language)
PART_LABEL = {'principle': '原理', 'effect': '效果', 'conditions': '条件', 'cost': '代价', 'limits': '限制', 'counters': '克制'}
PART_NAMES = {'condition': 'conditions', 'limit': 'limits', 'counter': 'counters', '原理': 'principle', '效果': 'effect', '条件': 'conditions', '代价': 'cost', '限制': 'limits', '弱点': 'counters', '克制': 'counters'}
ID_RE = re.compile(r'^[a-z][a-z0-9-]*$')

SETTING_SYSTEM = """You read one wiki page about the setting of {work} and take from it what a FIGHT in this world is judged by: a game engine judges confrontations between characters (and a player) from these notes, so they must say how things actually work.

Give nodes of three kinds, only what bears on how a confrontation goes:
- concept: a kind of being or fighter and what it means in a fight (a power level such as "Level 5"; 圣人; 魔术师; 天使; an ordinary person; a kind of trained unit);
- rule: a law of the world that decides fights, with when it applies (an esper who uses magic is hurt by it; the older the mystery, the stronger; an angel's power depends on its element);
- ability: a power, technique, spell, magic item or weapon someone can use in a fight, told in parts:
  principle (how it works), effect (what it does, how strong), conditions (what it needs to work), cost (what it costs the user), limits (what it cannot do), counters (known ways to beat it). Leave out a part the page says nothing about. secret: true on a part the story treats as hidden (a weakness only a few know).
Leave out everything else: places, history, events, organizations' politics, media, trivia. A page that gives nothing for fights: {{"nodes": []}}.

TRUTH: only what the page says, in your own words, plainly. Never invent strengths, weaknesses or rules. Keep numbers the page gives (voltage, range, weight).
Each node: id (lowercase ASCII words joined by "-": an English or romaji name, e.g. "electromaster", "saint", "idol-theory"), name (in {lang}, the page's own name for it), gist (one sentence: what it is in a fight), text (2 to 5 sentences: what it is and how it decides fights), parts (abilities only), links (to other nodes this one depends on or belongs to: {{"to": "<their id or name>", "label": "<what the link is, a few words in {lang}>"}}), owners (names of people who have this ability or are this kind; empty for a rule).
Reply with JSON only: {{"nodes": [{{"id": "", "kind": "concept|rule|ability", "name": "", "gist": "", "text": "", "parts": [{{"part": "effect", "text": "", "secret": false}}], "links": [], "owners": []}}]}}"""

SETTING_USER = """Work: {work}
Page: {title} ({site})

{page}"""

PEOPLE_SYSTEM = """You write what a fight engine needs about one person of {work}: what they are as a fighter, what they can do, and how they act in a confrontation. The engine judges fights from this; a player may fight them or beside them.

1. links: the setting's concepts and abilities (listed by id) that describe this person: what kind of fighter they are (a Level, 魔术师, 圣人, an ordinary person...) and the listed abilities they have. Every person gets at least one concept; an ordinary person is "ordinary-person". label: what the link is, a few words in {lang} ("是", "能力", "持有"). A link that only holds from an event on (a power gained, lost or changed) gives from_event (an id from the events list), and until_event when it ends.
2. abilities: this person's OWN abilities the list does not have (what the list has, under any name, is linked, never written again) (a unique power, their own spell, technique or weapon), as nodes: id (lowercase ASCII words joined by "-", English or romaji), name (in {lang}), gist (one sentence), text (2-4 sentences), parts — principle, effect, conditions, cost, limits, counters (only what the sources say; leave out the rest); secret: true on a part the story treats as hidden. A version from an event: from_event / until_event. of: for a way of using another of this person's abilities (a technique, form, mode or application of their power: 反射 of 一方通行), the id of that ability (one of theirs, written here or listed as theirs); the power's conditions, cost, limits and counters hold for its uses and are not written again; null for what stands on its own. Never a use of a use.
3. style: 对抗倾向, five sentences in {lang}, from what the sources show of how they fight:
   start — when they start a fight themselves; force — how much of their strength they use, whether they kill, when they go all out; response — what they do when attacked (fight back, dodge, flee, take it); limit — whom or what they would risk their life for; stop — when they give up, retreat or stop.
   "照常人" for a field where nothing sets them apart. What holds toward one person only (a friend whose shocks are play) does not belong here. A later version from an event where how they fight changes for good (a killer who vows not to kill): from_event, why.
   generated: true when the sources do not show it and you judged it from who they are.
4. Version 1 (from_event null) is the person at the story start given below; nothing they become later belongs in it.

5. not_had: an ability listed as this person's that the sources do not give them (a wrong attribution): {{"node": "<id>", "why": "<a few words>"}}.

TRUTH: what the sources say; a weak or minor person gets a short entry. Never invent powers. Patterns, not story: no specific fights or lines.
Reply with JSON only: {{"links": [{{"node": "", "label": "", "from_event": null, "until_event": null}}], "abilities": [{{"id": "", "name": "", "gist": "", "text": "", "parts": [{{"part": "effect", "text": "", "secret": false}}], "from_event": null, "until_event": null, "of": null}}], "style": [{{"from_event": null, "why": "", "start": "", "force": "", "response": "", "limit": "", "stop": "", "generated": false}}], "not_had": []}}"""

PEOPLE_USER = """Work: {work}

Person: {name}{aliases}
Pack description: {desc}
常态 (how their power or condition shows every day):
{nature}

Story start (version 1 is the person as of): {first}
Events from the story's start (id | when | title), in story order:
{events}

The setting's concepts and abilities (id | kind | name | gist):
{menu}

Wiki page:
{page}"""

PRECEDENT_SYSTEM = """You read one event of {work} and say whether it shows a FIGHT (a confrontation whose result depends on one side's abilities against the other's: a battle, an attack, a duel, a chase, a contest of powers). A fight engine uses the original story's fights as precedents: "when these met, this happened, for this reason".
If it shows none: {{"fight": false}}.
Otherwise: who (ids from the people listed, those who actually fought), name (a short title in {lang}: "上条当麻对一方通行"), gist (one sentence: who won and how), text (2-4 sentences in {lang}: how it went, the result, and the reason the story gives — which power beat which, what weakness was used, what turned it). Only what the summary says.
Reply with JSON only: {{"fight": true, "who": [], "name": "", "gist": "", "text": ""}}"""

PRECEDENT_USER = """Work: {work}
Event: {title} ({when})
People in it (id | name): {people}

{summary}"""

TIMING_SYSTEM = """You check WHEN one person of {work} has each of the things a fight engine links them to. The engine starts a game at the story start and moves through the story; what a person only gets later must not be theirs before.

For each item listed (an ability, a technique, an item, a kind they are, a group they belong to), decide:
- "start": they already have it at the story start given below;
- "later": they only have it from an event of the story on: they learn or develop it, obtain or are given it, awaken or are changed into it, join it. Give from_event: the id of the first event where they have it (one of their events, or the first event of the arc that tells it).
- "outside": they only get it in a part of the story after every arc listed (the last arc is {last}; anything told up to it is inside).
Shown for the first time later is not gained later: a technique, spell or skill they use for the first time in a later volume they already had, unless the source says it was new then (developed, learned, obtained, given, awakened); "uses", "shows", "first appears" is not that. An item they take or are given at some point is "later". Decide from the item's text, the events and the wiki page; when they say nothing about how it came, it is "start". A person reads every "later" and "outside": when the sources leave you unsure, say "later" and why.
The wiki page keeps its citations as 〔medium series volume〕 (小说 原篇 = 旧约, 新约, 创约; 漫画 超电磁炮 ...): the volume where a thing is told. The arcs list says which volumes each arc is; use it to find the event.
why: a few words in {lang} (what the source says, with its citation).
Reply with JSON only: {{"timing": [{{"node": "<id>", "at": "start|later|outside", "from_event": null, "why": ""}}]}}"""

TIMING_USER = """Work: {work}

Person: {name}{aliases}
Pack description: {desc}

Story start: {first}
Events from the story's start (id | when | title), in story order:
{events}

Arcs of the story (title | days | first event id):
{arcs}

Items to decide (id | link | name | text):
{items}

Wiki page:
{page}"""

FIGHT_WORDS = re.compile(r'战斗|交战|击败|打倒|打败|对决|决斗|袭击|攻击|击退|击杀|杀死|交手|激战|对战|迎战|围攻|压制|制服|败北|胜利|打赢|输给|斩|射杀|狙击|爆破|偷袭|追杀|拦截')


def _s(x, n):
    return str(x or '').strip()[:n]


def _id(x):
    # Latin letters a model writes with marks or ligatures (Hræsvelgr, Mjölnir) keep their base letters
    t = unicodedata.normalize('NFKD', str(x or '').lower().replace('æ', 'ae').replace('ø', 'o').replace('œ', 'oe').replace('ß', 'ss'))
    s = re.sub(r'[^a-z0-9]+', '-', ''.join(c for c in t if not unicodedata.combining(c))).strip('-')
    return s if s and s[0].isalpha() else ('n-' + s if s else '')


def setting_pages(project):
    """The setting's wiki pages (title -> (site, wikitext)): those fetched for the setting's categories that are not
    pages of the story's people, places or organizations (the wikis' main dumps hold those)."""
    out = {}
    for site, f, main in (('huiji', 'huiji-combat.json', 'huiji.json'), ('fandom', 'fandom-combat.json', 'fandom.json')):
        pages = read_json(project.p('raw', f), {}) or {}
        known = read_json(project.p('raw', main), {}) or {}
        for t, v in pages.items():
            if t in known or not isinstance(v, str) or v.lstrip().lower().startswith('#redirect') or v.lstrip().startswith('#重定向'):
                continue
            out[t] = (site, v)
    return out


def check_setting(obj):
    p = []
    for n in obj.get('nodes') or []:
        if n.get('kind') not in KINDS:
            p.append(f'kind {n.get("kind")!r} is not one of {KINDS}')
        if not _id(n.get('id')):
            p.append(f'node {n.get("name")!r} has no id')
        for k in ('name', 'gist', 'text'):
            if not _s(n.get(k), 2000):
                p.append(f'node {n.get("id")!r} has no {k}')
        if n.get('kind') == 'ability' and not any(x.get('part') == 'effect' for x in n.get('parts') or []):
            p.append(f'ability {n.get("id")!r} has no "effect" part')
        for x in n.get('parts') or []:
            if x.get('part') not in PARTS:
                p.append(f'part {x.get("part")!r} is not one of {PARTS}')
    return p


def gen_setting(project, client, pack, lang):
    pages = setting_pages(project)
    work = pack.get('title', project.name)
    jobs = []
    for t, (site, v) in sorted(pages.items()):
        text = clean_wikitext(v, limit=9000)
        if len(text) < 80:
            continue
        user = SETTING_USER.format(work=work, title=t, site=site, page=text)
        jobs.append((t, (lambda u=user: client.call('combat_setting', COMBAT_VERSION, SETTING_SYSTEM.format(work=work, lang=lang), u, check_setting, max_tokens=4000))))
    res = client.run_many(jobs, 'combat_setting')
    out = {}
    for t, r in res.items():
        if isinstance(r, Exception) or not r:
            warn(f'setting nodes: {t}: {r}')
            continue
        out[t] = {'site': pages[t][0], 'nodes': r.get('nodes') or []}
    write_json(project.p('setting', 'setting.json'), out)
    log(f'setting nodes: {len(out)} pages, {sum(len(v["nodes"]) for v in out.values())} nodes — {client.ledger.summary()}')
    return out


def menu_of(golden, person=None):
    """The setting's concepts and the abilities no one person of the pack owns, as the people pass sees them; with a
    person, the setting's abilities that person owns come after them (link these, do not write them again)."""
    nodes = [n for n in golden.get('nodes', []) if n.get('origin') in ('setting', 'base')]
    gen = [f'{n["id"]} | {n["kind"]} | {n["name"]} | {n["gist"]}' for n in nodes if n['kind'] == 'concept' or (n['kind'] == 'ability' and not n.get('owner_ids'))]
    own = [f'{n["id"]} | {n["kind"]} | {n["name"]} | {n["gist"]}' for n in nodes if n['kind'] != 'concept' and person in (n.get('owner_ids') or [])] if person else []
    return gen + (['', "This person's abilities already in the setting: link these, never write them again under abilities. Some come only later in the story: link those with from_event (the event where they are gained).", *own] if own else [])


def _base(name):
    return _key(re.split(r'[（(]', str(name or ''))[0])


def check_people(ids, node_ids, own=None):
    taken = {_base(n['name']): n['id'] for n in own or []} | {n['id']: n['id'] for n in own or []}

    def check(obj):
        p = []
        for a in obj.get('abilities') or []:
            hit = taken.get(_base(a.get('name'))) or taken.get(a.get('id'))
            if hit:
                p.append(f'ability {a.get("name")!r} is the setting node {hit!r}: link {hit!r} instead of writing it again')
        linked = {l.get('node') for l in obj.get('links') or []} | {x.get('node') for x in obj.get('not_had') or []}
        for n in own or []:
            if n['id'] not in linked:
                p.append(f'{n["id"]!r} ({n["name"]}) is listed as one of the abilities of this person: link it (with from_event if gained later), or put it under not_had with why')
        for l in obj.get('links') or []:
            if l.get('node') not in node_ids:
                p.append(f'link to {l.get("node")!r}: not an id of the list (put your own abilities under "abilities")')
            for k in ('from_event', 'until_event'):
                if l.get(k) and l[k] not in ids:
                    p.append(f'link {k} {l[k]!r} is not an id of the events list')
        for a in obj.get('abilities') or []:
            for q in a.get('parts') or []:
                if PART_NAMES.get(q.get('part'), q.get('part')) not in PARTS:
                    p.append(f'ability {a.get("name")!r}: part {q.get("part")!r} is not one of {", ".join(PARTS)}')
            if not _id(a.get('id')) or not _s(a.get('name'), 200) or not any(x.get('part') == 'effect' for x in a.get('parts') or []):
                p.append(f'ability {a.get("name")!r}: needs id, name and an "effect" part')
            for k in ('from_event', 'until_event'):
                if a.get(k) and a[k] not in ids:
                    p.append(f'ability {k} {a[k]!r} is not an id of the events list')
        mine = {_id(a.get('id')): a for a in obj.get('abilities') or []} | {n['id']: n for n in own or []}
        for a in obj.get('abilities') or []:   # a use names one of this person's abilities, which is no use itself
            of = a.get('of')
            if not of:
                continue
            if _id(of) == _id(a.get('id')) or _id(of) not in mine:
                p.append(f'ability {a.get("name")!r}: of {of!r} is not one of the other abilities of this person (their own here, or listed as theirs)')
            elif mine[_id(of)].get('of'):
                p.append(f'ability {a.get("name")!r}: of {of!r} is itself a use; name the power it is a use of')
        st = obj.get('style') or []
        if not st:
            p.append('style is missing')
        for i, v in enumerate(st):
            if i == 0 and v.get('from_event'):
                p.append('style version 1 holds at the start: from_event null')
            if i > 0 and v.get('from_event') not in ids:
                p.append(f'style version {i + 1}: from_event must be an id of the events list')
            for k in STYLE:
                if not _s(v.get(k), 400):
                    p.append(f'style version {i + 1} has no {k}')
        return p
    return check


def gen_people(project, client, pack, golden, wiki, lang, only=None):
    ents = {e['id']: e for e in pack['entities']}
    natures = {e['id']: (e.get('aspects') or {}).get('nature') or [] for e in pack['entities']}
    node_ids = {n['id'] for n in golden.get('nodes', [])}
    work = pack.get('title', project.name)
    jobs = []
    for e in pack['entities']:
        if e['kind'] != 'person' or (only and e['id'] not in only):
            continue
        names = [e['name'], *(e.get('aliases') or [])]
        page = next((wiki[n] for n in names if n in wiki and isinstance(wiki[n], str)), '')
        before, lines, ids = event_lines(pack, e['id'], start_day=0)
        origin = (pack.get('calendar') or {}).get('origin_label') or 'day 0'
        first = origin + ('; this person first appears at: ' + ' | '.join(lines[0].split(' | ')[1:3]) if lines and not before else '')
        nat = '\n'.join(f'- {"from " + v["from_event"] if v.get("from_event") else "at the start"}: {v.get("uses", "")} {v.get("limits", "")}' for v in natures[e['id']]) or '(none)'
        user = PEOPLE_USER.format(work=work, name=e['name'], aliases=f'（{"、".join(e["aliases"][:6])}）' if e.get('aliases') else '',
                                  desc=e.get('static_description') or '', nature=nat, first=first, events='\n'.join(lines[:80]) or '(none)',
                                  menu='\n'.join(menu_of(golden, e['id'])), page=clean_wikitext(page, limit=10000) if page else '(no wiki page)')
        jobs.append((e['id'], (lambda u=user, i=set(ids), eid=e['id']: client.call('combat_people', COMBAT_VERSION, PEOPLE_SYSTEM.format(work=work, lang=lang), u, check_people(i, node_ids, [n for n in golden.get('nodes', []) if eid in (n.get('owner_ids') or [])]), max_tokens=4000))))
    res = client.run_many(jobs, 'combat_people')
    for eid, r in res.items():
        if isinstance(r, Exception) or not r:
            warn(f'setting people: {eid}: {r}')
            continue
        write_json(project.p('setting', 'people', f'{eid}.json'), {'id': eid, 'name': ents[eid]['name'], 'version': COMBAT_VERSION, 'has_page': any(n in wiki for n in [ents[eid]['name'], *(ents[eid].get('aliases') or [])]), **r})
    log(f'setting people: {sum(1 for r in res.values() if not isinstance(r, Exception))}/{len(jobs)} — {client.ledger.summary()}')
    return res


def timing_items(golden, eid):
    """A person's links in the verified file that hold from the start (no from_event): what the timing pass asks about."""
    nodes = {n['id']: n for n in golden.get('nodes', [])}
    return [(l, nodes[l['to']]) for l in golden.get('links', []) if l['from'] == eid and l.get('origin') == 'people' and not l.get('from_event') and l['to'] in nodes]


def cited_wikitext(t, limit=14000):
    """The wiki text with its citations kept short (〔小说 创约12〕): where a thing is told says when it comes."""
    def cite(m):
        f = m.group(1).split('|')
        return f'〔{" ".join(x for x in f[1:4] if x)}〕' if len(f) >= 4 else ''
    return clean_wikitext(re.sub(r'\{\{注\|([^{}]*)\}\}', cite, t), limit=limit)


def arc_lines(pack):
    days, first = {}, {}
    for ev in pack['events']:
        a, d = ev.get('arc_id'), ((ev.get('when') or {}).get('earliest') or {}).get('day')
        if a is None or d is None:
            continue
        days.setdefault(a, []).append(d)
        if a not in first or d < first[a][0]:
            first[a] = (d, ev['id'])
    return [f'{a["title"]} | day {min(days[a["id"]])}–{max(days[a["id"]])} | {first[a["id"]][1]}' for a in pack.get('arcs') or [] if a['id'] in days and max(days[a['id']]) >= 0]


def arc_volumes(pack):
    """Which volumes each arc tells, from its title ("旧约9-10 ...", "创约12-14 ..."): {(series, volume): arc title}."""
    out = {}
    for a in pack.get('arcs') or []:
        m = re.match(r'(旧约|新约|创约)(\d+)(?:-(\d+))?', a['title'])
        if m:
            for v in range(int(m.group(2)), int(m.group(3) or m.group(2)) + 1):
                out[(m.group(1), v)] = a['title']
    return out


def check_timing(ids, items, volumes=None):
    def check(obj):
        p = []
        got = {t.get('node'): t for t in obj.get('timing') or []}
        for i in items:
            if i not in got:
                p.append(f'{i!r} is not decided')
        for n, t in got.items():
            if n not in items:
                p.append(f'{n!r} is not one of the items listed')
            if t.get('at') not in ('start', 'later', 'outside'):
                p.append(f'{n!r}: at must be start, later or outside')
            if t.get('at') == 'later' and t.get('from_event') not in ids:
                p.append(f'{n!r}: later needs from_event, an event id (one of the events or an arc\'s first event)')
            if t.get('at') == 'outside':   # a volume an arc tells is inside the story
                for m in re.finditer(r'(原篇|旧约|新约|创约)\s*(\d+)', t.get('why') or ''):
                    arc = (volumes or {}).get(('旧约' if m.group(1) == '原篇' else m.group(1), int(m.group(2))))
                    if arc:
                        p.append(f'{n!r}: {m.group(0)} is told by the arc {arc!r}, which is listed: it is inside the story ("later" with an event of that arc)')
        return p
    return check


def gen_timing(project, client, pack, golden, wiki, lang, only=None):
    """When each person has what they are linked to (proposals; the review's "timing" keeps what holds)."""
    work = pack.get('title', project.name)
    al = arc_lines(pack)
    arcs, last = '\n'.join(al), (al[-1].split(' | ')[0] if al else '(none)')
    ev_ids = {ev['id'] for ev in pack['events']}
    vols = arc_volumes(pack)
    jobs = []
    for e in pack['entities']:
        if e['kind'] != 'person' or (only and e['id'] not in only):
            continue
        items = timing_items(golden, e['id'])
        if not items:
            continue
        names = [e['name'], *(e.get('aliases') or [])]
        page = next((wiki[n] for n in names if n in wiki and isinstance(wiki[n], str)), '')
        before, lines, _ = event_lines(pack, e['id'], max_lines=160, start_day=0)
        origin = (pack.get('calendar') or {}).get('origin_label') or 'day 0'
        first = origin + ('; this person first appears at: ' + ' | '.join(lines[0].split(' | ')[1:3]) if lines and not before else '')
        listed = '\n'.join(f'{n["id"]} | {l.get("label") or ""} | {n["name"]} | {n["text"]}' for l, n in items)
        user = TIMING_USER.format(work=work, name=e['name'], aliases=f'（{"、".join(e["aliases"][:6])}）' if e.get('aliases') else '',
                                  desc=e.get('static_description') or '', first=first, events='\n'.join(lines) or '(none)', items=listed,
                                  arcs=arcs, page=cited_wikitext(page, limit=14000) if page else '(no wiki page)')
        jobs.append((e['id'], (lambda u=user, i=ev_ids, its={n['id'] for _, n in items}: client.call('combat_timing', COMBAT_VERSION, TIMING_SYSTEM.format(work=work, lang=lang, last=last), u, check_timing(i, its, vols), max_tokens=3000))))
    res = client.run_many(jobs, 'combat_timing')
    for eid, r in res.items():
        if isinstance(r, Exception) or not r:
            warn(f'setting timing: {eid}: {r}')
            continue
        write_json(project.p('setting', 'timing', f'{eid}.json'), {'id': eid, **r})
    log(f'setting timing: {sum(1 for r in res.values() if not isinstance(r, Exception))}/{len(jobs)} — {client.ledger.summary()}')
    return res


def fight_events(pack):
    """Events whose summary tells a fight between at least two people (candidates for the fight records)."""
    ents = {e['id']: e for e in pack['entities']}
    out = []
    for ev in pack['events']:
        s = ev['summary'] if isinstance(ev['summary'], str) else json.dumps(ev['summary'], ensure_ascii=False)
        people = [i for i in ev['entity_ids'] if ents.get(i, {}).get('kind') == 'person']
        if len(people) >= 2 and FIGHT_WORDS.search(s):
            out.append(ev)
    return out


def check_precedent(people):
    def check(obj):
        if not obj.get('fight'):
            return []
        p = []
        who = obj.get('who') or []
        if len(who) < 2:
            p.append('who: at least two people who fought')
        for w in who:
            if w not in people:
                p.append(f'who {w!r} is not an id of the people listed')
        for k in ('name', 'gist', 'text'):
            if not _s(obj.get(k), 2000):
                p.append(f'{k} is missing')
        return p
    return check


def gen_fights(project, client, pack, lang):
    ents = {e['id']: e for e in pack['entities']}
    work = pack.get('title', project.name)
    jobs = []
    for ev in fight_events(pack):
        people = [i for i in ev['entity_ids'] if ents.get(i, {}).get('kind') == 'person']
        s = ev['summary'] if isinstance(ev['summary'], str) else json.dumps(ev['summary'], ensure_ascii=False)
        user = PRECEDENT_USER.format(work=work, title=ev['title'], when=(ev.get('when') or {}).get('label', ''), people=' ; '.join(f'{i} | {ents[i]["name"]}' for i in people), summary=s)
        jobs.append((ev['id'], (lambda u=user, ps=set(people): client.call('combat_precedent', COMBAT_VERSION, PRECEDENT_SYSTEM.format(work=work, lang=lang), u, check_precedent(ps), max_tokens=1500))))
    res = client.run_many(jobs, 'combat_precedent')
    out = {}
    for eid, r in res.items():
        if isinstance(r, Exception) or not r or not r.get('fight'):
            continue
        out[eid] = r
    write_json(project.p('setting', 'fights.json'), out)
    log(f'setting fights: {len(out)} fights of {len(jobs)} candidate events — {client.ledger.summary()}')
    return out


# ---------------------------------------------------------------------------------------------------------------
# the verified data into the pack

def golden_path(project):
    return os.path.join(ROOT, 'projects', f'{project.name}.setting.json')


def pool_path(project):
    """The verified pool the review makes (setting nodes with their owners, the people's links, own abilities and
    对抗倾向, the fights): what the people and timing passes are offered, and what `place` turns into the golden
    file."""
    return project.p('setting', 'pool.json')


def is_setting_project(project):
    """A project that makes a setting pack: a pack that is only a setting ("kind": "setting" in the project file), with
    no story — nothing fetched, no people, no events. Its nodes are written by hand in its review file ("add"), or
    proposed from its wiki's pages like any project's."""
    return project.get('kind') == 'setting'


def base_of(project):
    """The setting pack a story project is built on ("setting_pack": the name of the setting project), as verified:
    {"project", "ref": {pack_id, pack_version, title}, "basis", "nodes", "links"} — or None for a project that carries
    its whole setting itself. A story built on a setting pack adds to it and never changes it: the pack's nodes are
    in the story's pool as they are (origin "base"), its people link to them, and the story's own part holds only
    what is the story's."""
    name = project.get('setting_pack')
    if not name:
        return None
    from .config import Project
    bp = Project(name)
    if not is_setting_project(bp):
        raise SystemExit(f'setting_pack {name!r}: that project does not make a setting pack ("kind": "setting")')
    g = read_json(golden_path(bp), None)
    if not g or g.get('none'):
        raise SystemExit(f'setting_pack {name!r}: no verified setting yet (python -m cpb setting -p {name} --part golden)')
    meta = bp.get('pack') or {}
    return {'project': bp, 'ref': {'pack_id': meta.get('pack_id', bp.name), 'pack_version': meta.get('pack_version', '1.0.0'), 'title': meta.get('title', bp.name)},
            'basis': g['basis'], 'nodes': g.get('nodes') or [], 'links': g.get('links') or []}


def attach(pack, golden, source_id):
    """Puts the golden file into the pack: pack.setting (basis or none, the setting's nodes, the links between nodes),
    each entity's combat aspects (能力, 设定归属, 战斗中, a person's 对抗倾向) and the holders it decided (a fact set at
    their event). Returns a short report."""
    for e in pack['entities']:
        for k in ('abilities', 'setting', 'fighting', 'combat_style'):
            (e.get('aspects') or {}).pop(k, None)
        if e.get('aspects') == {}:
            e.pop('aspects')
    if golden.get('none'):
        pack['setting'] = {'none': golden['none']}
        return 'setting: none'
    # (a node may name its own source, one of the project's "extra_sources": what the editor wrote from the wider
    # work, not from the scripts the events come from)
    sourced = lambda x: ({'source_refs': [], 'generated': True} if x.get('generated') else {'source_refs': [x.get('source') or source_id]})
    nodes = []
    for n in golden.get('nodes', []):
        node = {k: n[k] for k in ('id', 'kind', 'name', 'gist', 'text') if k in n}
        if n.get('parts'):
            node['parts'] = [{'part': x['part'], 'text': x['text'], **({'visibility': x['visibility']} if x.get('visibility') else {})} for x in n['parts']]
        for k in ('aliases', 'premise', 'who', 'event_id', 'visibility', 'hours', 'frequency'):
            if n.get(k):
                node[k] = n[k]
        nodes.append({**node, **sourced(n)})
    links = [{k: l[k] for k in ('from', 'to', 'label')} for l in golden.get('links', [])]
    if golden.get('setting_pack'):
        # built on a setting pack: this is the story's part (its own nodes and links, who of its people knows what
        # the setting keeps secret); the build composes it with that pack into the pack a game starts from
        pack['setting'] = {'nodes': nodes, 'links': links, **({'knowers': golden['knowers']} if golden.get('knowers') else {})}
        pack['setting_pack'] = {**golden['setting_pack'], 'included': False}
    else:
        pack['setting'] = {'basis': golden['basis'], 'nodes': nodes, 'links': links}
    styles, ge = golden.get('styles', {}), golden.get('entities', {})
    n_ab = n_ent = n_st = 0
    for e in pack['entities']:
        g = ge.get(e['id']) or {}
        if g.get('abilities'):
            aspects(e)['abilities'] = [{**{k: a[k] for k in ('id', 'name', 'gist', 'text', 'parts') if k in a},
                                       **{k: a[k] for k in ('visibility', 'links', 'from_event', 'until_event', 'of') if a.get(k)}, **sourced(a)} for a in g['abilities']]
            n_ab += len(g['abilities'])
        if g.get('setting'):
            aspects(e)['setting'] = [{k: l[k] for k in ('node', 'label', 'from_event', 'until_event') if l.get(k)} for l in g['setting']]
        if g.get('fighting'):
            aspects(e)['fighting'] = {k: g['fighting'][k] for k in ('gist', 'text', 'visibility') if g['fighting'].get(k)}
        if g:
            n_ent += 1
        if e['kind'] == 'person' and e['id'] in styles:
            aspects(e)['combat_style'] = styles[e['id']]
            n_st += 1
    evs = {ev['id']: ev for ev in pack['events']}
    for h in golden.get('holders') or []:
        # (the event already says who holds it then: the review's holder is the one, a correction of it)
        ev = evs[h['at']]
        eff = {'op': 'set', 'fact': {'entity_id': h['object'], 'predicate': 'holder', 'value': h['holder']}, 'until': {'event': h['until']} if h.get('until') else 'lasting'}
        same = next((i for i, o in enumerate(ev['canonical_effects']) if o.get('op') == 'set' and (o.get('fact') or {}).get('entity_id') == h['object'] and (o.get('fact') or {}).get('predicate') == 'holder'), None)
        if same is None:
            ev['canonical_effects'].append(eff)
        else:
            ev['canonical_effects'][same] = eff
        for x in (h['object'], h['holder']):
            if x not in ev['entity_ids']:
                ev['entity_ids'].append(x)
    return f'setting: {len(nodes)} setting nodes, {len(links)} links, {n_ab} abilities on {n_ent} entities, 对抗倾向 for {n_st} people, {len(golden.get("holders") or [])} holders' + (
        f' — the story\'s part, built on {golden["setting_pack"]["pack_id"]}@{golden["setting_pack"]["pack_version"]}' if golden.get('setting_pack') else '')


def problems(pack, golden, base=None):
    """What keeps the golden file from being complete (checks of `build`): people without 对抗倾向 or without any link
    into the setting, links to nodes that do not exist."""
    if not golden:
        return ['setting: no verified setting data (projects/<project>.setting.json)']
    if golden.get('none'):
        return []
    out = []
    ge = golden.get('entities') or {}
    ids = {n['id'] for n in golden.get('nodes', [])} | {a['id'] for g in ge.values() for a in g.get('abilities') or []} | {i for i, g in ge.items() if g.get('fighting')}
    ids |= {n['id'] for n in (base or {}).get('nodes') or []}
    styles = golden.get('styles', {})
    for e in pack['entities']:
        if e['kind'] != 'person':
            continue
        if e['id'] not in styles:
            out.append(f'setting: {e["name"]} ({e["id"]}) has no verified 对抗倾向')
        if not (ge.get(e['id']) or {}).get('setting') and not (ge.get(e['id']) or {}).get('abilities'):
            out.append(f'setting: {e["name"]} ({e["id"]}) has no abilities and links to nothing of the setting')
    for i, g in ge.items():
        for l in g.get('setting') or []:
            if l['node'] not in ids:
                out.append(f'setting: {i} -> {l["node"]}: no such node')
        for a in g.get('abilities') or []:
            for l in a.get('links') or []:
                if l['to'] not in ids:
                    out.append(f'setting: ability {a["id"]} -> {l["to"]}: no such node')
    for l in golden.get('links', []):
        if l['to'] not in ids or l['from'] not in ids:
            out.append(f'setting: link {l["from"]} -> {l["to"]}: no such node')
    return out


# ---------------------------------------------------------------------------------------------------------------
# the setting's proposals, merged for reading (the same thing told by several pages is read once)

def _key(name):
    return re.sub(r'[\s·・._\-\'"“”‘’「」『』（）()]+', '', str(name or '').lower())


def merge_setting(project, pack):
    """Groups the setting proposals that are the same node (same id, or the same name), keeps per group the fullest
    telling (the Chinese wiki's first), adds the parts, owners and links the others have, and writes
    work/<project>/setting/merged.json. Concepts that are only a person of the pack are left out (people are entities)."""
    data = read_json(project.p('setting', 'setting.json'), {}) or {}
    people = {}
    for e in pack['entities']:
        if e['kind'] == 'person':
            for n in [e['name'], *(e.get('aliases') or [])]:
                people[_key(n)] = e['id']
    items = []
    for title, v in data.items():
        for n in v['nodes']:
            items.append({**n, 'id': _id(n.get('id')), '_page': title, '_site': v['site']})
    parent = list(range(len(items)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    by = {}
    for i, n in enumerate(items):
        for k in ('id:' + n['id'], 'name:' + _key(n.get('name'))):
            if k in by:
                parent[find(i)] = find(by[k])
            else:
                by[k] = i
    groups = {}
    for i in range(len(items)):
        groups.setdefault(find(i), []).append(items[i])
    out, dropped = [], []
    for g in groups.values():
        g.sort(key=lambda n: (n['_site'] != 'huiji', -len(n.get('text') or '')))
        base = dict(g[0])
        if base['kind'] == 'concept' and _key(base['name']) in people:
            dropped.append(f'{base["name"]} ({base["id"]}): a person of the pack')
            continue
        parts = {p['part']: p for p in base.get('parts') or [] if p.get('part') in PARTS}
        for n in g[1:]:
            for p in n.get('parts') or []:
                if p.get('part') in PARTS and p['part'] not in parts:
                    parts[p['part']] = p
        if base['kind'] == 'ability':
            base['parts'] = [parts[k] for k in PARTS if k in parts]
        else:
            base.pop('parts', None)
        base['owners'] = sorted({o for n in g for o in (n.get('owners') or []) if o})
        seen, links = set(), []
        for n in g:
            for l in n.get('links') or []:
                k = (_key(l.get('to')), l.get('label'))
                if k not in seen:
                    seen.add(k)
                    links.append(l)
        base['links'] = links
        base['pages'] = sorted({f'{n["_site"]}:{n["_page"]}' for n in g})
        base['others'] = [{'name': n['name'], 'kind': n['kind'], 'gist': n.get('gist', '')} for n in g[1:] if _key(n['name']) != _key(base['name']) or n['kind'] != base['kind']][:6]
        for k in ('_page', '_site'):
            base.pop(k, None)
        out.append(base)
    # ids unique after the merge (two different things the model gave one id)
    taken = {}
    for n in out:
        i, k = n['id'], 2
        while n['id'] in taken:
            n['id'] = f'{i}-{k}'
            k += 1
        taken[n['id']] = n
    out.sort(key=lambda n: (KINDS.index(n['kind']) if n['kind'] in KINDS else 9, n['id']))
    write_json(project.p('setting', 'merged.json'), {'nodes': out, 'dropped': dropped})
    log(f'setting merge: {len(items)} proposals → {len(out)} nodes ({len(dropped)} people left out)')
    return out


# ---------------------------------------------------------------------------------------------------------------
# the reviewed setting into the verified file

def review_path(project):
    return os.path.join(ROOT, 'projects', f'{project.name}.setting-review.json')


def golden_setting(project, pack):
    """Writes the setting nodes a person kept (projects/<project>.setting-review.json: "setting" {id: keep | drop: why |
    {keep, edit}} over merged.json, and "add": nodes written by hand — also a precedent (kind precedent: what happened when certain things of the setting met, told of the things and not of the people, with "links" to what it is a case of); a node may give "aliases", a "premise" — what
    must be so for it to hold at all, for a special case of the setting — and a "source", one of the project's
    "extra_sources") into projects/<project>.setting.json, with the
    links between kept nodes. The people's links, abilities and 对抗倾向 already in that file are kept. A node's owners
    become owner_ids (the pack's people), which the people pass offers that person to link."""
    rv = read_json(review_path(project), {}) or {}
    dec = rv.get('setting') or {}
    merged = (read_json(project.p('setting', 'merged.json'), {}) or {}).get('nodes') or []
    open_ = [n['id'] for n in merged if n['id'] not in dec]
    if open_:
        raise SystemExit(f'setting golden: {len(open_)} setting nodes not reviewed yet (first: {open_[:5]})')
    people = {}
    for e in pack['entities']:
        if e['kind'] == 'person':
            for nm in [e['name'], *(e.get('aliases') or [])]:
                people.setdefault(_key(nm), e['id'])
    kept = []
    for n in merged:
        d = dec[n['id']]
        if d == 'keep' or (isinstance(d, dict) and d.get('keep')):
            kept.append({**n, **((d.get('edit') or {}) if isinstance(d, dict) else {})})
    kept += [dict(a, owners=a.get('owners') or []) for a in rv.get('add') or []]
    base = base_of(project)
    base_ids = {n['id'] for n in base['nodes']} if base else set()
    twice = sorted(n['id'] for n in kept if n['id'] in base_ids)
    if twice:
        raise SystemExit(f'setting golden: {len(twice)} nodes kept here are nodes of the setting pack {base["ref"]["pack_id"]} (first: {twice[:5]}): '
                         'the pack has them — drop them in this review ("setting": {id: "drop: in the setting pack"}), or change them in the setting project')
    if base and rv.get('basis'):
        raise SystemExit('setting golden: the basis comes with the setting pack; this review gives none')
    names = {}
    for n in (base['nodes'] if base else []):     # a story's node may link to a node of the setting pack, by id or name
        for nm in [n['id'], n['name']]:
            names.setdefault(_key(nm), n['id'])
    for n in kept:
        for nm in [n['id'], n['name'], *[o['name'] for o in n.get('others') or []]]:
            names.setdefault(_key(nm), n['id'])
    nodes, links, seen = [], [], set()
    for n in kept:
        owner_ids = sorted({people[_key(o)] for o in n.get('owners') or [] if _key(o) in people})
        node = {k: n[k] for k in ('id', 'kind', 'name', 'aliases', 'premise', 'source', 'gist', 'text', 'who', 'event_id', 'hours', 'frequency') if n.get(k)}
        if n['kind'] == 'ability':
            node['parts'] = [{'part': p['part'], 'text': p['text'], **({'visibility': {'mode': 'secret', 'knower_ids': owner_ids}} if p.get('secret') else {})}
                             for p in n.get('parts') or [] if p.get('part') in PARTS and p.get('text')]
        if n.get('generated'):
            node['generated'] = True
        node['origin'] = 'setting'
        node['owner_ids'] = owner_ids
        nodes.append(node)
        for l in n.get('links') or []:
            to = names.get(_key(l.get('to')))
            # a rule hangs off what it applies to: the fight walks from a fighter to their kind, then to its rules
            a, b = (to, n['id']) if n['kind'] == 'rule' else (n['id'], to)
            if to and a != b and (a, b) not in seen:
                seen.add((a, b))
                links.append({'from': a, 'to': b, 'label': ('规则' if n['kind'] == 'rule' else l.get('label')) or '相关'})
    for l in rv.get('links') or []:   # links written by hand (a rule's subject the proposals did not name, ...)
        if (l['from'], l['to']) not in seen:
            seen.add((l['from'], l['to']))
            links.append({'from': l['from'], 'to': l['to'], 'label': l['label'], **({'from_entity': True} if l.get('from_entity') else {})})
    # a node id that is also an entity id (an organization, a drone, an item of the pack) gets its own id
    ents = {e['id'] for e in pack['entities']}
    clash = sorted(base_ids & ents)
    if clash:
        raise SystemExit(f'setting golden: entities with the id of a node of the setting pack (first: {clash[:5]}): the pack\'s ids are fixed — give the entity another id')
    renamed, taken = {}, {n['id'] for n in nodes} | ents | base_ids
    for n in nodes:
        if n['id'] in ents:
            new, k = n['id'] + '-cb', 2
            while new in taken:
                new, k = f'{n["id"]}-cb{k}', k + 1
            taken.add(new)
            renamed[n['id']] = new
    for n in nodes:
        n['id'] = renamed.get(n['id'], n['id'])
    for l in links:
        if not l.get('from_entity'):
            l['from'] = renamed.get(l['from'], l['from'])
        l['to'] = renamed.get(l['to'], l['to'])
        l.pop('from_entity', None)
    path = pool_path(project)
    old = read_json(path, {}) or {}
    ids = {n['id'] for n in nodes}
    for l in links:
        l['origin'] = 'setting'
    if base:
        # the setting pack's nodes and links, as they are: nothing here renames, places or drops them
        bad = [f'{l["from"]} -> {l["to"]}' for l in links if l['from'] in base_ids and l['to'] in base_ids and any(b['from'] == l['from'] and b['to'] == l['to'] for b in base['links'])]
        if bad:
            raise SystemExit(f'setting golden: links the setting pack already has (first: {bad[:5]}): leave them out here')
        # (review "owners": {node of the setting pack: [people of this story who have it]} — whom the people pass
        # offers it to as theirs already; the pack itself names nobody)
        owners = rv.get('owners') or {}
        bad = sorted(k for k in owners if k not in base_ids) + sorted(w for v in owners.values() for w in v if w not in ents)
        if bad:
            raise SystemExit(f'setting golden: "owners" names what is not a node of the setting pack or not an entity (first: {bad[:5]})')
        nodes = [{**n, 'origin': 'base', 'owner_ids': sorted(owners.get(n['id']) or [])} for n in base['nodes']] + nodes
        links = [{'from': l['from'], 'to': l['to'], 'label': l['label'], 'origin': 'base'} for l in base['links']] + links
        ids |= base_ids
    keep_nodes = [n for n in old.get('nodes') or [] if n.get('origin') not in ('setting', 'base') and n['id'] not in ids]
    keep_links = [l for l in old.get('links') or [] if l.get('origin') not in ('setting', 'base') and (l['to'] in ids or any(k['id'] == l['to'] for k in keep_nodes))]
    out = {'basis': (base['basis'] if base else rv.get('basis') or old.get('basis') or ''), 'nodes': nodes + keep_nodes, 'links': links + keep_links, 'styles': old.get('styles') or {}, 'renamed': renamed,
           **({'setting_pack': base['ref']} if base else {})}
    write_json(path, out)
    log((f'setting golden: built on {base["ref"]["pack_id"]}@{base["ref"]["pack_version"]} ({len(base_ids)} nodes of it). ' if base else '') + f'setting golden: {len(nodes)} setting nodes, {len(links)} links between them; kept from before: {len(keep_nodes)} nodes, {len(keep_links)} links, {len(out["styles"])} 对抗倾向 — {path}')
    return out


def golden_people(project, pack):
    """Writes the people's links, own abilities and 对抗倾向 a person kept (review "people": {person id: keep |
    {edit: {links | abilities | style: ...}}} over work/<project>/setting/people/<id>.json) into the verified file,
    beside the setting nodes. Every person of the pack must be decided."""
    rv = read_json(review_path(project), {}) or {}
    dec = rv.get('people') or {}
    path = pool_path(project)
    g = read_json(path, {}) or {}
    persons = [e for e in pack['entities'] if e['kind'] == 'person']
    open_ = [e['id'] for e in persons if e['id'] not in dec]
    if open_:
        raise SystemExit(f'setting golden people: {len(open_)} people not reviewed yet (first: {open_[:5]})')
    ents = {e['id'] for e in pack['entities']}
    nodes = [n for n in g.get('nodes') or [] if n.get('origin') != 'people']
    links = [l for l in g.get('links') or [] if l.get('origin') != 'people']
    taken = {n['id'] for n in nodes} | ents
    styles = {}
    for e in persons:
        d = dec[e['id']]
        prop = read_json(project.p('setting', 'people', f'{e["id"]}.json'), {}) or {}
        got = {**prop, **((d.get('edit') or {}) if isinstance(d, dict) else {})}
        # an id someone else's ability (or a node, or an entity) already has gets a number; the person's own uses
        # ("of") follow their ability to its new id
        mine, new_id = [], {}
        for a in got.get('abilities') or []:
            a = {**a, 'id': _id(a['id'])}
            i, k = a['id'], 2
            while a['id'] in taken:
                a['id'] = f'{i}-{k}'
                k += 1
            taken.add(a['id'])
            new_id[i] = a['id']
            mine.append(a)
        for a in mine:
            parts = {}
            for p in a.get('parts') or []:   # one part each (a model may write "condition" and "conditions"): joined
                k = PART_NAMES.get(p.get('part'), p.get('part'))
                if k not in PARTS or not p.get('text'):
                    continue
                if k in parts:
                    parts[k]['text'] += '；' + p['text']
                    if p.get('secret'):
                        parts[k]['visibility'] = {'mode': 'secret', 'knower_ids': [e['id']]}
                else:
                    parts[k] = {'part': k, 'text': p['text'], **({'visibility': {'mode': 'secret', 'knower_ids': [e['id']]}} if p.get('secret') else {})}
            node = {'id': a['id'], 'kind': 'ability', 'name': a['name'], 'gist': a['gist'], 'text': a['text'],
                    'parts': [parts[k] for k in PARTS if k in parts], 'origin': 'people', 'owner_ids': [e['id']],
                    **({'of': new_id.get(_id(a['of']), _id(a['of']))} if a.get('of') else {})}
            if a.get('generated') or not prop.get('has_page'):
                node['generated'] = True
            nodes.append(node)
            links.append({'from': e['id'], 'to': a['id'], 'label': a.get('label') or '能力', 'from_event': a.get('from_event'), 'until_event': a.get('until_event'), 'origin': 'people'})
        for l in got.get('links') or []:
            links.append({'from': e['id'], 'to': (g.get('renamed') or {}).get(l['node'], l['node']), 'label': l.get('label') or '是', 'from_event': l.get('from_event'), 'until_event': l.get('until_event'), 'origin': 'people'})
        st = []
        for v in got.get('style') or []:
            st.append({k: v[k] for k in ('from_event', 'until_event', 'why', 'start', 'force', 'response', 'limit', 'stop') if v.get(k) or k == 'from_event'}
                      | ({'generated': True} if v.get('generated') else {}))
        if st:
            styles[e['id']] = st
    # timing (review "timing": {person: {node: event id | "outside" | "drop"}}): a link that holds only from a later
    # event; one that holds only after everything the pack covers, or that the sources do not give them, is left out
    timing = rv.get('timing') or {}
    ev_ids = {ev['id'] for ev in pack['events']}
    kept_links = []
    for l in links:
        t = (timing.get(l['from']) or {}).get(l['to']) if l.get('origin') == 'people' else None
        if t in ('outside', 'drop'):
            continue
        if t:
            if t not in ev_ids:
                raise SystemExit(f'setting golden people: timing {l["from"]} -> {l["to"]}: {t!r} is not an event of the pack')
            l['from_event'] = t
        kept_links.append(l)
    links = kept_links
    g.update(nodes=nodes, links=links, styles=styles)
    write_json(path, g)
    log(f'setting golden people: {sum(1 for n in nodes if n.get("origin") == "people")} own abilities, {sum(1 for l in links if l.get("origin") == "people")} links, {len(styles)} 对抗倾向 — {path}')
    return g


def golden_fights(project, pack):
    """Writes the original story's fights a person kept (review "fights": {event id: keep | drop: why | {keep,
    edit}} over work/<project>/setting/fights.json) into the verified file as fight nodes (who, event_id): the record
    of a fight of the story's people, which comes with them. What a fight shows that holds for anyone is a precedent,
    written by hand (see gen_cases)."""
    rv = read_json(review_path(project), {}) or {}
    dec = rv.get('fights') or {}
    prop = read_json(project.p('setting', 'fights.json'), {}) or {}
    open_ = [i for i in prop if i not in dec]
    if open_:
        raise SystemExit(f'setting golden fights: {len(open_)} not reviewed yet (first: {open_[:5]})')
    path = pool_path(project)
    g = read_json(path, {}) or {}
    nodes = [n for n in g.get('nodes') or [] if n.get('origin') != 'fight']
    evs = {e['id'] for e in pack['events']}
    n = 0
    for eid, p in prop.items():
        d = dec[eid]
        if not (d == 'keep' or (isinstance(d, dict) and d.get('keep'))):
            continue
        p = {**p, **((d.get('edit') or {}) if isinstance(d, dict) else {})}
        if eid not in evs:
            raise SystemExit(f'setting golden fights: {eid} is not an event of the pack')
        nodes.append({'id': 'fight-' + re.sub(r'[^a-z0-9]+', '-', eid.lower()).strip('-'), 'kind': 'fight', 'name': p['name'], 'gist': p['gist'], 'text': p['text'],
                      'who': p['who'], 'event_id': eid, 'origin': 'fight'})
        n += 1
    g['nodes'] = nodes
    write_json(path, g)
    log(f'setting golden fights: {n} fights — {path}')
    return g


# ---------------------------------------------------------------------------------------------------------------
# the verified pool in the pack's shape: what belongs to one entity is written on it

def _facts_ever(pack, holders):
    """Who ever holds each object and belongs to each organization in the pack (its facts and the holders the review
    adds), organizations in organizations followed: {(entity, person)}."""
    held, member = set(), {}
    for f in pack['initial_state']['facts']:
        x = f['fact']
        if x['predicate'] == 'members':
            for m in x['value'] if isinstance(x['value'], list) else [x['value']]:
                member.setdefault(x['entity_id'], set()).add(m)
    for ev in pack['events']:
        for o in ev['canonical_effects']:
            x = o.get('fact') or o
            v = x.get('value')
            if x.get('predicate') == 'holder' and o.get('op') == 'set':
                held.add((x['entity_id'], v))
            if x.get('predicate') == 'members' and o.get('op') in ('add', 'set'):
                for m in v if isinstance(v, list) else [v]:
                    member.setdefault(x['entity_id'], set()).add(m)
    for h in holders:
        held.add((h['object'], h['holder']))
    out = set(held)
    for org in member:
        seen, todo = set(), [org]
        while todo:   # the members of an organization that is itself a member belong to the larger one too
            o = todo.pop()
            for m in member.get(o, ()):
                if m not in seen:
                    seen.add(m)
                    out.add((org, m))
                    todo.append(m)
    return out


def place(project, pack):
    """Writes the golden file (projects/<project>.setting.json) from the verified pool in the pack's shape. Every node
    goes where the review's "placement" says — "setting" (it belongs to no one entity), {"owner": id} (that entity's
    own ability), {"entity": id} (the node is that entity of the pack: an ability of it, or for a concept what it is
    in a fight), {"merge": node id} (the same as another node), {"drop": why} — or by default: a precedent, fight, concept,
    rule or danger stays in the setting; an ability the people pass wrote is its person's; a setting ability one
    entity is linked to is theirs, one more are linked to stays shared. A node named like an entity of the pack must be
    decided. An entity's link to a node now on another entity is a tie (review "ties", "<entity>|<node>"): "fact" (who
    holds an object or belongs to an organization: the pack's facts, or a holder the review adds under "holders"),
    "link" (a link into the setting to it: a kind of equipment, a network, a ship they command) or "drop"; "fact" is the
    default where the facts have it.

    A project built on a setting pack (base_of): the pack's nodes stay what they are — in the setting, never placed,
    renamed or dropped here — and are not written again; the golden file holds the story's own nodes and the links
    that are not the pack's, names the pack ("setting_pack") and says who of the story's people knows what the pack
    keeps secret (review "knowers": {node id: {part, or "" for the node as a whole: [entity ids]}})."""
    rv = read_json(review_path(project), {}) or {}
    pl, ties, holders = rv.get('placement') or {}, rv.get('ties') or {}, rv.get('holders') or []
    uses = rv.get('uses') or {}
    pool = read_json(pool_path(project), {}) or {}
    ents = {e['id']: e for e in pack['entities']}
    evs = {ev['id'] for ev in pack['events']}
    nodes = {n['id']: n for n in pool.get('nodes') or []}
    from_ent = [l for l in pool.get('links') or [] if l['from'] in ents]
    between = [l for l in pool.get('links') or [] if l['from'] not in ents]
    linkers = {}
    for l in from_ent:
        linkers.setdefault(l['to'], set()).add(l['from'])
    names = {}
    for e in pack['entities']:
        for nm in [e['name'], *(e.get('aliases') or [])]:
            names.setdefault(_key(nm), set()).add(e['id'])
    renamed = {v: k for k, v in (pool.get('renamed') or {}).items()}

    def default(n):
        if n['kind'] != 'ability':
            return 'setting'
        if n.get('origin') == 'people':
            return {'owner': (n.get('owner_ids') or [None])[0]}
        li = linkers.get(n['id']) or set()
        return {'owner': next(iter(li))} if len(li) == 1 else 'setting'
    based = pool.get('setting_pack')
    base_ids = {i for i, n in nodes.items() if n.get('origin') == 'base'}
    if bool(based) != bool(project.get('setting_pack')):
        raise SystemExit('setting place: the pool was made ' + ('on a setting pack' if based else 'without a setting pack') + ', the project now says otherwise: run --part golden again')
    where, open_, bad = {}, [], []
    for n in nodes.values():
        if n['id'] in base_ids:      # of the setting pack: there, as it is
            if n['id'] in pl:
                bad.append(f'{n["id"]}: a node of the setting pack is not placed here')
            where[n['id']] = 'setting'
            continue
        d = pl.get(n['id'])
        if d is None:
            d = default(n)
            own = d.get('owner') if isinstance(d, dict) else None
            clash = (names.get(_key(n['name'])) or set()) | ({renamed[n['id']]} if n['id'] in renamed else set()) | ({n['id'][:-3]} if n['id'].endswith('-cb') and n['id'][:-3] in ents else set())
            clash.discard(own)   # its own owner's name (未元物质 is also what 垣根帝督 is called)
            if clash and n['kind'] not in ('precedent', 'fight'):
                open_.append(f'{n["id"]} 「{n["name"]}」 is named like {", ".join(sorted(clash))}')
                continue
        if isinstance(d, dict):
            t = d.get('owner') or d.get('entity')
            if (d.get('owner') or d.get('entity')) and t not in ents:
                bad.append(f'{n["id"]}: {t!r} is not an entity of the pack')
            if d.get('merge') and d['merge'] not in nodes:
                bad.append(f'{n["id"]}: merge into {d["merge"]!r}, which is no node')
        elif d != 'setting':
            bad.append(f'{n["id"]}: placement {d!r} (setting, owner, entity, merge or drop)')
        where[n['id']] = d
    for k in pl:
        if k not in nodes:
            bad.append(f'placement {k!r}: no such node in the pool')
    if open_ or bad:
        raise SystemExit('setting place: decide in the review\'s "placement":\n  ' + '\n  '.join(open_ + bad))

    def resolve(i, seen=()):
        d = where.get(i)
        if isinstance(d, dict) and d.get('merge'):
            if i in seen:
                raise SystemExit(f'setting place: merges go round: {i}')
            return resolve(d['merge'], (*seen, i))
        return None if isinstance(d, dict) and d.get('drop') else i
    kind_of = lambda i: 'setting' if where[i] == 'setting' else 'owner' if where[i].get('owner') else 'entity'
    on = lambda i: where[i].get('owner') or where[i].get('entity')
    # where each node ends up as a node: itself (the setting, an ability on an entity) or the entity it is (what an
    # organization or object is in a fight: its node is the entity)
    target = lambda i: i if kind_of(i) != 'entity' or (nodes[i]['kind'] == 'ability' and where[i].get('as') != 'fighting') else on(i)
    out_nodes = [{k: v for k, v in n.items() if k not in ('origin', 'owner_ids')} for i, n in nodes.items() if where[i] == 'setting' and i not in base_ids]
    ge, notes = {}, []
    E = lambda i: ge.setdefault(i, {})

    def ability(n):
        a = {k: n[k] for k in ('id', 'name', 'aliases', 'gist', 'text', 'parts', 'visibility', 'generated') if n.get(k)}
        a.setdefault('parts', [])
        return a
    # uses (review "uses": ability id -> the ability of the same entity it is a use of; one level), and the people
    # pass's own "of" where the review says nothing
    for i, n in nodes.items():
        if where[i] == 'setting' or not resolve(i) == i:
            continue
        if nodes[i]['kind'] == 'ability' and where[i].get('as') != 'fighting':
            E(on(i)).setdefault('abilities', []).append(ability(n))
        else:
            if E(on(i)).get('fighting'):
                notes.append(f'{i}: {on(i)} already has what it is in a fight (from {E(on(i))["fighting"]["_from"]}); this one is left out')
                continue
            parts = ''.join(f'{PART_LABEL.get(x["part"], x["part"])}：{x["text"]}' for x in n.get('parts') or [])
            E(on(i))['fighting'] = {'gist': n['gist'], 'text': n['text'] + (('（' + parts + '）') if parts else ''), '_from': i}
    ab = {a['id']: (eid, a) for eid, g in ge.items() for a in g.get('abilities') or []}
    bad_uses = []
    for i, p in sorted({**{n['id']: n['of'] for n in nodes.values() if n.get('of')}, **uses}.items()):
        i, p = resolve(i) or i, resolve(p) if p else p
        if not p:
            continue
        if i not in ab or p not in ab:
            bad_uses.append(f'use {i} -> {p}: both must be abilities written on an entity')
        elif ab[i][0] != ab[p][0]:
            bad_uses.append(f'use {i} -> {p}: {p} is {ab[p][0]}\'s, {i} is {ab[i][0]}\'s (a use is of the same entity\'s ability)')
        elif i == p:
            bad_uses.append(f'use {i}: of itself')
        else:
            ab[i][1]['of'] = p
    for i, (eid, a) in ab.items():
        if a.get('of') and ab.get(a['of'], (None, {}))[1].get('of'):
            bad_uses.append(f'use {i} -> {a["of"]}: that one is a use itself (of {ab[a["of"]][1]["of"]}); a use is of the power, one level')
    if bad_uses:
        raise SystemExit('setting place: fix the review\'s "uses":\n  ' + '\n  '.join(bad_uses))
    out_links = []
    base_pairs = {(l['from'], l['to']) for l in between if l.get('origin') == 'base'}
    for l in between:
        if l.get('origin') == 'base':     # the setting pack's own links come with it
            continue
        f, t = resolve(l['from']), resolve(l['to'])
        if not f or not t:
            continue
        if (f, t) in base_pairs:          # (a node merged into one of the pack's brings a link the pack has)
            continue
        tt = target(t)
        if target(f) == tt or (kind_of(f) == 'entity' and kind_of(t) == 'entity' and on(f) == on(t)):
            continue        # (within one entity: what it is in a fight and its own abilities)
        if kind_of(f) == 'entity' and target(f) == on(f):
            # what an organization or object is in a fight, linked further: its links into the setting
            E(on(f)).setdefault('setting', []).append({'node': tt, 'label': l['label']})
        elif f in ab:
            if ab[f][0] != tt:   # (not to its own entity)
                ab[f][1].setdefault('links', []).append({'to': tt, 'label': l['label']})
        else:
            out_links.append({'from': f, 'to': tt, 'label': l['label']})
    facts = _facts_ever(pack, holders)
    open_ties = []
    for l in from_ent:
        t = resolve(l['to'])
        if not t:
            continue
        timing = {k: l[k] for k in ('from_event', 'until_event') if l.get(k)}
        k = kind_of(t)
        if k == 'setting':
            E(l['from']).setdefault('setting', []).append({'node': t, 'label': l['label'], **timing})
            continue
        if on(t) == l['from']:
            if t in ab and timing:   # their own ability, from when they have it
                ab[t][1].update(timing)
            continue
        key = f'{l["from"]}|{l["to"]}'
        d = ties.get(key) or ('link' if k == 'owner' else 'fact' if (on(t), l['from']) in facts else None)
        if d is None:
            open_ties.append(f'"{key}": {ents[l["from"]]["name"]} {l["label"]} {nodes[t]["name"]} (on {ents[on(t)]["name"]}, {ents[on(t)]["kind"]}): no fact has it — fact (and a holder), link or drop')
            continue
        if d == 'link':
            E(l['from']).setdefault('setting', []).append({'node': target(t), 'label': l['label'], **timing})
        elif d == 'fact' and (on(t), l['from']) not in facts:
            open_ties.append(f'"{key}": "fact", but no fact has {ents[l["from"]]["name"]} with {ents[on(t)]["name"]} (add it under "holders")')
        elif d not in ('fact', 'drop', 'link'):
            open_ties.append(f'"{key}": {d!r} (fact, link or drop)')
    for k in ties:
        if '|' not in k or k.split('|')[0] not in ents or k.split('|')[1] not in nodes:
            open_ties.append(f'tie {k!r}: not an entity and a node of the pool')
    for h in holders:
        if ents.get(h.get('object'), {}).get('kind') != 'object' or h.get('holder') not in ents or h.get('at') not in evs or (h.get('until') and h['until'] not in evs):
            open_ties.append(f'holder {h}: object (an object of the pack), holder (an entity), at (an event) and until (an event, or none) needed')
    if open_ties:
        raise SystemExit('setting place: decide in the review\'s "ties" / "holders":\n  ' + '\n  '.join(open_ties))
    for g in ge.values():
        if g.get('fighting'):
            g['fighting'].pop('_from', None)
        seen = set()
        g['setting'] = [x for x in g.get('setting') or [] if not ((x['node'], x.get('from_event')) in seen or seen.add((x['node'], x.get('from_event'))))]
        if not g['setting']:
            g.pop('setting')
    # who of the story's people knows what the setting pack keeps secret
    knowers, bad_kn = [], []
    for nid, parts in sorted((rv.get('knowers') or {}).items()):
        n = nodes.get(nid)
        for part, who in sorted((parts or {}).items()):
            at = f'knowers {nid}{"." + part if part else ""}'
            holder = (next((x for x in n.get('parts') or [] if x['part'] == part), None) if part else n) if n else None
            if nid not in base_ids:
                bad_kn.append(f'{at}: not a node of the setting pack (who knows a secret of a node of the story is written on that node)')
            elif not holder or (holder.get('visibility') or {}).get('mode') != 'secret':
                bad_kn.append(f'{at}: the setting pack does not keep it secret')
            elif not who or any(w not in ents for w in who):
                bad_kn.append(f'{at}: {[w for w in who or [] if w not in ents] or "nobody"}: the entities of the pack who know')
            else:
                knowers.append({'node': nid, **({'part': part} if part else {}), 'knower_ids': sorted(set(who))})
    if bad_kn:
        raise SystemExit('setting place: fix "knowers" in the review:' + ''.join(chr(10) + '  ' + x for x in bad_kn))
    out = {'basis': '' if based else pool.get('basis') or '', 'nodes': out_nodes, 'links': out_links, 'entities': dict(sorted(ge.items())),
           'styles': pool.get('styles') or {}, 'holders': holders, **({'setting_pack': based, 'knowers': knowers} if based else {})}
    write_json(golden_path(project), out)
    n_ab = sum(len(g.get('abilities') or []) for g in ge.values())
    log((f'setting place: the part of the story, built on {based["pack_id"]}@{based["pack_version"]} ({len(base_ids)} nodes of it, {len(knowers)} secrets with knowers). ' if based else '') + f'setting place: {len(out_nodes)} setting nodes, {len(out_links)} links, {n_ab} abilities and {sum(1 for g in ge.values() if g.get("fighting"))} 战斗中 on {len(ge)} entities, {len(holders)} holders — {golden_path(project)}')
    for x in notes:
        log('  ' + x)
    return out


# ---- precedents of the setting: what a fight of the original shows that holds for anyone under the same conditions

CASE_VERSION = 'case-2'
CASE_SYSTEM = """A game master runs a game in the world of {work}. The people of the original story may not be in that game at all. What the game master can use of an original fight is a PRECEDENT: what the fight shows about the setting itself, that would hold for anyone under the same conditions — how an ability, a rule or a kind of being of the setting works when it meets another; a limit, a weakness or a cost that the fight showed; what counters what, and why.

You read one fight of the original and say whether it sets such a precedent.

Most fights set none. Answer {{"precedent": false}} when:
- one side is simply stronger, more numerous, better prepared, more skilled or luckier;
- it turns on the plot, on someone's resolve or feelings, on a surprise, on help arriving, on a trick of that one moment;
- the telling does not say why it went as it did, or the fight is broken off undecided;
- it only repeats what an entry of the setting already says, with nothing added by the fight.

A precedent is about the things of the setting, not about the people. Write it so that it can be applied to others:
- of: the ids of what it is a case of (copied; one to three; only what the precedent is really about — an entry the fighters merely are does not count): entries of the setting, and, when the precedent is about how a person's own ability fares against a thing of the setting, that ability's id (given under the person);
- name: a short title in {lang} that names the things, not the people;
- gist: one sentence in {lang}: under which conditions what happens;
- text: 2-4 sentences in {lang}: the conditions, what happened and the reason the telling gives, stated of the things (the kind of ability, the kind of being), not of the persons; then one last sentence that says where it is from, beginning "原作中：" and naming who met whom.
Only what the telling says: add no reason of your own, and nothing you know of the work from elsewhere.

Reply with JSON only: {{"precedent": false}} or {{"precedent": true, "of": [], "name": "", "gist": "", "text": ""}}

THE SETTING (id | kind | name | gist):
{setting}"""

CASE_USER = """Fight: {name}
{text}

The event as told:
{summary}

People in it:
{people}"""


def shared_nodes(pack):
    """The nodes of the pack's setting a precedent can be a case of (concepts, rules, shared abilities)."""
    return [n for n in (pack.get('setting') or {}).get('nodes') or [] if n.get('kind') in ('concept', 'rule', 'ability')]


def check_case(ids):
    def check(obj):
        if not obj.get('precedent'):
            return []
        p = []
        of = obj.get('of') or []
        if not 1 <= len(of) <= 3:
            p.append('of: one to three ids')
        for i in of:
            if i not in ids:
                p.append(f'of {i!r} is not an id given (copy the id, the first field of a line)')
        for k in ('name', 'gist', 'text'):
            if not _s(obj.get(k), 2000):
                p.append(f'{k} is missing')
        if '原作中：' not in (obj.get('text') or ''):
            p.append('text ends with a sentence beginning "原作中：" that says who met whom')
        return p
    return check


def gen_cases(project, client, pack, lang, limit=None, only=None):
    """Proposals: for each fight of the story a person kept (the fight nodes of the built pack), whether it sets a precedent of the
    setting. Written to work/<project>/setting/cases.json; a person reads every one and writes those that hold by hand,
    in their own words, into the setting project's review ("add", kind precedent, links to what it is a case of) — or
    into this story's review when it is a case of a story person's own ability — and records each decision in this
    story's review: "cases": {event id: "kept: <id of the precedent written>" | "drop: why"} (case_problems)."""
    ents = {e['id']: e for e in pack['entities']}
    evs = {e['id']: e for e in pack['events']}
    work = pack.get('title', project.name)
    shared = shared_nodes(pack)
    ids = {n['id'] for n in shared}
    names = {n['id']: n['name'] for n in shared}
    system = CASE_SYSTEM.format(work=work, lang=lang, setting='\n'.join(f"{n['id']} | {n['kind']} | {n['name']} | {n['gist']}" for n in shared))
    fights = [n for n in (pack.get('setting') or {}).get('nodes') or [] if n.get('event_id') and n.get('who')]
    if only:
        fights = [n for n in fights if n['event_id'] in only]
    if limit:
        fights = fights[::max(1, len(fights) // limit)][:limit]
    jobs = []
    for f in fights:
        ev = evs[f['event_id']]
        s = ev['summary'] if isinstance(ev['summary'], str) else json.dumps(ev['summary'], ensure_ascii=False)
        ppl = []
        mine = set()
        for w in f['who']:
            a = aspects(ents[w])
            is_ = [f"{l['node']} ({names[l['node']]})" for l in a.get('setting') or [] if l.get('node') in ids]
            own = [f"{b['id']} | {b['name']}: {b['gist']}" for b in a.get('abilities') or []]
            mine.update(b['id'] for b in a.get('abilities') or [])
            ppl.append(f"- {ents[w]['name']}" + (f" — entries of the setting: {', '.join(is_)}" if is_ else '') + (f" — their own abilities (id | name: gist): {' / '.join(own)}" if own else ''))
        user = CASE_USER.format(name=f['name'], text=f['text'], summary=s, people='\n'.join(ppl))
        jobs.append((f['event_id'], (lambda u=user, ok=ids | mine: client.call('setting_case', CASE_VERSION, system, u, check_case(ok), max_tokens=1200))))
    res = client.run_many(jobs, 'setting_case')
    out = {}
    failed = 0
    for eid, r in res.items():
        if isinstance(r, Exception) or r is None:
            failed += 1
            continue
        if r.get('precedent'):
            out[eid] = {k: r[k] for k in ('of', 'name', 'gist', 'text')}
    path = project.p('setting', 'cases.json' if not (limit or only) else 'cases-trial.json')
    write_json(path, out)
    log(f'setting cases: {len(out)} proposed precedents of {len(jobs)} fights ({failed} failed) — {path} — {client.ledger.summary()}')
    return out


def case_problems(project, pack):
    """The proposals of gen_cases a person has not decided, and decisions that name no precedent of the pack."""
    prop = read_json(project.p('setting', 'cases.json'), None)
    if not prop:
        return []
    dec = (read_json(review_path(project), {}) or {}).get('cases') or {}
    prec = {n['id'] for n in (pack.get('setting') or {}).get('nodes') or [] if n.get('kind') == 'precedent'}
    out = []
    for eid in prop:
        d = dec.get(eid)
        if not isinstance(d, str) or not re.match(r'(kept|drop): *\S', d):
            out.append(f'{eid}: 没有决定（"kept: <先例 id>" 或 "drop: 理由"）')
        elif d.startswith('kept:') and d[5:].strip() not in prec:
            out.append(f'{eid}: 记为留下的先例 {d[5:].strip()} 不在包里')
    out += [f'{eid}: 决定了一条没有的提议' for eid in dec if eid not in prop]
    return out
