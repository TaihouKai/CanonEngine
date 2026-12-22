"""Step: assemble the Canon Engine pack (code, no model) from the corpus, summaries, chapter edits and entities."""
import collections
import datetime as dt
import os
import re

from . import changes as org_changes, corrections, dates, deaths, names, review as reviews, start as start_state, timeline
from .skeleton import corpus, unit_text
from .steps import all_summaries
from .util import ROOT, read_json, write_json, uniq

ID_OK = re.compile(r'^[a-z][a-z0-9_.-]*$')
DEFAULT_HOOK = '若玩家在附近且合理知情，可提供在场或介入的机会；不强迫玩家参与。'
# everyday words that never identify one character (a project adds its setting's own, e.g. FGO's class names)
GENERIC_ALIASES = {'士兵', '市民', '村民', '医生', '少女', '少年', '男人', '女人', '老人', '孩子', '小孩', '小姑娘', '姑娘', '小妹妹', '小子', '大叔', '大姐', '大哥',
                   '小姐', '先生', '夫人', '王', '国王', '王后', '王妃', '皇帝', '皇后', '骑士', '神父', '店长', '老师', '前辈', '后辈', '敌人', '那家伙', '那个人',
                   '？？？', '???', '谜之人物', '神秘人',
                   '学校', '城市', '城镇', '村庄', '村子', '森林', '城堡', '王宫', '宫殿', '街道', '广场', '教会', '教堂', '港口', '海边', '房间', '走廊',
                   '大楼', '基地', '据点', '营地', '战场', '地下', '外面', '这里', '那里'}

PREDICATES = [
    {'id': 'alive', 'description': '人物是否在世（尚未出生者视为“未发生死亡”）。', 'value_type': 'boolean'},
    {'id': 'whereabouts', 'description': '人物当前的去向/所在；被消灭的写明已消灭。', 'value_type': 'string'},
    {'id': 'injury', 'description': '人物持续性的伤势或身体状况。', 'value_type': 'string'},
    {'id': 'status', 'description': '人物、组织或存在的当前处境（被捕、被解放、与御主缔结契约等）。', 'value_type': 'string'},
    {'id': 'condition', 'description': '地点、建筑或物体的物理状况。', 'value_type': 'string', 'allowed_values': ['完好', '受损', '毁坏']},
    {'id': 'knows', 'description': '人物掌握的重要秘密或真相（写在知情者身上）。', 'value_type': 'string'},
    {'id': 'leader', 'description': '组织的实际领导者。', 'value_type': 'entity_ref'},
    {'id': 'members', 'description': '组织的主要成员。事件写加入（add）与离开（remove）的人，不写整份名单。', 'value_type': 'entity_set'},
    {'id': 'ally', 'description': '组织的同盟或合作对象。', 'value_type': 'entity_ref'},
    {'id': 'holder', 'description': '物品当前的持有者。', 'value_type': 'entity_ref'},
    {'id': 'form', 'description': '人物的身体形态。', 'value_type': 'string'},
]


def slug(s):
    s = (s or '').lower().strip()
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    if s and not s[0].isalpha():
        s = 'e-' + s
    return s[:48]


class Report:
    def __init__(self):
        self.items = collections.defaultdict(list)

    def add(self, kind, text):
        self.items[kind].append(text)


def group_candidates(described, rep, chars=None, pages=None, distinct=()):
    """Which described candidates are one entity: [(representative key, [keys])], heaviest first.

    Joined: the model's same_as links; a name-only candidate whose name one source character already uses; and
    candidates with the same slug, unless that would join two distinct source characters (Gilles de Rais the
    marshal and Gilles de Rais the Caster share a name and are two people).
    Two source characters are joined when they never appear in the same unit and the model calls them one person,
    or one is an NPC figure set named by a name the other is called by at least 20 times: a game draws one person
    with different figure sets from chapter to chapter (Mash had five). Two servants are never joined.
    """
    chars = chars or {}
    distinct = [frozenset(p) for p in distinct]

    def kept_apart(xs, ys):
        """A person found these two to be different ones (the review file's "apart")."""
        xs, ys = set(xs), set(ys)
        return any((p & xs) and (p & ys) for p in distinct)

    units_of = {k: set((chars.get(k) or {}).get('units') or []) for k in described}
    keys = [k for k, d in described.items() if not d.get('skip')]
    parent = {k: k for k in keys}

    def find(k):
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    def sourced(root_):
        return {k for k in keys if find(k) == root_ and not k.startswith(('n:', 'p:'))}

    def apart(xs, ys):
        """Source characters that never share a unit (each has some units), and at most one servant among them."""
        ux = set().union(*(units_of.get(k, set()) for k in xs))
        uy = set().union(*(units_of.get(k, set()) for k in ys))
        servants = [k for k in xs | ys if k.startswith('s') and k[1:].isdigit()]
        return bool(ux) and bool(uy) and not (ux & uy) and len(servants) <= 1

    def union(a, b, why, figure_ok=False, sure=False):
        ra, rb = find(a), find(b)
        if ra == rb:
            return
        if distinct and kept_apart([k for k in keys if find(k) == ra], [k for k in keys if find(k) == rb]):
            return
        if sourced(ra) and sourced(rb) and not sure and not (figure_ok and apart(sourced(ra), sourced(rb))):
            return
        parent[rb] = ra
        rep.add('merged', f'{described[a]["name"]}（{a}）＝{described[b]["name"]}（{b}）：{why}')

    # the source adapter's own finding (a character the script names by a servant's own name is that servant): the
    # two share scenes, drawn with one figure here and another there
    for k in keys:
        s = (chars.get(k) or {}).get('same_as')
        if s and s in parent and s != k:
            union(s, k, f'名字“{(chars.get(k) or {}).get("name")}”是该从者自己的名字', sure=True)
    for k in keys:
        s = described[k].get('same_as')
        if s and s in parent and s != k:
            union(s, k, '模型判定为同一人', figure_ok=True)
    # an NPC figure set named like someone who is called that name at least 20 times elsewhere (the name's owner)
    owner = {}
    for k in keys:
        for lab, n in ((chars.get(k) or {}).get('labels') or {}).items():
            lab = names.clean(lab)
            if lab and n >= 20 and n > owner.get(lab, (None, 0))[1]:
                owner[lab] = (k, n)
    for k in keys:
        if not k.startswith('c:'):
            continue
        o = owner.get(names.clean(described[k]['name']))
        if o and o[0] != k:
            union(o[0], k, f'立绘套，与“{described[k]["name"]}”从未同场', figure_ok=True)
    # names a source-backed entity uses
    used_by = collections.defaultdict(set)
    for k in keys:
        if k.startswith(('n:', 'p:')):
            continue
        d = described[k]
        for n in [d['name']] + d.get('aliases', []) + list((d.get('names') or {}).keys()):
            used_by[names.clean(n)].add(k)
    for k in keys:
        if not k.startswith(('n:', 'p:')):
            continue
        d = described[k]
        hits = set()
        for n in [d['name'], k[2:]]:
            hits |= used_by.get(names.clean(n), set())
        if len(hits) == 1:
            union(next(iter(hits)), k, '名字与该角色一致')
    by_slug = collections.defaultdict(list)
    for k in keys:
        sl = slug(described[k].get('id'))
        if sl:
            by_slug[sl].append(k)
    # one id for two candidates of one kind is one entity, unless the sources give each a page of its own: the model
    # gave 警备员 and 风纪委员 both the id "judgment", and 风纪委员 vanished into 警备员
    def named_alike(a, b):
        pa, pb = page_title(described[a], pages), page_title(described[b], pages)
        return not (pa and pb and pa != pb)
    for sl, ks in by_slug.items():
        for k in ks[1:]:
            if described[k]['kind'] == described[ks[0]]['kind'] and named_alike(ks[0], k):
                union(ks[0], k, f'同一标识 {sl}')
    groups = collections.defaultdict(list)
    for k in keys:
        groups[find(k)].append(k)
    out = []
    for r, ks in groups.items():
        ks.sort(key=lambda k: (k.startswith(('n:', 'p:')), -described[k].get('weight', 0)))
        out.append((ks[0], ks))
    out.sort(key=lambda x: -sum(described[k].get('weight', 0) for k in x[1]))
    return out


def norm_name(s):
    """A name as the engine compares names: case, spaces and punctuation aside."""
    return re.sub(r'[\s·・._\-\'"“”‘’「」『』]+', '', str(s or '').lower())


# what a description must not say: it is read as standing truth, and a change is an event's (the engine's lint warns)
TEMPORAL = re.compile(r'已死|死亡|已经|现在是|目前|成为了|被杀|遇害|身亡')


def stable(desc):
    """A description without what can change: a clause that says someone died or what is so "now" goes (that is an
    event's business); 死亡保险 is a kind of insurance."""
    d = (desc or '').replace('死亡保险', '寿险')
    if not TEMPORAL.search(d):
        return d
    parts = [x for x in re.split(r'(?<=[，。；])', d) if x and not TEMPORAL.search(x)]
    return ''.join(parts).rstrip('，；') + ('。' if parts and not ''.join(parts).endswith('。') else '')


def page_title(d, pages):
    """The title of the wiki page a candidate has (by its name or an alias), or None."""
    if not pages:
        return None
    return next((n for n in [d.get('name')] + list(d.get('aliases') or []) if n and n in pages), None)


def page_kind(title, pages):
    """The kind of entity a wiki page is about, from its infobox (person, organization, place), or None."""
    m = re.match(r'\s*(?:\{\{[^{}]*\}\}\s*)*\{\{Infobox (character|organization|location)', pages.get(title or '') or '', re.I)
    return {'character': 'person', 'organization': 'organization', 'location': 'place'}.get(m.group(1).lower()) if m else None


def page_english(d, pages):
    t = page_title(d, pages)
    m = re.search(r'\|\s*英文(?:名)?\s*=\s*([^\n|{}]+)', pages.get(t) or '') if t else None
    return m.group(1).strip() if m else ''


def build_entities(project, c, rep):
    """The pack's entities, and a resolver from names to their ids."""
    described = read_json(project.p('entities.json'), {}) or {}
    generic = GENERIC_ALIASES | {g.lower() for g in project.get('generic_aliases', [])}
    # a hidden speaker's mask (「？？？」) is no name: no entity is called so and nobody has it as an alias (live
    # 2026-12-05: sixty people who each spoke once as 「？？？」 were joined into one through an entity 「？？？」)
    for d in described.values():
        if names.hidden(d.get('name')):
            d['skip'] = True
        d['aliases'] = [a for a in d.get('aliases') or [] if not names.hidden(a)]
        d['names'] = {n: v for n, v in (d.get('names') or {}).items() if not names.hidden(n)}
    chars = c['characters']
    prot = project.get('protagonist', {})
    ents, key_id = [], {}
    used_ids = set()

    def take_id(want, key):
        base = want if want and ID_OK.match(want) else ''
        if not base:
            if key.startswith('s') and key[1:].isdigit():
                base = f'svt-{key[1:]}'
            else:
                base = f'e-{len(used_ids) + 1}'
        i, out = 2, base
        while out in used_ids:
            out = f'{base}-{i}'
            i += 1
        used_ids.add(out)
        return out

    pid = take_id(slug(prot.get('id', 'protagonist')) or 'protagonist', 'protagonist')
    key_id['protagonist'] = pid
    ents.append({'id': pid, 'name': prot.get('name', '主人公'), 'aliases': list(prot.get('aliases', [])), 'kind': 'person',
                 'static_description': prot.get('description') or '原作的主人公。', 'source_refs': ['source-scripts'], '_names': {}})

    # one wiki's pages (the Chinese one for a wiki project): the same entity has a page in each
    wk = project.get('wiki') or {}
    pages = read_json(os.path.join(ROOT, wk['huiji']), {}) if wk.get('huiji') else {}
    # pairs a person found to be different ones ("apart" in the review file: "c:奥尔加玛丽|c:U－奥尔加玛丽": why)
    apart = [frozenset(k.split('|')) for k in (reviews.load(project).get('apart') or {})]

    def kept_apart(xs, ys):
        xs, ys = set(xs), set(ys)
        return any((p & xs) and (p & ys) for p in apart)
    groups = group_candidates(described, rep, c.get('characters') or {}, pages, apart)
    # candidates of one kind and one name are one entity (live: 史提尔·马格努斯 twice, 英国清教 three times, each
    # described in another batch); the one the story names most keeps its description. A servant's figures stay apart
    # (one name, several classes)
    weight = lambda g: sum(described[k].get('weight', 0) for k in g[1])  # noqa: E731
    one = {}
    for g in sorted(groups, key=lambda g: -weight(g)):
        d = described[g[0]]
        k = (norm_name(d['name']), d['kind'])
        if k in one and not any(chars.get(x, {}).get('servant') for x in g[1] + one[k][1]) and not kept_apart(g[1], one[k][1]):
            one[k][1].extend(g[1])
            rep.add('merged', f'{d["name"]}（{g[0]}）与同名同类的 {described[one[k][0]]["name"]}（{one[k][0]}）合并')
            continue
        one.setdefault(k, g) if k not in one else one.setdefault((k, g[0]), g)
    groups = list(one.values())
    # one name, two kinds (卡提纳正统 as a thing and as a "person"), or one's name another's alias (马瑟斯 of 山缪·李德·
    # 麦奎恩·马瑟斯): one entity, the heavier, unless the wiki gives each a page of its own; a place keeps its own
    # (迦勒底 the institution and 迦勒底 the base, below)
    def page_of_group(g):
        return page_title(described[g[0]], pages)
    merged_into, lead_key = {}, {}
    order = sorted(groups, key=lambda g: -weight(g))
    for i, g in enumerate(order):
        if id(g) in merged_into or any(chars.get(x, {}).get('servant') for x in g[1]):
            continue
        d = described[g[0]]
        gn = norm_name(d['name'])
        ga = {norm_name(a) for k in g[1] for a in described[k].get('aliases', [])}
        for h in order[i + 1:]:
            if id(h) in merged_into or any(chars.get(x, {}).get('servant') for x in h[1]):
                continue
            e = described[h[0]]
            if 'place' in (d['kind'], e['kind']):
                continue
            hn = norm_name(e['name'])
            ha = {norm_name(a) for k in h[1] for a in described[k].get('aliases', [])}
            same = gn == hn or (d['kind'] == e['kind'] and (hn in ga or gn in ha))
            pg, ph = page_of_group(g), page_of_group(h)
            if not same or (pg and ph and pg != ph) or kept_apart(g[1], h[1]):
                continue
            pk = page_kind(pg or ph, pages)
            # the kind its page says, else a thing or a group over a "person" by its name (卡提纳正统 is a sword)
            if d['kind'] != e['kind'] and (pk == e['kind'] or (pk is None and d['kind'] == 'person' and e['kind'] in ('object', 'organization', 'other', 'world'))):
                # the other one is of the kind its page says: it keeps the entity (its key first)
                g[1].extend(h[1])
                lead_key[id(g)] = h[0]
            else:
                g[1].extend(h[1])
            merged_into[id(h)] = g
            rep.add('merged', f'{e["name"]}（{h[0]}，{e["kind"]}）与 {d["name"]}（{g[0]}，{d["kind"]}）同名或互为别名，合并')
    groups = [(lead_key.get(id(g), g[0]), g[1]) for g in groups if id(g) not in merged_into]
    # a vague word is no entity (学校, 城市): the summaries use it for whatever place is meant. Only the built-in words: a
    # project's generic aliases are words no person goes by, and some name an organization (live: 风纪委员, 警备员 were lost)
    kept = []
    for g in groups:
        if described[g[0]]['kind'] in ('place', 'other') and names.clean(described[g[0]]['name']).lower() in GENERIC_ALIASES:
            rep.add('merged', f'{described[g[0]]["name"]}（{g[0]}）是通用词，不作实体')
            continue
        kept.append(g)
    groups = kept
    # a few people named together (史提尔·马格努斯与神裂火织, 史蒂芬妮、麦野、泷壶、绢旗) are not an entity of their own:
    # their names go to each of them (live: 16 such "people", one of them an ITEM member of 天草式 at the start)
    single = {names.clean(described[g[0]]['name']) for g in groups}
    single |= {names.clean(a) for g in groups for k in g[1] for a in described[k].get('aliases', [])}
    def several(n):
        parts = [p for p in (x.strip() for x in names.PAIR_SEP.split(names.clean(n))) if p]
        return len(parts) >= 2 and sum(1 for p in parts if p in single or any(s.startswith(p) for s in single if len(p) >= 2)) >= 2
    kept = []
    for g in groups:
        if described[g[0]]['kind'] in ('person', 'organization') and several(described[g[0]]['name']):
            rep.add('merged', f'{described[g[0]]["name"]}（{g[0]}）是几个人一起，不作实体')
            continue
        kept.append(g)
    groups = kept
    # a person named by what is only the start of another person's name, with no page of their own, is that person
    # (泷壶 of 泷壶理后); a name among its aliases that is someone's page of their own is that someone (live: 天草式's
    # 对马 and 泷壶理后 were one entity, "泷壶", with 泷壶理后's description and 对马's id)
    is_person_page = lambda t: bool(re.match(r'\s*(?:\{\{[^{}]*\}\}\s*)*\{\{Infobox character', pages.get(t) or '', re.I))  # noqa: E731
    by_name = {names.clean(described[g[0]]['name']): g for g in groups if described[g[0]]['kind'] == 'person'}
    for g in list(groups):
        d = described[g[0]]
        n = names.clean(d['name'])
        if d['kind'] != 'person' or n in pages or len(n) < 2:
            continue
        longer = [h for m, h in by_name.items() if h is not g and m.startswith(n) and len(m) > len(n) and m in pages]
        if len(longer) != 1:
            continue
        h = longer[0]
        h[1].extend(g[1])
        groups.remove(g)
        rep.add('merged', f'{d["name"]}（{g[0]}）是 {described[h[0]]["name"]} 的简称，并入')
    # after every merge: a name an entity goes by that is someone's page of their own, and no entity's name, is that
    # someone (live: 天草式's 对马 ended up as an alias of 泷壶理后, through the short name 泷壶)
    entity_names = {norm_name(described[g[0]]['name']) for g in groups}
    for g in list(groups):
        if described[g[0]]['kind'] != 'person':
            continue
        own_name = norm_name(described[g[0]]['name'])
        own = uniq([a for k in g[1] for a in described[k].get('aliases', []) + list((described[k].get('names') or {}).keys())
                    if is_person_page(a) and norm_name(a) != own_name and norm_name(a) not in entity_names and a != page_title(described[g[0]], pages)])
        if not own:
            continue
        gone = set(own) | {page_english({'name': a}, pages) for a in own}
        for k in g[1]:
            described[k] = dict(described[k], aliases=[a for a in described[k].get('aliases', []) if a not in gone],
                                names={x: c for x, c in (described[k].get('names') or {}).items() if x not in gone})
        for a in own:
            k = f'page:{a}'
            en = page_english({'name': a}, pages)
            described[k] = {'key': k, 'name': a, 'aliases': [en] if en else [], 'kind': 'person', 'description': page_lead(project, a) or a,
                            'id': slug(en) or slug(a), 'weight': 1, 'names': {a: 1}}
            groups.append((k, [k]))
            entity_names.add(norm_name(a))
            rep.add('merged', f'{a} 有自己的页面，从 {described[g[0]]["name"]} 分出')
    # people and organizations get the plain slug; a place of the same name gets "-place" (迦勒底 the institution
    # and 迦勒底 the base)
    groups.sort(key=lambda g: described[g[0]]['kind'] == 'place')
    spirits = set()
    # an id two entities want goes by the sources: each takes its own page's English name (风纪委员 is Judgment,
    # 警备员 Anti-Skill)
    wants = collections.Counter(slug(described[r].get('id')) for r, _ in groups)
    for r, ks in groups:
        d = described[r]
        want = slug(d.get('id'))
        if wants[want] > 1 and slug(page_english(d, pages)):
            want = slug(page_english(d, pages))
        if d['kind'] == 'place' and want in used_ids:
            want = f'{want}-place'
        eid = take_id(want, r)
        nm = collections.Counter()
        for k in ks:
            key_id[k] = eid
            for n, cnt in (described[k].get('names') or {}).items():
                nm[names.clean(n)] += cnt or 1
            if chars.get(k, {}).get('spirit'):
                spirits.add(eid)
        desc = stable(d.get('description')) or '（无描述）'
        ents.append({'id': eid, 'name': d['name'], 'aliases': [a for k in ks for a in [described[k]['name']] + described[k].get('aliases', [])], 'kind': d['kind'],
                     'static_description': desc, 'source_refs': ['source-scripts'], '_names': dict(nm)})
    # one name for two people: a servant's class tells them apart (Gilles de Rais as Saber and as Caster)
    by_name = collections.defaultdict(list)
    for e in ents:
        by_name[e['name']].append(e)
    rep_key = {eid: k for k, eid in key_id.items() if k in chars}
    for nm_, es in by_name.items():
        if len(es) > 1:
            for e in es:
                ch = chars.get(rep_key.get(e['id'], ''), {})
                cls = (ch.get('servant') or {}).get('class')
                if cls:
                    e['name'] = f'{nm_}（{cls[:1].upper() + cls[1:]}）'
    # one name for a place and an organization (a base that is both): the place says so
    by_name = collections.defaultdict(list)
    for e in ents:
        by_name[e['name']].append(e)
    for nm_, es in by_name.items():
        if len(es) > 1 and len({e['kind'] for e in es}) == len(es):
            for e in es:
                if e['kind'] == 'place':
                    e['name'] = f'{nm_}（地点）'
                    e['aliases'] = [a for a in e['aliases'] if a != nm_]
                    e['_names'] = {}
    # aliases: the names the story used plus the model's, without generic words. A name several entities use goes
    # to the one the story calls by it far more often (3x), else to none.
    uses = collections.defaultdict(collections.Counter)
    for e in ents:
        for a in [e['name']] + e['aliases']:
            uses[names.clean(a)][e['id']] += 1
        for a, n in e['_names'].items():
            uses[names.clean(a)][e['id']] += max(1, n)
    entity_names = {norm_name(x['name']) for x in ents}
    for e in ents:
        al = []
        for a in uniq([names.clean(x) for x in e['aliases'] + list(e['_names'])]):
            if not a or a == e['name'] or a.lower() in generic or len(a) < 2 and not a.isalpha() or not re.search(r'[^\W\d_]', a):
                continue
            if '〔' in a and a.endswith('〕') and a.split('〔')[0].lower() in generic:
                continue
            if '未在文本中出现' in a or a.startswith('？'):
                continue
            if norm_name(a) in entity_names and norm_name(a) != norm_name(e['name']):
                continue        # another entity's own name (恋查（#029） is not an alias of 恋查)
            u = uses[a]
            if len(u) > 1:
                (top, n1), (_, n2) = u.most_common(2)
                if top != e['id']:
                    continue
                if n1 < 3 * n2:
                    rep.add('alias_collision', f'“{a}” 被 {", ".join(sorted(u))} 共用，未作别名')
                    continue
            al.append(a)
        e['aliases'] = al
    names_seen = collections.Counter(e['name'] for e in ents)
    for e in ents:
        if names_seen[e['name']] > 1:
            rep.add('name_collision', f'同名实体：{e["name"]}（{e["id"]}）')
    # groups the sources describe on a page of their own but the summaries never write as an organization (a rank
    # such as the Level 5s): the project names them (groups: [{id, name, aliases, page}]); their members come from the
    # page in 开局状态. Their aliases are theirs even when generic for anyone else (超能力者 of a person is a rank)
    have = {names.clean(n) for e in ents for n in [e['name']] + e['aliases']}
    for g in project.get('groups', []):
        if names.clean(g['name']) in have or g['id'] in used_ids:
            continue
        used_ids.add(g['id'])
        ents.append({'id': g['id'], 'name': g['name'], 'aliases': [a for a in g.get('aliases', []) if names.clean(a) not in have], 'kind': g.get('kind', 'organization'),
                     'static_description': g.get('description') or page_lead(project, g.get('page') or g['name']) or g['name'], 'source_refs': ['source-scripts'], '_names': {}})
    # resolver over the pack's ids
    # resolving a summary's names is wider than aliases: a title the story uses for one person ("所长" in a chapter
    # with one director) still resolves when that person is far its most frequent owner
    res = names.Resolver()
    for e in ents:
        res.add(e['name'], e['id'], strong=True)
    for a, u in uses.items():
        if not a:
            continue
        top = u.most_common(2)
        if len(top) == 1 or top[0][1] >= 3 * top[1][1]:
            res.add(a, top[0][0])
    for g in project.get('groups', []):
        for a in g.get('aliases', []):
            if any(e['id'] == g['id'] and a in e['aliases'] for e in ents):
                res.add(a, g['id'])
    base = names.from_corpus(c, project)
    for e in ents:
        e.pop('_names', None)
    return ents, res, key_id, base, spirits


def page_lead(project, title):
    """The first sentences of a wiki page (the project's wiki), for a group's description; '' without one."""
    from .nature import clean_wikitext, wiki_pages
    t = wiki_pages(project).get(title) or ''
    t = re.sub(r'^\s*\{\{[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}', '', t, flags=re.S)
    t = clean_wikitext(t, 4000)
    t = re.sub(r'\{\{[^{}]*\}\}', '', t)
    first = next((x.strip() for x in t.split('\n') if x.strip() and not x.strip().startswith(('=', '[', '{', '|'))), '')
    if first and first[0] in '，,、。；：':
        first = title + first      # the name was a template the cleaning took out ({{Nihongo|海原|…}}，全名不明…)
    return first[:200]


def resolve(res, base, key_id, name, cast=None):
    """The entity a name of a summary stands for. `cast`: the source characters whose figures are in the unit the
    summary is of. A bare name that several of them share (one person as two servants: 吉尔·德·雷 the marshal and
    the Caster, 玛尔达 the Rider and the Ruler) is the one who is in the unit, when just one of them is."""
    i = res.get(name)
    if not i:
        k = base.get(name)
        i = key_id[k] if k and k in key_id else None
    if cast:
        n = names.clean(name)
        if not names.CLASS_TAG.search(n):
            who = {key_id[k] for k in base.bearers.get(n, ()) if k in key_id}
            here = {key_id[k] for k in base.bearers.get(n, ()) if k in key_id and k in cast}
            if len(who) > 1 and len(here) == 1 and i not in here and (i is None or i in who):
                return next(iter(here))
    return i


def value_for(pred, v, res, base, key_id):
    if pred == 'alive':
        if isinstance(v, bool):
            return v
        s = str(v).strip().lower()
        return not (s in ('false', '0', 'no', '否', '死亡', '已死亡', 'dead') or '死' in s)
    if pred in ('leader', 'holder'):
        return resolve(res, base, key_id, str(v)) if v not in (None, '') else None
    if pred == 'members':
        vs = v if isinstance(v, list) else [v]
        ids = [resolve(res, base, key_id, str(x)) for x in vs]
        return sorted({x for x in ids if x})
    s = str(v).strip() if v is not None else ''
    return s or None


def eids_add(i, eids):
    if i:
        eids.append(i)
    return i


ORG_KINDS = {'organization', 'world', 'other'}
# a lasting injury (a lost limb, an artificial eye) is a settled state; being knocked out is over within the scene
INJURY_LASTING = r'失去(?:了)?(?:一条|一只|双|左|右|两)?(?:手|臂|腿|眼|足|脚)|截肢|义肢|义眼|残疾|瘫痪'
# facts of a moment, not of a person's life: where they went (not a home), a captivity or a hiding, a disguise or a
# transformation of a fight (live: 上条当麻 stayed 「恩底弥翁内部」 into the next day's 大霸星祭, and a reviewer sent a
# reply back for saying he was at the games)
WHERE_HOME = r'^(?!离开|前往|乘|登上|被)(?:.*宿舍(?!之外)|.*公寓$)|的家$|^家$|^学园都市$|回到学园都市|返回学园都市|爱穗处$|基地$|^重新出现$|^再次现界|^已消灭'
STATUS_MOMENT = r'逮捕|控制(?!权)|拘留|拘押|俘虏|关押(?!于)|绑架|掳走|带走|擒获|被[^，。]{0,6}束缚|看管|藏匿|伪装|潜伏|行踪不明|无法行动|被制服|收押|准备自首|与[^，。]{1,8}同行'
STATUS_LASTING = r'监狱|处刑塔|牢房|终身|永久'
STATUS_RELEASE = r'获释|离开拘留所|脱离[^，。；]*|释放|解除|放弃带走|恢复'
FORM_MOMENT = r'外貌|外形|伪装|黑翼|白翼|光环|八条龙|强制进化|实体化|借用'
INJURY_PASSING = r'^(?:被[^，。；]{0,12})?(?:击倒|打倒|击飞|昏迷|昏倒|晕倒|晕厥|失去意识|昏过去|倒地|倒下|失神|被吹飞)[^，。；]{0,8}$'
CONDITION_WORDS = ((('毁', '塌', '炸', '摧', '烧尽', '沉没', '坠毁', '消失', '覆灭'), '毁坏'), (('修复', '重建', '复原', '恢复原状'), '完好'),
                   (('损', '破', '裂', '坏', '烧', '洞'), '受损'))


def physical(pred, val):
    """(predicate, value) with a physical condition among 完好/受损/毁坏: whatever else a beat says of a place (a
    blackout, a sealed building) is its status."""
    if pred != 'condition' or val in ('完好', '受损', '毁坏') or not isinstance(val, str):
        return pred, val
    for words, v in CONDITION_WORDS:
        if any(w in val for w in words):
            return pred, v
    return 'status', val
THING_KINDS = {'object', 'other', 'place', 'world'}


class FactState:
    """Turns summary changes into facts with the pack's predicates, checking each predicate's domain, and keeps the
    running state the facts depend on (organization members, settled values)."""

    def __init__(self, by_id, rep, spirits=()):
        self.by_id = by_id
        self.rep = rep
        self.spirits = set(spirits)     # summoned beings: their "death" is being destroyed, and they can come back
        self.members = {}
        self.recovery_values, self.settled_where, self.alive_changed = set(), set(), set()
        self.injured = set()

    def kind(self, i):
        return self.by_id.get(i, {}).get('kind')

    def checked(self, ent, pred, val):
        """(entity, predicate, value) with the domain fixed, or None: holder belongs on a thing, members and
        leader on an organization."""
        if not ent or val in (None, '', []):
            return None
        if pred == 'alive' and val is False and ent in self.spirits:
            return ent, 'whereabouts', '已消灭'
        if pred == 'holder':
            if self.kind(ent) == 'person' and isinstance(val, str) and self.kind(val) in THING_KINDS:
                ent, val = val, ent                     # "立香 holder 圣杯" means 圣杯 is held by 立香
            if self.kind(ent) == 'person':
                return None
        if pred in ('members', 'leader') and self.kind(ent) not in ORG_KINDS:
            return None
        if pred == 'condition' and self.kind(ent) == 'person':
            return ent, 'status', val       # a person's state is not a physical condition of a place or thing
        return (ent, *physical(pred, val))

    def apply(self, sid, k, v, obj_name, oid, put):
        # put(entity, predicate, value, op): op "add"/"remove" is who joins or leaves (see changes.py)
        if k in ('joins', 'leaves'):
            if oid and self.kind(sid) != 'person' and v and obj_name and obj_name in v:
                # an organization "joining" another on terms that name it made an agreement with it, it did not
                # become part of it (live: 英国清教 joins 学园都市, 「与学园都市达成合作协议」)
                put(sid, 'ally', oid)
            elif oid and self.kind(oid) in ORG_KINDS:
                cur = set(self.members.get(oid, set()))
                (cur.add if k == 'joins' else cur.discard)(sid)
                self.members[oid] = cur
                put(oid, 'members', [sid], 'add' if k == 'joins' else 'remove')
            elif obj_name:
                put(sid, 'status', f'{"加入" if k == "joins" else "离开"}{obj_name}')
            return
        if k == 'leads':
            if oid and self.kind(oid) in ORG_KINDS:
                put(oid, 'leader', sid, 'add')     # the one in office leaves it (changes.complete)
            elif obj_name:
                put(sid, 'status', f'领导{obj_name}')
            return
        if k == 'obtains':
            if oid and self.kind(oid) != 'person':
                put(oid, 'holder', sid)
            elif obj_name:
                put(sid, 'status', f'获得{obj_name}')
            return
        if k == 'death' and sid in self.spirits:
            k = 'vanish'
        if k == 'death':
            put(sid, 'alive', False)
            self.alive_changed.add(sid)
            for org, cur in list(self.members.items()):
                if sid in cur:
                    cur = set(cur)
                    cur.discard(sid)
                    self.members[org] = cur
                    put(org, 'members', [sid], 'remove')
        elif k == 'vanish':
            put(sid, 'whereabouts', f'已消灭（{v}）' if v else '已消灭')
        elif k == 'revive':
            if sid in self.spirits:
                # a summoned being is summoned again (FGO's 再次现界)
                w = f'再次现界（{v}）' if v else '再次现界'
                put(sid, 'whereabouts', w)
                self.settled_where.add(w)
            else:
                # anyone else comes back: that is what happened to them, not a place (live 2026-11-14: 神之子
                # 「再次现界」, a term of one setting written into another)
                put(sid, 'status', f'复活（{v}）' if v else '复活')
        elif k == 'injury':
            if re.search(INJURY_PASSING, v or ''):
                return      # knocked out, fainted: over within the scene, not a lasting injury
            put(sid, 'injury', v or '受伤')
            self.injured.add(sid)
        elif k == 'recovery':
            val = v or '已痊愈'
            if sid not in self.injured:
                # only an injury that was recorded can end; anything else that "recovers" (memories) is a status
                put(sid, 'status', val)
                return
            self.injured.discard(sid)
            put(sid, 'injury', val)
            self.recovery_values.add(val)
        elif k == 'moves':
            put(sid, 'whereabouts', v)
            if v:
                self.settled_where.add(v)
        elif k == 'learns':
            put(sid, 'knows', v)
        elif k == 'condition':
            put(sid, *physical('condition', v))
        elif k == 'form':
            put(sid, 'form', v)
        else:
            put(sid, 'status', v)


def chapter_ends(edits, R, beats_by_ch):
    """The chapter edit's additions, as summary changes per beat: temporary conditions that end later in the
    chapter, and lasting changes the summaries missed (a death only implied afterwards)."""
    out = collections.defaultdict(list)
    kind_of = {'injury': 'recovery', 'whereabouts': 'moves', 'status': 'status'}
    for cid, ed in edits.items():
        ids = {b['id'] for b in beats_by_ch.get(cid, [])}
        for x in (ed or {}).get('ends', []):
            if x.get('beat') in ids and x.get('predicate') in kind_of:
                out[x['beat']].append({'subject': x['subject'], 'kind': kind_of[x['predicate']], 'value': x.get('value') or '', 'object': ''})
        for x in (ed or {}).get('missed', []):
            if x.get('beat') in ids:
                out[x['beat']].append({'subject': x['subject'], 'kind': x['kind'], 'value': x.get('value') or '', 'object': ''})
    return out


def full_date(text):
    """(year, month, day, minute of day or None) for the first full date a text states, else None."""
    if not text:
        return None
    for f in dates.scan(text):
        v = f['value']
        if f['kind'] == 'date' and v.get('day') and v.get('month') and v.get('year'):
            rest = text[text.find(f['text']) + len(f['text']):][:40] if f['text'] in text else ''
            return v['year'], v['month'], v['day'], timeline.time_of(rest) if rest else timeline.time_of(text)
    return None


ERA_RX = re.compile(r'^(AD|A\.D\.|BC|B\.C\.)\s*[:.]?\s*(\d{1,5})(\?)?$', re.I)


def era_year(era):
    """'AD:1431' -> (1431, ''), 'B.C.1000?' -> (-1000, '?'); None for anything else."""
    m = ERA_RX.match((era or '').strip())
    if not m:
        return None
    y = int(m.group(2))
    return (-y if m.group(1).upper().startswith('B') else y), m.group(3) or ''


def place_frames(events, ents):
    """Time frames of places: a place used only by the events of one frame belongs to it (the engine then knows a
    scene there is in that frame); places also used at home or in several frames stay in the main frame."""
    used = collections.defaultdict(set)
    for e in events:
        for l in e['location_ids']:
            used[l].add(e.get('frame_id'))
    for ent in ents:
        if ent['kind'] != 'place':
            continue
        fs = used.get(ent['id'])
        if fs and len(fs) == 1 and None not in fs:
            ent['frame_id'] = next(iter(fs))
        else:
            ent.pop('frame_id', None)


def chapter_frame(project, ch, fr):
    """A chapter set in another time or world gets a time frame (the engine's frames): its local era is in the data
    and is not the home side's present. Local dates are not known day by day, so the clock is a label."""
    era = (ch.get('era') or '').strip()
    if era in ('', '-'):
        return None
    tl = project.get('timeline', {})
    oy = int(str(tl.get('origin_date', '2000'))[:4])
    lo, hi = tl.get('home_years', [oy - 1, oy + 30])
    ey = era_year(era)
    if ey and ey[0] > 0 and lo <= ey[0] <= hi and not ey[1]:
        return None
    if ey:
        y, q = ey
        label = (f'公元前{-y}年' if y < 0 else f'公元{y}年') + ('（？）' if q else '') + '，具体日期不明'
    else:
        label = f'当地年代：{era}'
    desc = ' '.join(x for x in [fr.get('relation') or '', f'当地年代（数据）：{era}。'] if x)
    return {'id': f'frame.{ch["id"]}', 'name': (fr.get('label') or ch['title']).strip()[:80], 'description': desc[:400],
            'clock': {'kind': 'unlinked', 'label': label}}


def stated_anchors(project, chapters, beats_by_ch, units, unit_of, clock):
    """Dates the story itself states for a beat, in the home calendar: the beat's stated time, else (for a unit's
    first beat) a date heading the unit's text or in its title. Only full dates (year, month, day) within the
    home years, and only for beats at home or in a chapter without a local era of its own."""
    tl = project.get('timeline', {})
    oy = clock.origin.year
    lo, hi = tl.get('home_years', [oy - 1, oy + 30])
    out = {}
    started = set()
    for ch in chapters:
        local = (ch.get('era') or '-') not in ('', '-')
        for b in beats_by_ch[ch['id']]:
            u = units[unit_of[b['id']]]
            first = u['id'] not in started
            started.add(u['id'])
            if local and not b.get('home'):
                continue
            cands = [('文中', b['time']['stated'])]
            if first:
                cands += [('开头', unit_text(project, u)[:160]), ('标题', u['title'])]
            for src_, text in cands:
                d = full_date(text)
                if d and lo <= d[0] <= hi:
                    y, mo, da, mi = d
                    if mi is None:
                        mi = timeline.time_of(b['time']['stated'])
                    try:
                        t = clock.tick(f'{y:04d}-{mo:02d}-{da:02d}') + (mi if mi is not None else 8 * 60)
                    except ValueError:
                        continue
                    out[b['id']] = (t, f'{y}年{mo}月{da}日（{src_}）')
                    break
    return out


LASTING_PREDICATES = {'alive', 'members', 'leader', 'ally', 'holder', 'knows'}


def _target(o):
    f = o.get('fact') or o
    return f['entity_id'], f['predicate']


def _story_end(events, ev, told_again=()):
    """The last event of an event's story (by time). Not one that is another event told again (`told_again`): it goes into
    the event it repeats, wherever that one stands, and it has no time of its own (FGO w311: the one line of .029
    stood last in its chapter, so every "until the story ends" ended on day six, at .009.b2)."""
    at = lambda x: x['when']['earliest']['day'] * 1440 + x['when']['earliest']['minute']  # noqa: E731
    mine = [x for x in events if x.get('arc_id') == ev.get('arc_id') and x['id'] not in told_again]
    return max(mine, key=at)['id'] if mine else None


def _until(u, events, ev, told_again=()):
    """A review or proposal "until" as the pack writes it ("story_end": the last event of the story)."""
    if u == 'story_end':
        last = _story_end(events, ev, told_again)
        return {'event': last} if last and last != ev['id'] else 'lasting'
    return u


def _merged_into(rv):
    """entity id -> the id a person's merges give it in the end (review `entities` merge_into, followed through)."""
    into = {a: c['merge_into'] for a, c in (rv.get('entities') or {}).items() if c.get('merge_into')}
    for a in list(into):
        seen_ = {a}
        while into[a] in into and into[a] not in seen_:
            seen_.add(into[a])
            into[a] = into[into[a]]
    return into


def cover(pack):
    """The pack covers its events at the times they finally have - a person's times among them (a scene of long ago, told
    late, lies before every first guess; a part told twice and dropped no longer counts) - from the day before the first
    to the day after the last; the baseline is where the coverage starts."""
    if not pack['events']:
        return
    first = min(e['when']['earliest']['day'] for e in pack['events'])
    last = max(e['when']['latest']['day'] for e in pack['events'])
    pack['coverage']['start'] = {'day': first - 1, 'minute': 0}
    pack['coverage']['end'] = {'day': last + 1, 'minute': 1439}
    pack['initial_state']['at'] = dict(pack['coverage']['start'])


def apply_impacts(events, rv, proposals, marks_of, by_id, spirits=(), told_again=()):
    """Adds what an event changes beyond itself (checked in the review file, else proposed, marked)."""
    lookup = {}
    for e in by_id.values():
        for n in [e.get('name')] + list(e.get('aliases') or []):
            if n:
                lookup.setdefault(n, e['id'])
    from . import impacts as _impacts
    into = _merged_into(rv)
    for ev in events:
        cast = ((rv.get('events') or {}).get(ev['id']) or {}).get('recast') or {}

        def final(i):
            # the id an entity has in the built pack: a person's recast in this event, then the merges (both are
            # applied after this; a checked impact is written for the built pack's id)
            i = cast.get(i, i)
            return into.get(i, i)
        r = rv['impacts'].get(ev['id'])
        prop = proposals.get(ev['id'])
        if prop and prop.get('of', _impacts.told(ev)) != _impacts.told(ev):
            prop = None         # a proposal of the event as it was told before (its unit was summarized again)
        adds = r['effects'] if r else [dict(a, entity=lookup.get(a.get('entity'), a.get('entity'))) for a in (prop or {}).get('add', [])]
        if not r:
            marks_of.setdefault(ev['id'], []).append('影响未经人工核对' if prop else '影响尚未分析（运行 impacts）')
        for a in adds:
            ent = a.get('entity')
            if ent not in by_id:
                marks_of.setdefault(ev['id'], []).append(f'影响里的“{ent}”不是包里的实体')
                continue
            op = a.get('op') or 'set'
            val = a.get('value')
            if a['predicate'] == 'alive' and not isinstance(val, bool):
                val = str(val).strip().lower() not in ('false', '死亡', '死', '已死亡', 'dead', '0')
            if a['predicate'] in ('members', 'leader', 'holder', 'ally') and isinstance(val, (str, list)):
                vals = val if isinstance(val, list) else [val]
                ids = [lookup.get(v, v) for v in vals]
                if any(i not in by_id for i in ids):
                    marks_of.setdefault(ev['id'], []).append(f'影响里的“{"、".join(str(v) for v in vals)}”不是包里的实体')
                    continue
                val = ids if a['predicate'] == 'members' else ids[0]
            pred = a['predicate']
            until = a.get('until', 'lasting')
            if pred == 'alive' and val is False and ent in spirits:
                # a summoned being's "death" is its being destroyed: gone for the rest of this story, not dead
                # (the same rule the summaries' own effects go by: FactState.checked)
                pred, val, until = 'whereabouts', '已消灭', 'story_end' if until == 'lasting' else until
            if pred == 'condition':
                pred, val = physical(pred, val)
            eff = {'op': op, 'fact': {'entity_id': ent, 'predicate': pred, 'value': val}} if op == 'set' else {'op': op, 'entity_id': ent, 'predicate': pred, 'value': val}
            eff['until'] = _until(until, events, ev, told_again)
            if r:
                eff['_checked'] = True      # a person said how long it holds (end_recoveries reads this and takes it off)
            same = [o for o in ev['canonical_effects'] if _target(o) == (ent, pred)]
            if a.get('replace'):
                # ... and what it replaces is the event's own state of that entity under whatever id the summary gave
                # it (live: fgo w400.001.b5, the summary's 「新·迦勒底」 is `novum-chaldea`, merged into `chaldea`; the
                # checked state for `chaldea` stood beside the one it was to replace)
                same = [o for o in ev['canonical_effects'] if (final(_target(o)[0]), _target(o)[1]) == (final(ent), pred)]
            if same and not a.get('replace') and r and op == 'set' and not any((o.get('fact') or o).get('value') == val for o in same):
                # a person wrote another value than the event's own. Where they also took the event's own out (the ends
                # review: drop), theirs is the state (live: fgo w102.012.b4, 布狄卡 「被俘」 written by hand beside the
                # summary's 「获救」 dropped - the hand state was left out without a word); else it is for them to say
                ends_ = [rv['ends'].get(reviews.end_key(ev['id'], i, pred)) for i in (final(ent), ent)]
                if all(any(d and d.get('until') == 'drop' and decided_for(d, (o.get('fact') or o).get('value')) for d in ends_) for o in same):
                    a = dict(a, replace=True)
                else:
                    marks_of.setdefault(ev['id'], []).append(f'核对过的影响 {ent}.{pred} 与事件自己的状态不同：写 "replace" 换掉它，或删去其中一条')
                    continue
            if same and not a.get('replace'):
                # the event already writes this fact: a checked impact says replace to change it
                marks_of.setdefault(ev['id'], []).append(f'影响 {ent}.{pred} 与事件已有的效果重叠') if not r else None
                continue
            if same:
                ev['canonical_effects'] = [o for o in ev['canonical_effects'] if o not in same]
                for o in ev.get('outcomes') or []:
                    if (final(o['entity_id']), o['predicate']) == (final(ent), pred) and o.get('op', 'set') == op:
                        o['value'] = val
            ev['canonical_effects'].append(eff)
            if ent not in ev['entity_ids']:
                ev['entity_ids'].append(ent)


def decided_for(r, val):
    """A person's end decision `r` (review `ends`) is for the state with this value: its `value`, or one under `also` -
    another state of the same event that the one decision covers, because a merge of entities put both on one entity
    and predicate (live: fgo w403.022.b5, the two halves of 岩窟王 each with a status, one entity in the end)."""
    return bool(r) and (r.get('value') == val or val in (r.get('also') or []))


def apply_ends(events, rv, proposals, marks_of, by_id, told_again=()):
    """Gives every effect its "until": lasting by its nature, else the review file's decision for that value, else the
    model's proposal (marked), else lasting (marked)."""
    ids = {e['id'] for e in events}
    # a decision or a proposal names an entity as the built pack does: by the id a person's merge gave it (review
    # `entities` merge_into, applied after this). Live: 中央管制室 merged into 迦勒底管制室, and the checked end of its
    # 毁坏, written for the pack's id, was not found
    into = _merged_into(rv)

    def found(table, ev_id, ent, pred, val=None):
        # ... and by the entity a person read it as in this event (review `events.<id>.recast`, applied after this too)
        cast = ((rv.get('events') or {}).get(ev_id) or {}).get('recast') or {}
        # the id the built pack ends up with comes first: a decision is written for that one, and an older proposal
        # under the id the name went to before (月球迪拜: a safehouse told as another story's place) must not win
        got = [r for r in (table.get(reviews.end_key(ev_id, i, pred)) if i else None for i in (into.get(cast.get(ent)), cast.get(ent), into.get(ent), ent)) if r is not None]
        # a decision is for one value. Where a recast or a merge puts two states of an event on one entity and predicate,
        # each has its own decision under the id it was read as: the one written for this value wins over the first
        # found (live: toaru agitate.001.b24, 恋查 recast as #028: the summary's state, dropped by hand under `rensa`,
        # was looked up under `rensa-028`, found the decision for the other state there, and stayed in the pack)
        for r in got:
            if val is not None and decided_for(r, val):
                return r
        if got:
            return got[0]
        # an event told again goes into the one kept (below), and the states it carries there are read, and decided, as
        # that event's (live: fgo w302.015.b6 into w302.014.b10 - 苏鲁特's 真身现界, decided under the kept event, came out lasting)
        kept = told_again.get(ev_id) if isinstance(told_again, dict) else None
        return found(table, kept, ent, pred, val) if kept else None

    # what a person's corrections take out next (review `events.<id>.drop`, an entity dropped): no end to decide
    out_ents = {a for a, c in (rv.get('entities') or {}).items() if c.get('drop')}

    def going(ev, o):
        ent, pred = _target(o)
        return ent in out_ents or any(d.get('entity') == ent and d.get('predicate') == pred and (not d.get('op') or d['op'] == o.get('op', 'set'))
                                      for d in ((rv.get('events') or {}).get(ev['id']) or {}).get('drop') or [])

    for ev in events:
        unchecked = undecided = 0
        # a state a person found wrong (the summary misread the source): out, with its outcome
        def decided(o):
            r = found(rv['ends'], ev['id'], *_target(o), o['fact']['value'])
            if decided_for(r, o['fact']['value']):
                return r, True
            if 'until' in o:
                # a checked impact says how long it holds: the model's proposal for that state does not take it out
                # (live: fgo w103.015.b6, 魔神佛钮司 已消灭 written by hand, dropped by a proposal made after it)
                return None, False
            p = found(proposals, ev['id'], *_target(o), o['fact']['value'])
            return (p, False) if p and p.get('value') == o['fact']['value'] else (None, False)
        drop = [o for o in ev['canonical_effects'] if o.get('op', 'set') == 'set' and (decided(o)[0] or {}).get('until') == 'drop']
        proposed_drops = sum(1 for o in drop if not decided(o)[1])
        if proposed_drops:
            marks_of.setdefault(ev['id'], []).append(f'{proposed_drops} 项状态被提议删去，未经人工核对')
        if drop:
            gone = {_target(o) for o in drop}
            ev['canonical_effects'] = [o for o in ev['canonical_effects'] if o not in drop]
            ev['outcomes'] = [o for o in ev.get('outcomes') or [] if (o['entity_id'], o['predicate']) not in gone]
            # a HARD event whose required results were all wrong locks what it still writes (as one that names none);
            # one that writes nothing more requires nothing: it is no contract, so not HARD
            if ev.get('classification') == 'HARD' and not ev['outcomes']:
                ev['outcomes'] = [dict(o['fact']) if o.get('op', 'set') == 'set' else {k: o[k] for k in ('entity_id', 'predicate', 'value', 'op')}
                                  for o in ev['canonical_effects'] if o.get('op', 'set') != 'unset']
                if not ev['outcomes']:
                    ev['classification'], ev['required_description'] = 'SOFT', None
        for o in ev['canonical_effects']:
            op = o.get('op', 'set')
            if op == 'unset':
                continue
            ent, pred = _target(o)
            r = found(rv['ends'], ev['id'], ent, pred, o['fact']['value']) if op == 'set' else None
            prop = found(proposals, ev['id'], ent, pred, o['fact']['value']) if op == 'set' else None
            # a state whose value is an entity (who holds it) is decided for that entity under the id a person's merge
            # gives it (live: fgo w202.017.b12, the grail held by a 海伦娜 merged into 海伦娜 later: the decided end was
            # not found and the holding came out lasting)
            held = o['fact']['value'] if op == 'set' else None
            if r and (decided_for(r, held) or (isinstance(held, str) and decided_for(r, into.get(held)))) and pred in LASTING_PREDICATES and r.get('until') not in (None, 'drop'):
                # a holding or an alliance that the story ends (加纳 throws the shield away): a person says when
                o['until'] = _until(r['until'], events, ev, told_again)
                continue
            if pred in LASTING_PREDICATES or op != 'set':
                # lasting by its nature - unless a person's checked impact says when it ends (a thing held for one
                # story: fgo w107.023.b1, the grail in hand until the chapter ends)
                if not (op == 'set' and o.get('_checked') and 'until' in o):
                    o['until'] = 'lasting'
                continue
            val = o['fact']['value']
            # how long a state holds is the ends review's to say, an impact's own until only without one (live: the
            # impact's "lasting" kept 麦野 倒下 a year on, though the ends review had made it six hours)
            if decided_for(r, val):
                o['until'] = _until(r['until'], events, ev, told_again)
                o['_checked'] = True
                continue
            if 'until' in o:        # a checked impact brings its own
                continue
            if going(ev, o):
                o['until'] = 'lasting'
                continue
            if pred in ('injury', 'status') and RECOVERED.match(str(val or '')):
                # a recovery is the end of the earlier state, not a state (end_recoveries takes it out next): it has
                # no end of its own to decide (live: fgo w103.008.b1, 阿斯忒里俄斯 已痊愈 left the event marked)
                o['until'] = 'lasting'
                continue
            if (prop or {}).get('value') == val:
                o['until'] = _until(prop['until'], events, ev, told_again)
                unchecked += 1
            else:
                o['until'] = 'lasting'
                undecided += 1
            u = o['until']
            if isinstance(u, dict) and 'event' in u and (u['event'] not in ids or u['event'] == ev['id']):
                o['until'] = 'lasting'
                marks_of.setdefault(ev['id'], []).append(f'{ent}.{pred} 的结束事件 {u["event"]} 不可用')
        if unchecked:
            marks_of.setdefault(ev['id'], []).append(f'{unchecked} 项状态的持续时间未经人工核对')
        if undecided:
            marks_of.setdefault(ev['id'], []).append(f'{undecided} 项状态还没有结束方式（运行 ends）')


RECOVERED = re.compile(r'^已?(痊愈|康复|恢复|苏醒)(?:$|[，,。；（(])')


def end_recoveries(events):
    """A recovery is the end of a state, not a state: "injury 已痊愈" written as a lasting fact said nothing the end of
    the injury did not, and it took the place of what else the event did to the same person (live 2026-11-14:
    biohacker.b44, 上条 burnt in the event, recorded only as "已痊愈" from the malaria before). The earlier state of
    the same person and predicate now ends at this event (when it did not end earlier), and the recovery goes.
    Not a state whose end a person decided (`_checked`, set where the review file's ends and impacts are applied, taken
    off here): a summary's "已恢复" names no state, and the latest one of that person need not be the one that is over
    (live: fgo w402.016.b3, 难敌 patched up after a fight ended his alliance, checked to hold to the last battle).
    Returns how many were turned into ends."""
    T = lambda e: e['when']['earliest']['day'] * 1440 + e['when']['earliest']['minute']  # noqa: E731
    at = {e['id']: T(e) for e in events}
    n = 0
    for e in sorted(events, key=T):
        keep = []
        for o in e['canonical_effects']:
            f = o.get('fact') or {}
            if o.get('op', 'set') != 'set' or f.get('predicate') not in ('injury', 'status') or not RECOVERED.match(str(f.get('value') or '')):
                keep.append(o)
                continue
            n += 1
            # the latest earlier state of that person and predicate that still holds now
            prev = None
            for g in events:
                if at[g['id']] >= at[e['id']] or g is e:
                    continue
                for q in g['canonical_effects']:
                    qf = q.get('fact') or {}
                    if q.get('op', 'set') == 'set' and qf.get('entity_id') == f['entity_id'] and qf.get('predicate') == f['predicate'] and not RECOVERED.match(str(qf.get('value') or '')):
                        if prev is None or at[g['id']] > at[prev[0]['id']]:
                            prev = (g, q)
            if prev:
                u = prev[1].get('until')
                ends = (at.get(u['event'], 10 ** 12) if isinstance(u, dict) and 'event' in u else
                        at[prev[0]['id']] + u['minutes'] if isinstance(u, dict) and 'minutes' in u else 10 ** 12)
                if ends > at[e['id']] and not prev[1].get('_checked'):
                    prev[1]['until'] = {'event': e['id']}
        if len(keep) != len(e['canonical_effects']):
            gone = {(o.get('fact') or {}).get('entity_id', '') + '|' + (o.get('fact') or {}).get('predicate', '') for o in e['canonical_effects'] if o not in keep}
            e['canonical_effects'] = keep
            e['outcomes'] = [o for o in e.get('outcomes') or [] if f"{o.get('entity_id')}|{o.get('predicate')}" not in gone or not RECOVERED.match(str(o.get('value') or ''))]
    for e in events:
        for o in e['canonical_effects']:
            o.pop('_checked', None)
    return n


EVENT_ID = re.compile(r'(?<![A-Za-z0-9])([a-z][a-z0-9-]*\.\d{3}\.b\d+)(?![A-Za-z0-9])')
BUILDER_WORDS = ((re.compile(r'\s*(?<![A-Za-z])beats?(?![A-Za-z])\s*'), '事件'), (re.compile(r'\s*(?<![A-Za-z])arc(?![A-Za-z])\s*'), '篇章'))


def plain_text(pack):
    """What the models wrote for the builder, not for the game, said in the game's words: an event id in a text is the
    event's title, the builder's "beat" and "arc" are 事件 and 篇章, a story's id in a description is its title
    (live 2026-11-14: 「为itsuwa.001.b8她赶到巨石阵…」, 「此 beat 揭示…」, 「在 handcuffs 章节中作为场景出现」).
    Returns how many texts changed."""
    titles = {e['id']: e['title'] for e in pack['events']}
    arcs = {a['id'].split('.', 1)[-1]: a['title'] for a in pack.get('arcs') or []}
    n = 0

    def fix(t):
        u = EVENT_ID.sub(lambda m: f'「{titles[m.group(1)]}」' if m.group(1) in titles else m.group(0), t)
        for rx, w in BUILDER_WORDS:
            u = rx.sub(w, u)
        u = re.sub(r'在\s*([a-z][a-z0-9-]*)\s*(?:章节|篇章)中', lambda m: f'在{arcs[m.group(1)]}中' if m.group(1) in arcs else m.group(0), u)
        return u
    for e in pack['events']:
        s = e.get('summary') or {}
        for k in ('background', 'trigger', 'course', 'result', 'aftermath', 'impact', 'note'):
            if isinstance(s.get(k), str):
                u = fix(s[k])
                n += u != s[k]
                s[k] = u
        for m in s.get('motives') or []:
            u = fix(m.get('motive') or '')
            n += u != (m.get('motive') or '')
            m['motive'] = u
        p = e.get('participation') or {}
        if p.get('hook'):
            u = fix(p['hook'])
            n += u != p['hook']
            p['hook'] = u
        if e.get('author_note'):
            u = e['author_note']
            for rx, w in BUILDER_WORDS:
                u = rx.sub(w, u)
            n += u != e['author_note']
            e['author_note'] = u
    for x in pack['entities']:
        if x.get('static_description'):
            u = fix(x['static_description'])
            n += u != x['static_description']
            x['static_description'] = u
    return n


def scene_places(beat, spot, where):
    """Where a beat happens: the places it names. The unit's spot on the chapter's map is only where the unit is
    entered: it stands in when the beat names no place of its own (a scene elsewhere is not at the spot too), and never
    for a beat at home (the control room, between two transfers). `where` gives a place name's entity ids."""
    locs = [i for pl in beat['places'] for i in where(pl)]
    if not locs and not beat.get('home') and spot:
        locs = where(spot)
    return locs


def duplicates_into(by_id, rv, marks_of=None):
    """The events the review file calls another event told again: ({gone: kept}, {gone: carry its states})."""
    into, carry = {}, {}
    for k, d in sorted((rv.get('duplicates') or {}).items()):
        a, b = k.split('|')
        if not d.get('same') or a not in by_id or b not in by_id:
            continue
        keep = d.get('keep')
        if keep not in (a, b):
            if marks_of is not None:
                marks_of.setdefault(a, []).append(f'重复：{k} 没写保留哪一个')
            continue
        into[b if keep == a else a] = keep
        carry[b if keep == a else a] = d.get('carry', True)
    def root(x):
        seen = set()
        while x in into and x not in seen:
            seen.add(x)
            x = into[x]
        return x
    into = {x: root(x) for x in into}
    return {x: k for x, k in into.items() if x != k}, carry


def merge_duplicates(pack, rv, marks_of):
    """One event told twice (a chapter retold in a later part of its story, or in another story) is one event: a
    person decided it (review file `duplicates`: {"a|b": {"same": true, "keep": id, "carry": true}}); the other one goes,
    and what it adds is kept on the one that stays: its people and places, its links and the ends that pointed at it,
    and the states it sets that the kept one does not ("carry", the default; false when a person found them wrong).
    Returns {gone: kept}."""
    by_id = {e['id']: e for e in pack['events']}
    into, carry = duplicates_into(by_id, rv, marks_of)
    target = lambda o: ((o.get('fact') or o)['entity_id'], (o.get('fact') or o)['predicate'], o.get('op', 'set'))  # noqa: E731
    for x, k in into.items():
        g, e = by_id[x], by_id[k]
        if g.get('classification') == 'HARD' and e.get('classification') != 'HARD':
            marks_of.setdefault(k, []).append(f'重复：合并掉的 {x} 是 HARD，保留的不是')
        for f in ('entity_ids', 'location_ids'):
            e[f] = list(dict.fromkeys((e.get(f) or []) + (g.get(f) or [])))
        have = {c['entity_id'] for c in e.get('cast') or []}
        extra = [dict(c, at=dict(e['when']['earliest'])) for c in g.get('cast') or [] if c['entity_id'] not in have]
        if extra:
            e['cast'] = (e.get('cast') or []) + extra
        mine = {target(o) for o in e['canonical_effects']}
        # "carry": false when what the other telling writes is wrong (a person read both)
        add = [o for o in g['canonical_effects'] if target(o) not in mine] if carry.get(x, True) else []
        e['canonical_effects'] += add
        if e.get('classification') != 'HARD':
            e['outcomes'] = (e.get('outcomes') or []) + [dict(o['fact']) if o.get('op', 'set') == 'set' else {q: o[q] for q in ('entity_id', 'predicate', 'value', 'op')} for o in add if o.get('op', 'set') != 'unset']
        e['author_note'] = (e.get('author_note') or '') + f'。同一件事在 {x}（{g["title"]}）又讲了一遍，已并入此处'
    if not into:
        return into
    for e in pack['events']:
        for o in e['canonical_effects']:
            u = o.get('until')
            if isinstance(u, dict) and u.get('event') in into:
                o['until'] = {'event': into[u['event']]} if into[u['event']] != e['id'] else 'lasting'
    edges, seen = [], set()
    for ed in pack.get('edges') or []:
        a, z = into.get(ed['from'], ed['from']), into.get(ed['to'], ed['to'])
        if a == z or (a, z, ed['relation']) in seen:
            continue
        seen.add((a, z, ed['relation']))
        edges.append(dict(ed, **{'from': a, 'to': z}))
    pack['edges'] = edges
    for arc in pack.get('arcs') or []:
        arc['event_ids'] = [i for i in arc['event_ids'] if i not in into]
    pack['events'] = [e for e in pack['events'] if e['id'] not in into]
    for x in into:
        marks_of.pop(x, None)
    return into


def end_before_dependents(events, edges, cert):
    """An event with a known time whose end the sources do not state is over when an event that follows from it
    (enables / precedes) begins: its window ends just before that start (live: 病毒提前启动 20:00–20:30 and 头部中枪
    at 20:12, which it enables). Windows a person set (the review file) are theirs and are not touched."""
    by_id = {e['id']: e for e in events}
    tick = lambda w: w['day'] * 1440 + w['minute']  # noqa: E731
    for ed in edges:
        if ed['relation'] not in ('enables', 'precedes'):
            continue
        a, z = by_id.get(ed['from']), by_id.get(ed['to'])
        if not a or not z or (cert.get(a['id']) or {}).get('checked'):
            continue
        if a['when']['precision'] not in ('minute', 'range') or z['when']['precision'] not in ('minute', 'range'):
            continue
        lo, hi, start = tick(a['when']['earliest']), tick(a['when']['latest']), tick(z['when']['earliest'])
        if lo <= start < hi:
            end = max(lo, start - 1) if start > lo else lo
            a['when']['latest'] = {'day': end // 1440, 'minute': end % 1440}
            if end == lo:
                a['when']['precision'] = 'minute'


def narrow_by_order(events, edges, origin=None):
    """A window that only says "some time then" is narrowed by what the order of events already settles: an event
    that follows another (enables / precedes) is not earlier than that one's earliest time, and the other is not later
    than its latest (live: five 大霸星祭 beats known only as "下午", between 初遇欧莉安娜 at 13:00 and an event of
    中午 they lead to, were each shown as 12:00–17:59). Nothing is invented: only bounds the stated times and the order
    give. A known time (minute/range) is not changed here. Returns [(edge, why)] where the order cannot hold: a
    window would close before it opens (the order or a window is wrong; a check lists it)."""
    by_id = {e['id']: e for e in events}
    tick = lambda w: w['day'] * 1440 + w['minute']  # noqa: E731
    exact = lambda e: e['when']['precision'] in ('minute', 'range')  # noqa: E731
    order = [ed for ed in edges if ed['relation'] in ('enables', 'precedes') and ed['from'] in by_id and ed['to'] in by_id]
    lo = {i: tick(e['when']['earliest']) for i, e in by_id.items() if e['when'].get('earliest')}
    hi = {i: tick(e['when']['latest']) for i, e in by_id.items() if e['when'].get('latest')}
    first = dict(lo), dict(hi)
    bad = []
    for _ in range(50):
        moved = False
        for ed in order:
            a, z = ed['from'], ed['to']
            if a not in lo or z not in lo:
                continue
            if not exact(by_id[z]) and lo[z] < lo[a] <= hi[z]:
                lo[z], moved = lo[a], True
            if not exact(by_id[a]) and hi[a] > hi[z] >= lo[a]:
                hi[a], moved = hi[z], True
        if not moved:
            break
    for ed in order:
        a, z = ed['from'], ed['to']
        if a in lo and z in lo and (lo[z] < lo[a] and hi[z] < lo[a]):
            bad.append((ed, '后一件的窗口在前一件开始之前就结束了'))
    for i, e in by_id.items():
        if i not in lo or (lo[i], hi[i]) == (first[0][i], first[1][i]):
            continue
        w = e['when']
        w['earliest'], w['latest'] = {'day': lo[i] // 1440, 'minute': lo[i] % 1440}, {'day': hi[i] // 1440, 'minute': hi[i] % 1440}
        span = hi[i] - lo[i]
        if w['precision'] in ('days', 'month', 'year') and lo[i] // 1440 == hi[i] // 1440:
            w['precision'] = 'day' if (lo[i] % 1440, hi[i] % 1440) == (0, 1439) else 'part_of_day'
        elif w['precision'] in ('month', 'year') and span < 27 * 1440:
            w['precision'] = 'days'
        elif w['precision'] == 'day' and (lo[i] % 1440, hi[i] % 1440) != (0, 1439):
            w['precision'] = 'part_of_day'
        if origin is not None:
            f = lambda t: (origin + dt.timedelta(minutes=t)).strftime('%m-%d %H:%M')  # noqa: E731
            note = f'按先后在 {f(lo[i])} 至 {f(hi[i])} 之间'
            head, sep, said = w['label'].partition('；文中：')
            w['label'] = f'{head}；{note}{sep}{said}'
        # the people's own times in it stay inside it
        for c in e.get('cast') or []:
            if isinstance(c.get('at'), dict):
                t = min(max(tick(c['at']), lo[i]), hi[i])
                c['at'] = {'day': t // 1440, 'minute': t % 1440}
    return bad


def mark_shared_windows(events, rv, marks_of):
    """Every event gets a time of its own. One whose sources give no clock has a window ("some time that evening"), and
    a game needs a moment: the timeline drew events of one story that share a window as one moment, and a lone window
    leaves the GM to guess (user: "原作没给精确时间，你可以手动加…反正这玩意是游戏"; then: do the lone ones too). Each
    is marked until a person gives it its own time in the review file; events of a story that share a window are told
    apart (第 k/n 件), as they happen one after another."""
    tick = lambda w: w['day'] * 1440 + w['minute']  # noqa: E731
    groups = collections.defaultdict(list)
    for e in events:
        w = e['when']
        if w['precision'] in ('minute', 'range') or not w.get('earliest'):
            continue
        groups[(e.get('arc_id'), tick(w['earliest']), tick(w['latest']))].append(e)
    for evs in groups.values():
        for k, e in enumerate(evs, 1):
            marks_of.setdefault(e['id'], []).append(f'时间：与同一窗口的 {len(evs)} 件事共用时间（第 {k}/{len(evs)} 件），需要分配各自的时间' if len(evs) > 1
                                                    else '时间：原文没有钟点，需要分配一个时间')


def reviewed_time(old, x, origin_d):
    """The time a person gave an event (review file `times`), in place of the builder's first guess `old`. A bare
    confirmation (核对) of the window the builder had leaves the builder's own words; what a person says of the time is
    theirs even when the window is the one first guessed (live: fgo, 8 hand estimates that met the first guess once the
    chapter anchors were the hand calendar's read as plain clock times, not as estimates)."""
    lo, hi = reviews.to_tick(origin_d, x['from']), reviews.to_tick(origin_d, x['to'])
    same = (old['precision'], old['lo'], old['hi']) == (x['precision'], lo, hi)
    note = x.get('note', '')
    return {'precision': x['precision'], 'lo': lo, 'hi': hi, 'review': None, 'checked': True,
            'part': old.get('part') if same else None, 'note': '' if same and note.startswith('核对') else note,
            # a story whose sources give no dates has even its checked times from the editor
            'basis': x.get('basis')}


def when_label(clock, cx, dated):
    """An event's time as people read it: the time when the sources give it, else what they give (a part of a day, a
    day, a month, years), never a made-up hour."""
    p, lo, hi = cx['precision'], cx['lo'], cx['hi']
    day = lambda t: clock.label(t).split(' ')[0]  # noqa: E731
    note = cx.get('note') or ''
    if note.startswith('编辑推定') and p in ('minute', 'range'):
        # a time a person gave an event the sources do not time: shown as the builder shows its own estimates; the
        # reasons stay in the review file, they are no words for the GM or the timeline
        return f'约{clock.label(lo)}（编辑推定）'
    if note and not note.startswith('核对'):
        # a person set this window: their words say what is known of the time
        if p in ('minute', 'range'):
            return f'{clock.label(lo)}（{note}）'
        return note if '不详' in note else f'{note}（具体时间不详）'
    if p in ('minute', 'range'):
        lab = clock.label(lo)
    elif p == 'part_of_day':
        lab = f'{day(lo)} {cx.get("part") or ""}（具体时间不详）'
    elif p == 'day':
        lab = f'{day(lo)}（当天，具体时间不详）'
    elif p == 'days':
        lab = f'{day(lo)} 至 {day(hi)}（具体时间不详）'
    elif p == 'month':
        lab = f'{day(lo)[:7]}（具体日期不详）'
    else:
        lab = f'{day(lo)[:4]}–{day(hi)[:4]}年间（具体日期不详）' if day(lo)[:4] != day(hi)[:4] else f'{day(lo)[:4]}年（具体日期不详）'
    return lab if dated or cx.get('checked') or p not in ('minute', 'range') else f'约{lab}（编辑推定）'


def spelled(project, pack):
    """The pack with the project's spelling ("spelling": {"沉利": "沈利"}) in every text: the names as the user's
    lorebooks write them, kept on every rebuild (the sources and the models write the other form)."""
    sp = project.get('spelling') or {}
    if not sp:
        return pack

    def fix(x):
        if isinstance(x, str):
            for a, b in sp.items():
                x = x.replace(a, b)
            return x
        if isinstance(x, list):
            return [fix(v) for v in x]
        if isinstance(x, dict):
            return {fix(k): fix(v) for k, v in x.items()}
        return x
    return fix(pack)


def write_pack(project, path, pack):
    write_json(path, spelled(project, pack), indent=1)


def cast_there(people, ids_of, linked, by_id, at):
    """An event's cast: the people there, from the start of the event. One person alone is a cast too: the engine reads
    the cast as whom the event has at its time (a person's day, what they cannot agree to be elsewhere for), so an
    event one person is alone at holds that person like any other. Someone on the other end of a call ("remote") or
    only spoken of is not there; neither is an organization, whose members the summary did not name."""
    cast = []
    for p in people:
        if p['presence'] != 'onsite':
            continue
        for i in ids_of(p['name']):
            if i in linked and by_id[i]['kind'] == 'person' and not any(x['entity_id'] == i for x in cast):
                cast.append({'entity_id': i, 'at': dict(at), 'role': p['role'] or '在场'})
    return cast


def build(project, out_path=None, raw=False):
    """raw: without the steps that read a built pack and are applied to it (开局状态, deaths), for those steps."""
    c = corpus(project)
    rep = Report()
    cfg_pack = project.get('pack', {})
    lang = cfg_pack.get('language', 'zh-CN')
    ents, res, key_id, base, spirits = build_entities(project, c, rep)
    by_id = {e['id']: e for e in ents}
    write_json(project.p('spirits.json'), sorted(spirits))     # for the ends step: who is destroyed, not killed
    # the figures in each unit: who a shared name is there
    cast_of = collections.defaultdict(set)
    for k_, ch_ in (c.get('characters') or {}).items():
        for u_ in ch_.get('units') or []:
            cast_of[u_].add(ch_.get('merged_into') or k_)
    now = {'cast': None}
    R = lambda n: resolve(res, base, key_id, n, now['cast'])  # noqa: E731

    def RR(n):
        """The ids a name of the summary stands for: its entity, or each of a few people named together."""
        i = R(n)
        if i:
            return [i]
        parts = [x.strip() for x in names.PAIR_SEP.split(names.clean(n)) if x.strip()]
        return uniq([j for j in (R(x) for x in parts) if j]) if len(parts) >= 2 else []

    sums = all_summaries(project, c)
    units = {u['id']: u for u in c['units']}
    beats_by_ch = collections.defaultdict(list)
    unit_of = {}
    for s in sums:
        for b in s['beats']:
            beats_by_ch[s['chapter']].append(b)
            unit_of[b['id']] = s['unit']
    chapters = [ch for ch in c['chapters'] if beats_by_ch.get(ch['id'])]
    edits = {ch['id']: read_json(project.p('chapters', f'{ch["id"]}.json')) for ch in chapters}
    for ch in chapters:
        if not edits[ch['id']]:
            rep.add('missing', f'{ch["id"]} 没有章节编辑结果（分类、关联）；全部按 SOFT 处理')

    clock0 = timeline.Clock(project.get('timeline', {}).get('origin_date', '2000-01-01'))
    dated = set()
    loose = set()
    squeezed = set()
    rv = reviews.load(project)
    # an entity a person adds (the summaries told it under another's name): there before anything names it
    added_miss = [] if raw else corrections.add_entities(ents, by_id, rv, (ents[0].get('source_refs') or [None])[0] if ents else None)
    marks_of = {}
    # where a beat happens, by a person's word (review events.<id>.home): the summary called a scene in someone's
    # flat in the singularity "the home base", or missed that a scene is back at the base
    home_miss = []
    for bs in beats_by_ch.values():
        for b in bs:
            fix = (rv.get('events') or {}).get(b['id']) or {}
            if 'home' in fix:
                if bool(b.get('home')) == bool(fix['home']):
                    home_miss.append(f'events.{b["id"]}.home：摘要里本来就是 {bool(fix["home"])}')
                b['home'] = bool(fix['home'])
    if project.get('arcs'):
        # each chapter has dates of its own (the sources' chronology): a beat with a date sits there, the ones between
        # follow their cues; chapters running at the same time interleave (live: 超电磁炮 and 禁书目录 in one July)
        arc_of = {a['id']: a for a in project['arcs']}
        origin = dt.date.fromisoformat(project['timeline']['origin_date'])
        pos = {}
        for ch in chapters:
            for bid, (s, e, d) in timeline.place_arc(origin, arc_of[ch['id']], beats_by_ch[ch['id']], loose, squeezed).items():
                pos[bid] = {'start': s, 'end': e}
                if d:
                    dated.add(bid)
        clock = clock0
        chrep = [{'chapter': ch['id'], 'start': min(pos[b['id']]['start'] for b in beats_by_ch[ch['id']]), 'end': max(pos[b['id']]['end'] for b in beats_by_ch[ch['id']]),
                  'anchor': None, 'compressed': None, 'note': f'{arc_of[ch["id"]]["start"]}–{arc_of[ch["id"]]["end"]}'} for ch in chapters]
        for r in chrep:
            r['start_label'], r['end_label'] = clock.label(r['start']), clock.label(r['end'])
        seq = {b['id']: (i, j) for i, ch in enumerate(chapters) for j, b in enumerate(beats_by_ch[ch['id']])}
        order = sorted(seq, key=lambda x: (pos[x]['start'], seq[x]))
        # strictly increasing starts, so windows never touch (two beats at one minute happen one after the other)
        last = None
        for x in order:
            if last is not None and pos[x]['start'] <= last:
                pos[x]['start'] = last + 1
            pos[x]['end'] = max(pos[x]['end'], pos[x]['start'] + 1)
            last = pos[x]['start']
    else:
        pos, chrep, clock = timeline.compute(project, chapters, beats_by_ch, stated_anchors(project, chapters, beats_by_ch, units, unit_of, clock0))
        order = [b['id'] for ch in chapters for b in beats_by_ch[ch['id']]]
    # how well each event's time is known: its window covers that much (see timeline.certainty); a person's checked
    # window (the review file) over it
    if project.get('arcs'):
        cert = {}
        for ch in chapters:
            cert.update(timeline.certainty(origin, arc_of[ch['id']], beats_by_ch[ch['id']], {b['id']: (pos[b['id']]['start'], pos[b['id']]['end']) for b in beats_by_ch[ch['id']]}, dated, squeezed))
    else:
        cert = {bid: {'precision': 'range', 'lo': p_['start'], 'hi': max(p_['end'], p_['start'] + 30), 'review': '资料没有给出日期，只知道先后顺序'} for bid, p_ in pos.items()}
    origin_d = dt.date.fromisoformat(project['timeline']['origin_date'])
    for bid, x in rv['times'].items():
        if bid in cert:
            cert[bid] = reviewed_time(cert[bid], x, origin_d)
    at_first = {x: i for i, x in enumerate(order)}
    # an event told twice goes into the one kept (review `duplicates`): its links are of that one, at its time
    kept = {}
    for k, d in (rv.get('duplicates') or {}).items():
        a, b = k.split('|')
        if d.get('same') and d.get('keep') in (a, b):
            kept[b if d['keep'] == a else a] = d['keep']
    t_of = lambda x: cert[kept.get(x, x)]['lo'] if kept.get(x, x) in cert else pos[kept.get(x, x)]['start'] if kept.get(x, x) in pos else pos[x]['start']  # noqa: E731
    final_rank = {x: i for i, x in enumerate(sorted(order, key=lambda x: (t_of(x), at_first[kept.get(x, x)] if kept.get(x, x) in at_first else at_first[x])))}
    win = timeline.windows(order, pos, {b['id']: b['time'] for bs in beats_by_ch.values() for b in bs}, loose,
                           {b['id']: chid for chid, bs in beats_by_ch.items() for b in bs})

    # places: every place entity, so location ids can be checked
    place_ids = {e['id'] for e in ents if e['kind'] == 'place'}
    titles = collections.Counter(b['title'] for ch in chapters for b in beats_by_ch[ch['id']])
    frames = {}
    events, arcs, edges = [], [], []
    after_dropped, after_miss = set(), []
    st = FactState(by_id, rep, spirits)
    used_titles = set()
    dropped = collections.Counter()
    dropped_at = collections.defaultdict(set)      # the events a name comes from: the report lists them, for a person to look
    ends = chapter_ends(edits, R, beats_by_ch)

    for ch in chapters:
        cid = ch['id']
        ed = edits.get(cid) or {'events': {}, 'links': [], 'impact': {}, 'summary': '', 'frame': {}}
        fr = ed.get('frame') or {}
        frame_label = fr.get('label') or (f'当地年代：{ch["era"]}' if ch['era'] and ch['era'] != '-' else '')
        # a chapter without an era of its own runs on the home calendar: a dated label would only contradict it
        if ch['era'] in ('', '-') and re.search(r'\d{3,4}\s*年', frame_label):
            frame_label = ''
        short = ed.get('short') or (ch['name'] if ch['name'] and not re.search(r'\d', ch['name']) else ch['title'][:10])
        frame = chapter_frame(project, ch, fr)
        if frame:
            frames[cid] = frame
        arc_id = f'arc.{cid}'
        arc_events = []
        prev_title = None
        for b in beats_by_ch[cid]:
            bid = b['id']
            now['cast'] = cast_of.get(unit_of[bid])
            ev = ed['events'].get(bid) or {'class': 'SOFT', 'why': '', 'required': '', 'outcomes': [], 'hook': ''}
            cls = ev['class']
            # a title several events share says where it belongs: the chapter's short name, then the unit
            title = b['title']
            if titles[b['title']] > 1:
                if sum(1 for x in beats_by_ch[cid] if x['title'] == b['title']) > 1:
                    ut = units[unit_of[bid]]['title']
                    title = f'{title}·{ut}' if ut and not any(x['title'] == b['title'] and units[unit_of[x['id']]]['title'] == ut and x['id'] != bid
                                                               for x in beats_by_ch[cid]) else f'{title}·第{units[unit_of[bid]]["order"]}节'
                else:
                    title = f'{title}（{short}）'
            n_ = 2
            base_title = title
            while title in used_titles:
                title = f'{base_title}（{n_}）'
                n_ += 1
            used_titles.add(title)
            # entities
            ppl = [p for p in b['people'] if p['presence'] != 'mentioned']
            eids = []
            for p in ppl:
                ids_ = RR(p['name'])
                if ids_:
                    eids.extend(ids_)
                else:
                    dropped[p['name']] += 1
                    dropped_at[p['name']].add(bid)
            motives = []
            for m in b['motives']:
                mid = R(m['who'])
                motives.append({'who': m['who'], 'entity_ids': [mid] if mid else [], 'motive': m['motive']})
                if mid:
                    eids.append(mid)
            def where(pl):
                i = R(f'{pl}（地点）') or R(pl)
                return [i] if i and i in place_ids else []

            locs = scene_places(b, units[unit_of[bid]]['place'], where)
            # changes -> facts
            facts = collections.OrderedDict()

            def put(ent, pred, val, op='set'):
                if ent is None or val is None or (isinstance(val, str) and not val):
                    return
                if op != 'set':
                    # who joins / leaves: one change per organization, kind and event
                    key = (ent, pred, op)
                    facts[key] = sorted(set(facts.get(key, [])) | set(val)) if isinstance(val, list) else val
                    return
                if pred == 'knows' and (ent, pred) in facts:
                    val = f'{facts[(ent, pred)]}；{val}'
                facts[(ent, pred)] = val

            changes = list(b['changes']) + ends.get(bid, [])
            for x in changes:
                subs = uniq([i for i in (R(n) for n in names.expand(x['subject'])) if i])
                if not subs:
                    dropped[f'{x["subject"]}（{x["kind"]}）'] += 1
                    dropped_at[f'{x["subject"]}（{x["kind"]}）'].add(bid)
                    continue
                for sid in subs:
                    eids.append(sid)
                    oid = eids_add(R(x['object']) if x.get('object') else None, eids)
                    st.apply(sid, x['kind'], x['value'], x.get('object') or '', oid, put)
            hard_outs = []
            if cls == 'HARD':
                for o in ev['outcomes']:
                    oid = R(o['subject'])
                    val = value_for(o['predicate'], o['value'], res, base, key_id)
                    fact = st.checked(oid, o['predicate'], val)
                    if fact:
                        hard_outs.append(fact)
                        eids.append(fact[0])
                    else:
                        dropped[f'HARD结果 {o["subject"]}.{o["predicate"]}={o["value"]}'] += 1
                        dropped_at[f'HARD结果 {o["subject"]}.{o["predicate"]}={o["value"]}'].add(bid)
                for oid, pr, val in hard_outs:
                    if pr == 'alive':
                        st.alive_changed.add(oid)
                    if pr == 'members':
                        facts[(oid, pr, 'add')] = sorted(set(facts.get((oid, pr, 'add'), [])) | set(val))
                    elif pr == 'leader':
                        facts[(oid, pr, 'add')] = val
                    else:
                        facts[(oid, pr)] = val
                if not hard_outs and not facts:
                    rep.add('downgraded', f'{bid} {b["title"]}：HARD 但没有可用的结果事实，改为 SOFT')
                    cls = 'SOFT'
            eids = [i for i in uniq(eids) if i in by_id]
            for key in facts:
                if key[0] not in eids and key[0] in by_id:
                    eids.append(key[0])
            # outcomes: a fact, or (op add/remove) who joins or leaves; effects: the same as the engine writes them
            all_facts = [{'entity_id': k[0], 'predicate': k[1], 'value': v, **({'op': k[2]} if len(k) == 3 else {})} for k, v in facts.items() if k[0] in by_id]
            effects = [{'op': 'set', 'fact': o} if 'op' not in o else dict(o) for o in all_facts]
            # a HARD event locks only the outcomes its contract names; the rest are its incidental effects
            if cls == 'HARD' and hard_outs:
                locked = {(e, p) for e, p, _ in hard_outs}
                outcomes = [o for o in all_facts if (o['entity_id'], o['predicate']) in locked]
            else:
                outcomes = all_facts
            # time
            cx = cert[bid]
            s, e = cx['lo'], cx['hi']
            lab = when_label(clock, cx, bid in dated)
            # an event in the chapter's frame gets its local era from the frame; other labels stay in the text
            in_frame = bool(frame) and not b.get('home')
            if frame_label and not b.get('home') and not in_frame:
                lab += f'；{frame_label}'
            if b['time']['stated']:
                lab += f'；文中：{b["time"]["stated"]}'
            when = {'earliest': {'day': s // 1440, 'minute': s % 1440}, 'latest': {'day': e // 1440, 'minute': e % 1440},
                    'precision': 'minute' if s == e and cx['precision'] == 'range' else cx['precision'], 'label': lab,
                    'basis': cx.get('basis') or ('documented' if bid in dated or cx.get('checked') else 'editorial'),
                    'notes': cx.get('note') or ('日期出自资料。' if bid in dated else '按剧情先后与文中的时间提示推定。')}
            marks = [f'时间：{cx["review"]}'] if cx.get('review') else []
            if not cx.get('checked'):
                marks.append('时间未经人工核对')
            # summary
            summ = {}
            for f in ('background', 'trigger'):
                if b[f]:
                    summ[f] = b[f]
            if 'trigger' not in summ and cls != 'FREE':
                summ['trigger'] = f'承接“{prev_title}”。' if prev_title else f'{ch["title"]}的开端。'
            if motives:
                summ['motives'] = motives
            summ['course'] = b['course'] or b['title']
            summ['result'] = b['result'] or '（原文未交代）'
            if b['aftermath']:
                summ['aftermath'] = b['aftermath']
            imp = ed.get('impact', {}).get(bid)
            if imp:
                summ['impact'] = imp
            note = [b['note']] if b['note'] else []
            note += [f'【{k}】{v}' for k, v in b['extra'].items()]
            if note:
                summ['note'] = ' '.join(note)
            cast = cast_there(ppl, RR, eids, by_id, when['earliest'])
            vis = {'mode': 'public', 'knower_ids': []}
            if b['secret']['is_secret']:
                kn = [x for x in uniq([R(k) for k in b['secret']['knowers']]) if x]
                vis = {'mode': 'secret', 'knower_ids': kn}
                eids = uniq(eids + kn)
            event = {
                'id': bid, 'title': title, 'summary': summ, 'classification': cls,
                'required_description': (ev['required'] or b['result']) if cls == 'HARD' else None,
                'when': when, 'entity_ids': eids, 'location_ids': uniq(locs), 'arc_id': arc_id,
                'canonical_preconditions': {'all': []}, 'outcomes': outcomes, 'canonical_effects': effects, 'visibility': vis,
                'participation': {'offer': 'when_relevant', 'hook': ev.get('hook') or DEFAULT_HOOK},
                'source_refs': ['source-scripts'],
                'author_note': (f'{project.get("source_unit_label", "来源脚本")}：{", ".join(units[unit_of[bid]]["scripts"])}（{units[unit_of[bid]]["title"]}）'
                                if units[unit_of[bid]]['scripts'] else f'{project.get("source_unit_label", "来源")}：{units[unit_of[bid]]["title"]}')
                               + (f'。分类理由：{ev["why"]}' if ev.get('why') else ''),
            }
            if cast:
                event['cast'] = cast
            if in_frame:
                event['frame_id'] = frame['id']
            events.append(event)
            marks_of[bid] = marks
            arc_events.append(bid)
            prev_title = title
        # links inside the chapter, in time order only: the order of the final times (a person's checked window over
        # the first placement; live 2026-11-15: 三年级毕业 → 白井入学 was dropped as "backwards" by the placement
        # that the checked dates had corrected)
        rank = final_rank
        for l in ed.get('links', []):
            a, z = l['from'], l['to']
            if a not in rank or z not in rank:
                continue
            if a in ((rv.get('events') or {}).get(z) or {}).get('after_drop', []):
                after_dropped.add((a, z))      # a person found the link wrong (review events.<to>.after_drop)
                continue
            if l['relation'] in ('enables', 'precedes', 'motivates') and rank[a] >= rank[z]:
                rep.add('link_dropped', f'{a} → {z}（{l["relation"]}）方向与时间顺序相反，已舍弃')
                continue
            edges.append({'id': f'edge.{len(edges) + 1}', 'from': a, 'to': z, 'relation': l['relation'], 'basis': 'inferred', 'source_refs': ['source-scripts'], 'note': l['note']})
        recaps = [s['recap'] for s in sums if s['chapter'] == cid and s['recap']]
        arcs.append({'id': arc_id, 'title': ch['title'], 'summary': ed.get('summary') or ' '.join(recaps)[:600] or ch['title'], 'event_ids': arc_events})

    for z, fix in (rv.get('events') or {}).items():
        for a in fix.get('after_drop') or []:
            if (a, z) not in after_dropped:
                after_miss.append(f'events.{z}.after_drop：{a} → {z} 这条先后关系不在摘要里')
    end_before_dependents(events, edges, cert)
    narrow_by_order(events, edges, dt.datetime.combine(dt.date.fromisoformat(project['timeline']['origin_date']), dt.time()) if project.get('timeline') else None)

    # deaths that do not hold (cpb/deaths.py: decided by the model, applied here)
    back, n_back = deaths.apply(events, project.p('deaths.json'), rep, ents) if not raw else (set(), 0)
    by_id.update({e['id']: e for e in ents if e['id'] not in by_id})
    place_frames(events, ents)
    used_frames = {e.get('frame_id') for e in events}
    frame_list = [f for f in frames.values() if f['id'] in used_frames]

    preds = [dict(p) for p in PREDICATES]
    first = min(win[b][0] for b in order)        # first guesses: cover() sets them from the events at the end
    last = max(win[b][1] for b in order)
    start = (first // 1440 - 1) * 1440
    end = (last // 1440 + 1) * 1440 + 1439
    init_facts = [{'fact': {'entity_id': i, 'predicate': 'alive', 'value': True}, 'source_refs': ['source-scripts'], 'note': '基线'}
                  for i in sorted(st.alive_changed) if by_id.get(i, {}).get('kind') == 'person']
    src = c['source']
    tl = project.get('timeline', {})
    pack = {
        'schema_version': '3.0.0',
        'pack_id': cfg_pack.get('pack_id', project.name),
        'pack_version': cfg_pack.get('pack_version', '0.1.0'),
        'title': cfg_pack.get('title', project.name),
        'language': lang,
        'description': cfg_pack.get('description', project.name),
        'calendar': {
            'system': 'relative_day',
            'origin_label': tl.get('origin_note') or f'第0天 = {tl.get("origin_date")}',
            'day_length_minutes': 1440,
            'time_zone_label': cfg_pack.get('time_zone_label', '故事当地时间'),
            **({'main_frame_name': project.get('frames', {}).get('default')} if project.get('frames', {}).get('default') else {}),
            'notes': f'主时钟是{project.get("frames", {}).get("default") or "故事主线一侧"}一侧经历的时间，只会向前走；特异点等地的当地年代见时空框架（frames）。'
                     + (f'年份按 {src.get("year_region")} 服惯例换算（' + '，'.join(f'{a}→{b}' for a, b in sorted((src.get("year_map") or {}).items())) + '）。' if src.get('year_map') else '')
                     + '除锚点外，具体日期为编辑推定。',
        },
        **({'frames': frame_list} if frame_list else {}),
        'coverage': {'start': {'day': start // 1440, 'minute': 0}, 'end': {'day': end // 1440, 'minute': 1439},
                     'notes': f'覆盖 {chapters[0]["title"]} 至 {chapters[-1]["title"]}。'},
        'sources': [{'id': 'source-scripts', 'title': project.get('source_title', '剧情脚本（Atlas Academy 数据）'),
                     'locator': project.get('source_locator', f'https://static.atlasacademy.io/{src.get("region")}/Script/'), 'kind': 'primary',
                     'notes': project.get('source_notes', '每个事件的 author_note 列出它所依据的脚本编号。摘要由模型根据脚本撰写，经代码整理。')},
                    # (what else the pack draws on, by hand: the project's "extra_sources", whole source records)
                    *(project.get('extra_sources') or [])],
        'predicates': preds,
        'entities': ents,
        'initial_state': {'at': {'day': start // 1440, 'minute': 0}, 'facts': init_facts},
        'arcs': arcs,
        'events': events,
        'edges': edges,
    }
    for k, n in dropped.most_common():
        rep.add('unresolved', f'{k} ×{n}（{", ".join(sorted(dropped_at[k]))}）')
    # what an event changes beyond itself that its summary tells and its effects missed: a person's checked list
    # (the review file), else the model's proposal (impacts.json), marked until a person checks it
    pack = spelled(project, pack)
    told_again = duplicates_into({e['id']: e for e in pack['events']}, rv)[0]        # {gone: kept}: they go into the event they repeat, below
    apply_impacts(pack['events'], rv, read_json(project.p('impacts.json'), {}) or {}, marks_of, by_id, spirits, told_again)
    # every effect says how long it holds (the pack lint refuses one that does not): lasting by its nature, else a
    # person's decision (the review file), else the model's proposal (ends.json), marked until a person checks it
    apply_ends(pack['events'], rv, read_json(project.p('ends.json'), {}) or {}, marks_of, by_id, told_again)
    # who leaves with a death or a dissolution, a leader handed over: over the effects as they finally are (the
    # checked impacts among them); what this adds is a change of who belongs, which lasts
    n_rec = end_recoveries(pack['events'])
    if n_rec:
        rep.add('healed', f'{n_rec} 项「已痊愈／已苏醒」改为前一状态在此结束')
    merged = merge_duplicates(pack, rv, marks_of)
    if merged:
        rep.add('events_merged', f'{len(merged)} 个重复事件并入另一处：' + '，'.join(f'{x}→{k}' for x, k in merged.items()))
    n_plain = plain_text(pack)
    if n_plain:
        rep.add('plain_text', f'{n_plain} 处正文把做包用的说法（事件编号、beat、arc）换成了标题与中文')
    # a person's corrections of what the summaries and models got wrong (cpb/corrections.py), over the plain text
    if not raw:
        corrections.write_misses(project, added_miss + home_miss + after_miss + corrections.apply(pack, rv, rep))
        # ... and where a place is: a person's recasts and merges change which frames' events use it
        # (live: the Crypters' conference of the third lostbelt, recast to the place of the first one's, left that
        # place in the first lostbelt's frame)
        place_frames(pack['events'], pack['entities'])
        # 开局状态 over the corrected pack: who is who (merged, recast), who is linked where and who is dead are a
        # person's by now (live 2026-11-14: 海原理事长, recast into the event where she calls, still joined in December)
        merged_into = {a: c['merge_into'] for a, c in (rv.get('entities') or {}).items() if c.get('merge_into')}
        for a in merged_into:
            while merged_into[a] in merged_into:
                merged_into[a] = merged_into[merged_into[a]]
        pack['initial_state']['facts'] += start_state.place(project, {x['id']: x for x in pack['entities']}, pack['events'], rv.get('start'), merged_into)
    pack['events'] = org_changes.complete(pack['events'], pack['initial_state']['facts'])
    for e in pack['events']:
        for o in e['canonical_effects']:
            if o.get('op') in ('add', 'remove'):
                o.setdefault('until', 'lasting')
    mark_shared_windows(pack['events'], rv, marks_of)
    for e in pack['events']:
        if marks_of.get(e['id']):
            e['review'] = '；'.join(marks_of[e['id']])
    cover(pack)
    # 设定图: none until a person has verified it (the build attaches projects/<project>.setting.json over this)
    pack.setdefault('setting', {'none': 'setting data not verified yet'})
    out_path = out_path or project.p('out', f'{pack["pack_id"]}.canon.json')
    pack = spelled(project, pack)
    write_json(out_path, pack, indent=1)
    return pack, rep, chrep, clock, out_path
