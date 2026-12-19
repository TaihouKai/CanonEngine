"""Who a fixed (HARD) event cannot happen without. The engine keeps alive, until the event, everyone its outcomes are
about (a death, a change of hands, someone learning something: code reads that from the outcomes) — and the people
of its cast marked essential: those who bring the result about (the one who strikes, hands over, takes), whom the
event cannot do without however its route changes. Witnesses, companions and people who only happen to be there are
not essential: the world is not kept from killing them (user 2026-12-19: only necessary preconditions; the route —
rain, the place, who else is there — is never fixed).

The model only proposes (<work>/essential.json). A person reads every proposal (out/essential-review.txt) and writes
the decision into the review file (projects/<name>.review.json, "essential": {event id: {"ids": [...], "note": ""}});
the build marks those cast entries, and a HARD event whose cast has people not decided on is a check problem."""
import hashlib

from .util import log, read_json, write_json

VERSION = 'essential-1'
BATCH = 6

SYSTEM = """You read the fixed events of a story. Each item gives an event, the result that must come about, its outcomes (the facts it changes), and the people of its cast whom the outcomes do NOT name, each with their role. For each such person decide whether the result cannot come about without them: they bring it about themselves — they strike the blow, defeat someone, hand something over, take it, decide it, cast the spell — so that the event, by whatever route, is no longer this event without them. Not essential: witnesses, onlookers, companions, people who help but whom someone else could replace, people the event happens near or to whom it is reported, victims of a side incident, people only present. When in doubt, not essential: the world keeps an essential person alive whatever the player does, so mark only those the result truly needs.
Reply with a JSON object only: {"items": [{"n": 1, "essential": [{"name": "...", "why": "..."}]}, {"n": 2, "essential": []}]} — one entry per item, in order; "name" exactly as the item writes it; "why" one short sentence in the story's language."""

USER = """Work: {work}

{items}"""


def _name(names, v):
    if isinstance(v, list):
        return '、'.join(names.get(x, x) for x in v)
    return names.get(v, v) if isinstance(v, str) else v


def outcome_people(ev, kinds, preds):
    """The people an event's outcomes are about: the subject of each outcome, and a person given as its value."""
    out = set()
    for o in ev.get('outcomes') or []:
        out.add(o['entity_id'])
        vt = (preds.get(o['predicate']) or {}).get('value_type')
        v = o.get('value')
        if vt == 'entity_ref' and isinstance(v, str):
            out.add(v)
        if vt == 'entity_set' and isinstance(v, list):
            out.update(x for x in v if isinstance(x, str))
    return {i for i in out if kinds.get(i) == 'person'}


def candidates(ev, kinds, preds):
    """The cast people of a HARD event whom its outcomes do not name: the ones to decide on."""
    if ev.get('classification') != 'HARD':
        return []
    named = outcome_people(ev, kinds, preds)
    seen, out = set(), []
    for c in ev.get('cast') or []:
        i = c['entity_id']
        if kinds.get(i) == 'person' and i not in named and i not in seen:
            seen.add(i)
            out.append(c)
    return out


def told(ev, cands):
    """A mark of what was asked of the event, to know a proposal again (an event told anew is asked again)."""
    s = ev.get('summary') or {}
    text = '|'.join([ev.get('title') or '', ev.get('required_description') or '', str((s.get('result') if isinstance(s, dict) else '') or ''),
                     ','.join(f'{c["entity_id"]}:{c["role"]}' for c in cands)])
    return hashlib.sha1(text.encode('utf-8')).hexdigest()[:12]


def _text(ev, cands, names):
    s = ev.get('summary') or {}
    parts = [f'event: {ev["title"]}', f'must come about: {ev.get("required_description") or ""}']
    if isinstance(s, dict) and s.get('course'):
        parts.append(f'经过：{s["course"]}')
    parts.append('outcomes: ' + ('; '.join(f'{names.get(o["entity_id"], o["entity_id"])}.{o["predicate"]} = {_name(names, o.get("value"))}' for o in ev.get('outcomes') or []) or '(none)'))
    parts.append('cast not named by the outcomes: ' + '; '.join(f'{names.get(c["entity_id"], c["entity_id"])}（{c["role"]}）' for c in cands))
    return '\n   '.join(parts)


def check(batch, names):
    def c(obj):
        items = obj.get('items') if isinstance(obj, dict) else None
        if not isinstance(items, list) or len(items) != len(batch):
            return [f'reply must be {{"items": [...]}} with exactly {len(batch)} entries, one per item']
        bad = []
        for k, (x, (ev, cands)) in enumerate(zip(items, batch), 1):
            ok = {names.get(c['entity_id'], c['entity_id']) for c in cands}
            for e in (x.get('essential') or []) if isinstance(x, dict) else []:
                if not isinstance(e, dict) or e.get('name') not in ok:
                    bad.append(f'item {k}: "{e.get("name") if isinstance(e, dict) else e}" is not one of the cast listed ({"、".join(sorted(ok))})')
        return bad
    return c


def generate(project, client, pack):
    path = project.p('essential.json')
    known = read_json(path, {}) or {}
    names = {e['id']: e['name'] for e in pack['entities']}
    kinds = {e['id']: e['kind'] for e in pack['entities']}
    preds = {p['id']: p for p in pack['predicates']}
    todo = []
    for ev in pack['events']:
        cands = candidates(ev, kinds, preds)
        if cands and (ev['id'] not in known or known[ev['id']].get('of') != told(ev, cands)):
            todo.append((ev, cands))
    log(f'essential: {len(todo)} events to ask')
    batches = [todo[i:i + BATCH] for i in range(0, len(todo), BATCH)]
    by_name = lambda cands: {names.get(c['entity_id'], c['entity_id']): c['entity_id'] for c in cands}

    def one(b):
        body = '\n'.join(f'{n}. {_text(ev, cands, names)}' for n, (ev, cands) in enumerate(b, 1))
        r = client.call('essential', VERSION, SYSTEM, USER.format(work=pack.get('title', project.name), items=body), check(b, names), max_tokens=3000)
        return {ev['id']: {'essential': [{'id': by_name(cands)[e['name']], 'why': e.get('why') or ''} for e in it.get('essential') or []], 'of': told(ev, cands)}
                for (ev, cands), it in zip(b, r['items'])}

    res = client.run_many([(str(i), (lambda b=b: one(b))) for i, b in enumerate(batches)], 'essential')
    for r in res.values():
        if isinstance(r, dict):
            known.update(r)
    write_json(path, known)
    log(f'essential: {sum(len(v["essential"]) for v in known.values())} people proposed in {len(known)} events — {client.ledger.summary()}')
    return known


def review_text(project, pack):
    """Every HARD event with people to decide on: the result, the outcomes, each person's role, what the model proposed
    and what the review file says (for a person to read through)."""
    prop = read_json(project.p('essential.json'), {}) or {}
    from . import review as _review
    decided = (_review.load(project).get('essential') or {})
    names = {e['id']: e['name'] for e in pack['entities']}
    kinds = {e['id']: e['kind'] for e in pack['entities']}
    preds = {p['id']: p for p in pack['predicates']}
    out = []
    for ev in pack['events']:
        cands = candidates(ev, kinds, preds)
        if not cands:
            continue
        p = {x['id']: x['why'] for x in (prop.get(ev['id']) or {}).get('essential') or []}
        d = decided.get(ev['id'])
        out.append(f'## {ev["id"]} {ev["title"]}\n必须：{ev.get("required_description") or ""}\n结果：' +
                   ('; '.join(f'{names.get(o["entity_id"], o["entity_id"])}.{o["predicate"]}={_name(names, o.get("value"))}' for o in ev.get('outcomes') or []) or '（无）'))
        for c in cands:
            i = c['entity_id']
            mark = ('★' if i in p else '·') + (('✓' if i in d.get('ids', []) else '✗') if d is not None else '?')
            out.append(f'  {mark} {i} {names.get(i, i)}（{c["role"]}）' + (f' — {p[i]}' if i in p else ''))
    return '\n'.join(out) + '\n'


def attach(pack, rv):
    """Marks the cast entries the review file decides are essential. Returns what does not fit (misses)."""
    decided = rv.get('essential') or {}
    evs = {e['id']: e for e in pack['events']}
    miss = []
    for eid, d in decided.items():
        ev = evs.get(eid)
        if not ev:
            miss.append(f'essential: {eid} is no event of the pack')
            continue
        cast = {c['entity_id'] for c in ev.get('cast') or []}
        for i in d.get('ids') or []:
            if i not in cast:
                miss.append(f'essential: {i} is not in the cast of {eid}')
        for c in ev.get('cast') or []:
            if c['entity_id'] in (d.get('ids') or []):
                c['essential'] = True
            else:
                c.pop('essential', None)
    return miss


def undecided(pack, rv):
    """HARD events whose cast has people to decide on and no decision in the review file (a check problem)."""
    decided = rv.get('essential') or {}
    kinds = {e['id']: e['kind'] for e in pack['entities']}
    preds = {p['id']: p for p in pack['predicates']}
    return [f'{ev["id"]} {ev["title"]}' for ev in pack['events'] if candidates(ev, kinds, preds) and ev['id'] not in decided]
