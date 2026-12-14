"""A setting pack, and the pack of a story built on one.

The setting of a world belongs to no one story of it. A project with "kind": "setting" makes a pack that is only that
setting — a setting graph, no entities, no events: nothing is fetched, the nodes are written by hand in its review
file (projects/<name>.setting-review.json: "basis", "add", "links") and verified like any other. A game can be started
from it as it is (a story of the player's own in that world).

A story project names the setting pack it is built on ("setting_pack": the setting project's name). Its people link to
the pack's nodes; its own part holds only what is the story's. `build` writes that part (<pack>.story.json) and
composes it with the setting pack into the one file a game is started from (<pack>.canon.json), which carries the
setting it was made with. `release` copies what was built to where the project says it is published ("pack":
"release", and for a story's part "release_story")."""
import os
import shutil
import subprocess
import json

from . import setting
from .assemble import PREDICATES, write_pack
from .util import ROOT, log, read_json, warn, write_text


def pack_file(project):
    meta = project.get('pack') or {}
    return meta.get('file') or f'{meta.get("pack_id", project.name)}.canon.json'


def pack_path(project):
    return project.p('out', pack_file(project))


def story_path(project):
    """Where the build writes the story's part of a pack built on a setting pack."""
    return project.p('out', pack_file(project).replace('.canon.json', '') + '.story.json')


def skeleton(project):
    """The pack of a setting project before its setting is put in: a world with nothing in it and no timeline."""
    meta = project.get('pack') or {}
    sources = project.get('sources') or []
    if not sources:
        raise SystemExit(f'{project.name}: a setting project lists its "sources" (id, title, locator, kind, notes): what its nodes are written from')
    at = {'day': 0, 'minute': 0}
    return {
        'schema_version': '3.0.0', 'pack_id': meta.get('pack_id', project.name), 'pack_version': meta.get('pack_version', '1.0.0'),
        'title': meta.get('title', project.name), 'language': meta.get('language', 'zh-CN'), 'description': meta.get('description') or meta.get('title', project.name),
        'calendar': {'system': 'relative_day', 'origin_label': meta.get('origin_label', '第0天 = 故事开始的那一天（设定包没有自己的时间线，由开局时决定）'), 'day_length_minutes': 1440,
                     'time_zone_label': meta.get('time_zone_label', '故事当地时间'), 'notes': meta.get('calendar_notes', '只有设定，没有事件：故事从哪一天开始由玩家决定。')},
        'coverage': {'start': at, 'end': at, 'notes': '没有事件。'},
        'sources': [dict(s) for s in sources], 'predicates': [dict(p) for p in PREDICATES],
        'entities': [], 'initial_state': {'at': at, 'facts': []}, 'arcs': [], 'events': [], 'edges': [],
        'setting': {'none': 'setting data not verified yet'},
    }


def _tool(gcfg, name):
    """A built tool of the engine beside canon-lint (dist/<name>)."""
    lint = gcfg.get('canon_lint') or ''
    lint = lint if os.path.isabs(lint) else os.path.normpath(os.path.join(ROOT, lint))
    return os.path.join(os.path.dirname(lint), name)


def compose(gcfg, story, base_pack, out):
    """The story's part and its setting pack into one pack (the engine's own composer, dist/canon-compose.mjs, so that
    what the builder ships is what the engine makes of the two). Returns the errors ([] when it holds)."""
    tool = _tool(gcfg, 'canon-compose.mjs')
    if not os.path.exists(tool):
        return [f'canon-compose not found at {tool} (build the engine: npm run build)']
    r = subprocess.run([gcfg.get('node', 'node'), tool, story, base_pack, '-o', out, '--json'], capture_output=True, text=True, encoding='utf8')
    try:
        res = json.loads(r.stdout)
    except json.JSONDecodeError:
        return ['canon-compose output was not JSON: ' + (r.stdout or r.stderr)[:500]]
    return [] if res.get('ok') else (res.get('errors') or ['canon-compose failed'])


def compose_story(gcfg, project, pk, path):
    """Writes the story's part beside `path` and the composed pack at `path`; returns the composed pack, or None with
    the errors logged."""
    base = setting.base_of(project)
    bpath = pack_path(base['project'])
    built = read_json(bpath, None)
    if not built or built.get('pack_version') != base['ref']['pack_version']:
        warn(f'setting pack {base["ref"]["pack_id"]}@{base["ref"]["pack_version"]} is not built at {bpath} (python -m cpb build -p {base["project"].name})')
        return None
    sp = story_path(project)
    write_pack(project, sp, pk)
    errs = compose(gcfg, sp, bpath, path)
    if errs:
        warn(f'compose: {len(errs)} errors — the pack was not written')
        for e in errs[:40]:
            log('  ' + e)
        return None
    log(f'story part: {sp} — composed with {base["ref"]["pack_id"]}@{base["ref"]["pack_version"]}')
    return read_json(path)


def build(project, gcfg):
    """Builds a setting project's pack from its verified setting (projects/<name>.setting.json)."""
    from . import checks, report
    pk = skeleton(project)
    cg = read_json(setting.golden_path(project), None)
    if not cg:
        raise SystemExit(f'{project.name}: no verified setting yet (python -m cpb setting -p {project.name} --part golden)')
    log(setting.attach(pk, cg, pk['sources'][0]['id']))
    path = pack_path(project)
    write_pack(project, path, pk)
    res = report.lint(gcfg, path)
    pk = read_json(path)
    found = checks.setting_checks(pk) + checks.version_check(project, pk)
    found.append(('problem', 'canon-lint 错误', '包不合格，引擎不会接受', ['没有运行 canon-lint'] if res is None else [report._msg(w) for w in res.get('errors', [])]))
    found.append(('problem', 'canon-lint 警告未处理', '每条警告都要改掉', [report._msg(w) for w in (res or {}).get('warnings', [])]))
    for x in setting.problems(pk, cg):
        if 'no verified' not in x:
            found.append(('problem', '设定数据不完整', '', [x]))
    probs = [(t, ls) for k, t, _, ls in found if k == 'problem' and ls]
    L = [f'# 构建报告：{pk["title"]}（设定包）', '', f'- 文件：`{path}`', f'- {len(pk["setting"].get("nodes") or [])} 个设定节点，{len(pk["setting"].get("links") or [])} 条连线；没有实体和事件', '']
    if res is not None:
        L += [f'## canon-lint：{"通过" if res.get("ok") else "有错误"}（错误 {len(res.get("errors", []))}，警告 {len(res.get("warnings", []))}）', ''] + [f'- 错误：{report._msg(x)}' for x in res.get('errors', [])[:60]] + ['']
    for kind, title, what, lines in found:
        if lines:
            L += [f'## {"问题" if kind == "problem" else "待看"}：{title}（{len(lines)}）', '', what, ''] + [f'- {x}' for x in lines] + ['']
    write_text(project.p('out', 'report.md'), '\n'.join(L) + '\n')
    log(f'checks: {sum(len(ls) for _, ls in probs)} problems in {len(probs)} kinds' + (f' ({", ".join(f"{t} {len(ls)}" for t, ls in probs)})' if probs else ''))
    log(f'report: {project.p("out", "report.md")}')
    if res is not None:
        log(f'canon-lint: {"OK" if res.get("ok") else "ERRORS"} — {len(res.get("errors", []))} errors, {len(res.get("warnings", []))} warnings')
    log(f'pack: {path}')
    return pk


def release(project):
    """Copies what was built to where the project publishes it: the pack ("pack": "release") and, for a pack built on a
    setting pack, the story's part ("release_story"). The setting pack is released from its own project."""
    meta = project.get('pack') or {}
    todo = [(pack_path(project), meta.get('release'))]
    if project.get('setting_pack'):
        todo.append((story_path(project), meta.get('release_story')))
    for src, rel in todo:
        if not rel:
            raise SystemExit(f'{project.name}: the project does not say where this is published ("pack": "release"' + (', "release_story"' if project.get('setting_pack') else '') + ')')
        if not os.path.exists(src):
            raise SystemExit(f'{project.name}: nothing built at {src}')
        dst = os.path.normpath(os.path.join(ROOT, rel))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(src, dst)
        log(f'release: {dst}')
