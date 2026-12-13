"""Quality checks run by every build (cpb/checks.py): each kind of problem found in packs so far."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from cpb import checks  # noqa: E402


class Project(dict):
    name = 't'

    def get(self, k, d=None):
        return super().get(k, d)


def ev(i, day, effects=(), ids=(), cast=(), title=None, cls='SOFT'):
    return {'id': i, 'title': title or i, 'classification': cls, 'when': {'earliest': {'day': day, 'minute': 0}}, 'entity_ids': list(ids),
            'cast': [{'entity_id': c} for c in cast], 'canonical_effects': list(effects), 'outcomes': [], 'required_description': None}


def st(ent, pred, val, op='set'):
    return {'op': op, 'fact': {'entity_id': ent, 'predicate': pred, 'value': val}} if op == 'set' else {'op': op, 'entity_id': ent, 'predicate': pred, 'value': val}


class ChecksTest(unittest.TestCase):
    def test_setting_node_names(self):
        # a node is found in a text by its name or one of its other names: a joined name without them is listed, an
        # alias that is another node's name or too short is a problem
        nodes = [{'id': 'np', 'kind': 'rule', 'name': '宝具与真名解放', 'aliases': ['宝具', '真名', '宝']},
                 {'id': 'tn', 'kind': 'rule', 'name': '真名'},
                 {'id': 'sc', 'kind': 'rule', 'name': '灵基与灵核'},
                 {'id': 'ins', 'kind': 'ability', 'name': '气力绝缘（Insulation／Side Arm）'}]
        pack = {'entities': [], 'initial_state': {'facts': []}, 'events': [], 'setting': {'basis': 'x', 'nodes': nodes, 'links': [{'from': 'np', 'to': 'sc', 'label': '依赖'}]}}
        res, _ = checks.run(Project(), pack)
        got = {title: lines for _, title, _, lines in res}
        bad = got['设定节点的别名有问题']
        self.assertEqual(len(bad), 2)
        self.assertTrue(any('「真名」是另一个节点 tn' in x for x in bad) and any('「宝」太短' in x for x in bad))
        self.assertEqual(got['名字不像故事里会整个写出来的设定节点'], ['sc 「灵基与灵核」'])

    def test_an_end_before_its_start(self):
        late = dict(st('a', 'status', '拒绝护卫'), until={'event': 'e1'})
        ok = dict(st('a', 'status', '复仇'), until={'event': 'e3'})
        pack = {'entities': [{'id': 'a', 'name': '甲', 'aliases': [], 'kind': 'person'}], 'initial_state': {'facts': []},
                'events': [ev('e1', 1, ids=['a']), ev('e2', 2, [late, ok], ids=['a']), ev('e3', 3, ids=['a'])]}
        res, _ = checks.run(Project(), pack)
        self.assertEqual({t: ls for _, t, _, ls in res}['状态在开始之前结束'], ['e2 甲.status=拒绝护卫 到 e1'])

    def test_the_ends_review_says_how_long_over_an_impact(self):
        from cpb import assemble
        e = ev('e1', 1, [dict(st('a', 'status', '倒下'), until='lasting'), dict(st('a', 'injury', '擦伤'), until={'minutes': 60})], ids=['a'])
        rv = {'ends': {'e1|a|status': {'value': '倒下', 'until': {'minutes': 360}}}}
        assemble.apply_ends([e], rv, {}, {}, {'a': {'id': 'a'}})
        self.assertEqual([x['until'] for x in e['canonical_effects']], [{'minutes': 360}, {'minutes': 60}])

    def test_a_checked_impact_is_not_dropped_by_a_proposal(self):
        from cpb import assemble
        e = ev('e1', 1, [st('x', 'whereabouts', '已消灭')], ids=['x'])
        e['canonical_effects'][0]['until'] = {'minutes': 60}
        marks = {}
        assemble.apply_ends([e], {'ends': {}}, {'e1|x|whereabouts': {'value': '已消灭', 'until': 'drop'}}, marks, {'x': {'id': 'x'}})
        self.assertEqual([o['until'] for o in e['canonical_effects']], [{'minutes': 60}])
        self.assertEqual(marks, {})

    def test_an_end_is_the_one_decided_for_the_value(self):
        from cpb import assemble
        # x is read as y here, and y already has a state of its own in this event: each state has its decision under
        # the id it was read as, and the one written for the value is the one that counts (the summary's, dropped
        # under x, must not find y's decision and stay)
        e = ev('e1', 1, [st('x', 'status', '昏迷（甲）'), st('y', 'status', '故障昏迷')], ids=['x', 'y'])
        marks = {}
        rv = {'ends': {'e1|x|status': {'value': '昏迷（甲）', 'until': 'drop', 'note': 'read'}, 'e1|y|status': {'value': '故障昏迷', 'until': {'minutes': 60}, 'note': 'read'}},
              'events': {'e1': {'recast': {'x': 'y'}}}}
        assemble.apply_ends([e], rv, {}, marks, {'x': {'id': 'x'}, 'y': {'id': 'y'}})
        self.assertEqual([(o['fact']['entity_id'], o['fact']['value'], o['until']) for o in e['canonical_effects']], [('y', '故障昏迷', {'minutes': 60})])
        self.assertEqual(marks, {})

    def test_an_end_is_found_under_the_entity_a_recast_gives(self):
        from cpb import assemble
        # in this event x is read as y (events.e1.recast, applied after the ends): the checked end names y
        e = ev('e1', 1, [st('x', 'status', '同行')], ids=['x'])
        marks = {}
        rv = {'ends': {'e1|y|status': {'value': '同行', 'until': 'story_end', 'note': 'read'}}, 'events': {'e1': {'recast': {'x': 'y'}}}}
        assemble.apply_ends([e], rv, {}, marks, {'x': {'id': 'x'}, 'y': {'id': 'y'}})
        self.assertEqual(marks, {})
        self.assertIn('until', e['canonical_effects'][0])

    def test_the_source_title_in_the_author_note_is_not_pack_text(self):
        e = {'title': '劫狱', 'summary': {}, 'author_note': '来源脚本：0100050510（逃狱女金刚(Cool Hand Florence)）。分类理由：转折', 'canonical_effects': []}
        self.assertEqual(dict(checks._texts_of_event(e))['作者注'], '转折')
        e['author_note'] = '来源脚本：0100050510（逃狱女金刚(Cool Hand Florence)）'
        self.assertNotIn('作者注', dict(checks._texts_of_event(e)))

    def test_an_effect_a_correction_takes_out_asks_for_no_end(self):
        from cpb import assemble
        e = ev('e1', 1, [st('x', 'status', '开始关闭'), st('y', 'status', '被击灭')], ids=['x', 'y'])
        marks = {}
        rv = {'ends': {}, 'events': {'e1': {'drop': [{'entity': 'x', 'predicate': 'status'}]}}, 'entities': {'y': {'drop': True}}}
        assemble.apply_ends([e], rv, {}, marks, {'x': {'id': 'x'}, 'y': {'id': 'y'}})
        self.assertEqual(marks, {})

    def test_a_recovery_asks_for_no_end(self):
        # "已痊愈" is taken out by end_recoveries as the end of the injury before: apply_ends does not mark it
        from cpb import assemble
        e = ev('e1', 1, [st('x', 'status', '已痊愈')], ids=['x'])
        marks = {}
        assemble.apply_ends([e], {'ends': {}}, {}, marks, {'x': {'id': 'x'}})
        self.assertEqual(marks, {})

    def test_an_end_is_found_under_the_id_a_merge_gave_the_entity(self):
        # the review and the proposals name an entity as the built pack does (after a person's merge); the events
        # still carry the id it had before when the ends are applied
        from cpb import assemble
        e = ev('e1', 1, [st('old', 'condition', '毁坏'), st('old', 'status', '封锁')], ids=['old'])
        rv = {'ends': {'e1|new|condition': {'value': '毁坏', 'until': {'minutes': 90}}}, 'entities': {'old': {'merge_into': 'new'}}}
        marks = {}
        assemble.apply_ends([e], rv, {'e1|new|status': {'value': '封锁', 'until': {'minutes': 30}}}, marks, {'old': {'id': 'old'}})
        self.assertEqual([x['until'] for x in e['canonical_effects']], [{'minutes': 90}, {'minutes': 30}])
        self.assertEqual(marks, {'e1': ['1 项状态的持续时间未经人工核对']})

    def test_the_story_does_not_end_on_an_event_told_again(self):
        # live 2026-12-06 (FGO w311): the one line of .029 is .009.b2 told again; it stood last in its chapter with no
        # time of its own, so every "until the story ends" ended at the event it goes into, on day six
        from cpb import assemble
        e1, e2, e3 = ev('e1', 1, ids=['s']), ev('e2', 2), ev('e3', 3)
        e1['arc_id'] = e2['arc_id'] = e3['arc_id'] = 'w1'
        e1['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 's', 'predicate': 'whereabouts', 'value': '已消灭'}},
                                   {'op': 'set', 'fact': {'entity_id': 's', 'predicate': 'status', 'value': '计划'}}]
        rv = {'ends': {'e1|s|whereabouts': {'value': '已消灭', 'until': 'story_end'}, 'e1|s|status': {'value': '计划', 'until': 'drop'}},
              'duplicates': {'e1|e3': {'same': True, 'keep': 'e1'}}}        # a dropped state beside it, as in the chapter
        gone = set(assemble.duplicates_into({e['id']: e for e in (e1, e2, e3)}, rv)[0])
        self.assertEqual(gone, {'e3'})
        assemble.apply_ends([e1, e2, e3], rv, {}, {}, {'s': {'id': 's'}}, gone)
        self.assertEqual(e1['canonical_effects'][0]['until'], {'event': 'e2'})

    def test_a_state_of_an_event_told_again_ends_as_decided_for_the_one_kept(self):
        # live 2026-12-06 (FGO w302): .015.b6 is .014.b10 told again and brings 苏鲁特's form there; its end, decided
        # under the kept event (the pack a person reads has only that one), was not found and the state came out lasting
        from cpb import assemble
        e1, e2, e3 = ev('e1', 1, ids=['s']), ev('e2', 2, ids=['s']), ev('e3', 3)
        e1['arc_id'] = e2['arc_id'] = e3['arc_id'] = 'w1'
        e2['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 's', 'predicate': 'form', 'value': '真身'}}]
        rv = {'ends': {'e1|s|form': {'value': '真身', 'until': {'event': 'e3'}}}, 'duplicates': {'e1|e2': {'same': True, 'keep': 'e1'}}}
        told = assemble.duplicates_into({e['id']: e for e in (e1, e2, e3)}, rv)[0]
        marks = {}
        assemble.apply_ends([e1, e2, e3], rv, {}, marks, {'s': {'id': 's'}}, told)
        self.assertEqual(e2['canonical_effects'][0]['until'], {'event': 'e3'})
        self.assertEqual(marks, {})

    def test_a_holding_ends_when_a_person_says_so(self):
        # live 2026-12-06 (fgo): the grail's holder decided "until the story ends" came out lasting twice - the holder
        # was an entity merged later (w202.017.b12), and the holding was a checked impact with its own end (w107.023.b1)
        from cpb import assemble
        e1, e2 = ev('e1', 1, ids=['cup', 'ann2']), ev('e2', 2)
        e1['arc_id'] = e2['arc_id'] = 'w1'
        e1['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 'cup', 'predicate': 'holder', 'value': 'ann2'}}]
        rv = {'ends': {'e1|cup|holder': {'value': 'ann', 'until': 'story_end'}}, 'entities': {'ann2': {'merge_into': 'ann'}},
              'impacts': {'e1': {'effects': [{'entity': 'ring', 'predicate': 'holder', 'value': 'ann', 'until': {'event': 'e2'}}]}, 'e2': {'effects': []}}}
        by_id = {i: {'id': i, 'name': i} for i in ('cup', 'ring', 'ann', 'ann2')}
        marks = {}
        assemble.apply_impacts([e1, e2], rv, {}, marks, by_id)
        assemble.apply_ends([e1, e2], rv, {}, marks, by_id)
        self.assertEqual([(o['fact']['entity_id'], o['until']) for o in e1['canonical_effects']], [('cup', {'event': 'e2'}), ('ring', {'event': 'e2'})])
        self.assertEqual(marks, {})

    def test_a_hand_state_beside_the_events_own_is_kept_or_flagged(self):
        # live 2026-12-06 (fgo w102.012.b4): the summary said 布狄卡 「获救」, a person dropped that (ends review) and wrote
        # 「被俘」 as an impact without "replace": the hand state was left out without a word
        from cpb import assemble
        e1 = ev('e1', 1, ids=['bo'])
        e1['arc_id'] = 'w1'
        e1['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 'bo', 'predicate': 'status', 'value': '获救'}}]
        by_id = {'bo': {'id': 'bo', 'name': '布'}}
        imp = {'e1': {'effects': [{'entity': 'bo', 'predicate': 'status', 'value': '被俘', 'until': {'minutes': 60}}]}}
        marks = {}
        assemble.apply_impacts([e1], {'impacts': imp, 'ends': {'e1|bo|status': {'value': '获救', 'until': 'drop'}}}, {}, marks, by_id)
        self.assertEqual([(o['fact']['value'], o['until']) for o in e1['canonical_effects']], [('被俘', {'minutes': 60})])
        self.assertEqual(marks, {})
        # the event's own state not dropped: two values for one fact are for the person to settle
        e1['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 'bo', 'predicate': 'status', 'value': '获救'}}]
        assemble.apply_impacts([e1], {'impacts': imp, 'ends': {}}, {}, marks, by_id)
        self.assertEqual([o['fact']['value'] for o in e1['canonical_effects']], ['获救'])
        self.assertEqual(list(marks), ['e1'])
        # the same value as the event's own: nothing to settle
        marks = {}
        assemble.apply_impacts([e1], {'impacts': {'e1': {'effects': [{'entity': 'bo', 'predicate': 'status', 'value': '获救', 'until': 'lasting'}]}}, 'ends': {}}, {}, marks, by_id)
        self.assertEqual(marks, {})

    def test_a_checked_state_replaces_the_one_the_summary_wrote_under_another_id(self):
        # live 2026-12-06 (FGO w400.001.b5): the summary's 「新·迦勒底」 is its own entity, merged into 迦勒底 by a person;
        # the checked state written for 迦勒底 ("replace") stood beside the summary's instead of in its place
        from cpb import assemble
        e1 = ev('e1', 1, ids=['new'])
        e1['arc_id'] = 'w1'
        e1['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 'new', 'predicate': 'status', 'value': '发动作战'}}]
        e1['outcomes'] = [{'entity_id': 'new', 'predicate': 'status', 'value': '发动作战'}]
        rv = {'impacts': {'e1': {'effects': [{'entity': 'org', 'predicate': 'status', 'value': '执行作战', 'until': 'lasting', 'replace': True}]}},
              'entities': {'new': {'merge_into': 'org'}}}
        marks = {}
        assemble.apply_impacts([e1], rv, {}, marks, {'org': {'id': 'org', 'name': '机构'}, 'new': {'id': 'new', 'name': '新机构'}})
        self.assertEqual([(o['fact']['entity_id'], o['fact']['value']) for o in e1['canonical_effects']], [('org', '执行作战')])
        self.assertEqual(e1['outcomes'][0]['value'], '执行作战')
        self.assertEqual(marks, {})

    def test_one_end_decision_covers_two_states_a_merge_put_on_one_entity(self):
        # live 2026-12-06 (FGO w403.022.b5): the two halves of one person each had a status in the summary; merged, the
        # one decision of the review (its value, and the other under `also`) is for both, and neither stays unchecked
        from cpb import assemble
        e1, e2 = ev('e1', 1, ids=['a']), ev('e2', 2, ids=['a'])
        for e in (e1, e2):
            e['arc_id'] = 'w1'
        e1['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 'a', 'predicate': 'status', 'value': '只剩空壳'}},
                                   {'op': 'set', 'fact': {'entity_id': 'a', 'predicate': 'status', 'value': '得了全部魔力'}}]
        rv = {'ends': {'e1|a|status': {'value': '得了全部魔力', 'also': ['只剩空壳'], 'until': 'drop'}}}
        props = {'e1|a|status': {'value': '只剩空壳', 'until': 'lasting'}}
        marks = {}
        assemble.apply_ends([e1, e2], rv, props, marks, {'a': {'id': 'a', 'name': '甲'}})
        self.assertEqual(e1['canonical_effects'], [])
        self.assertEqual(marks, {})
        self.assertFalse(assemble.decided_for({'value': 'x'}, 'y'))

    def test_a_recovery_does_not_end_a_state_a_person_gave_an_end(self):
        # live 2026-12-06 (FGO w402): 难敌 "已恢复" after a fight ended the alliance a person had checked to hold to the
        # last battle (the latest status of his, not the one that was over); an unchecked state still ends there
        from cpb import assemble
        e1, e2, e3 = ev('e1', 1, ids=['a', 'b']), ev('e2', 2, ids=['a', 'b']), ev('e3', 3)
        for e in (e1, e2, e3):
            e['arc_id'] = 'w1'
        e1['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 'b', 'predicate': 'status', 'value': '昏迷'}}]
        e2['canonical_effects'] = [{'op': 'set', 'fact': {'entity_id': 'a', 'predicate': 'status', 'value': '已恢复'}},
                                   {'op': 'set', 'fact': {'entity_id': 'b', 'predicate': 'status', 'value': '已苏醒'}}]
        rv = {'impacts': {'e1': {'effects': [{'entity': 'a', 'predicate': 'status', 'value': '结盟同行', 'until': {'event': 'e3'}}]}}, 'ends': {}}
        by_id = {'a': {'id': 'a', 'name': '甲'}, 'b': {'id': 'b', 'name': '乙'}}
        assemble.apply_impacts([e1, e2, e3], rv, {}, {}, by_id)
        assemble.apply_ends([e1, e2, e3], rv, {}, {}, by_id)
        self.assertEqual(assemble.end_recoveries([e1, e2, e3]), 2)
        self.assertEqual({o['fact']['entity_id']: o['until'] for o in e1['canonical_effects']}, {'b': {'event': 'e2'}, 'a': {'event': 'e3'}})
        self.assertEqual(e2['canonical_effects'], [])
        self.assertFalse(any('_checked' in o for o in e1['canonical_effects']))

    def test_a_summoned_being_is_destroyed_not_killed(self):
        # live 2026-12-05 (FGO): an impact proposal "黑胡子.alive false" left a servant dead for good, and the ends
        # proposal dropped his 已消灭 as "not gone for good": the game never knew the defeated one was gone
        from cpb import assemble, ends
        e1, e2 = ev('e1', 1, ids=['s', 'h']), ev('e2', 2, ids=['s'])
        e1['arc_id'] = e2['arc_id'] = 'w1'
        props = {'e1': {'add': [{'entity': 's', 'predicate': 'alive', 'value': False, 'until': 'lasting'}, {'entity': 'h', 'predicate': 'alive', 'value': False, 'until': 'lasting'}]}}
        by_id = {'s': {'id': 's', 'name': '从者'}, 'h': {'id': 'h', 'name': '人'}}
        assemble.apply_impacts([e1, e2], {'impacts': {}}, props, {}, by_id, {'s'})
        self.assertEqual([(x['fact']['entity_id'], x['fact']['predicate'], x['fact']['value'], x['until']) for x in e1['canonical_effects']],
                         [('s', 'whereabouts', '已消灭', {'event': 'e2'}), ('h', 'alive', False, 'lasting')])

        class P(Project):
            def p(self, *a):
                return os.path.join(self.dir, *a)
        import json
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            pr = P()
            pr.dir = d
            pr.path = os.path.join(d, 't.json')
            json.dump(['s'], open(os.path.join(d, 'spirits.json'), 'w'))
            json.dump({'e0|s|whereabouts': {'value': '已消灭（战败）', 'until': 'drop', 'why': 'reappears later'}}, open(os.path.join(d, 'ends.json'), 'w'))
            e0 = ev('e0', 0, ids=['s'])       # its 已消灭 was dropped by an earlier proposal: no longer among its effects
            gone = {'e9|s|status': {'value': 'x', 'until': 'lasting'}, 'e1|nobody|status': {'value': 'x', 'until': 'lasting'}}
            json.dump({'e0|s|whereabouts': {'value': '已消灭（战败）', 'until': 'drop', 'why': 'reappears later'}, **gone}, open(os.path.join(d, 'ends.json'), 'w'))
            pack = {'entities': list(by_id.values()), 'events': [e0, e1, e2]}

            class NoModel:
                ledger = type('L', (), {'summary': lambda self: ''})()

                def run_many(self, jobs, label):
                    assert not jobs, 'decided in code, no model call'
                    return {}
            got = ends.generate(pr, NoModel(), pack)
        self.assertEqual({k: v['until'] for k, v in got.items()}, {'e0|s|whereabouts': 'story_end', 'e1|s|whereabouts': 'story_end'})

    def test_windows_against_their_source_and_lint_warnings(self):
        # live 2026-11-14: 40 windows "as the sources give them" did not start at the stated time; 14 lint warnings were left
        import datetime as dt
        def e(i, stated, lo, hi, p='range'):
            return {'id': i, 'title': i, 'when': {'earliest': {'day': lo // 1440, 'minute': lo % 1440}, 'latest': {'day': hi // 1440, 'minute': hi % 1440}, 'precision': p, 'label': f'x；文中：{stated}'}}
        pack = {'events': [e('a', '1月1日17:00', 17 * 60 + 1, 17 * 60 + 31), e('b', '1月1日17:00', 17 * 60, 17 * 60 + 30), e('c', '1月2日', 0, 1439, 'day'),
                           e('d', '1月1日傍晚', 8 * 60, 9 * 60, 'part_of_day'), e('f', '10月18日0:00（UTC+0）', 9 * 60, 9 * 60 + 30), e('g', '1年前1月1日13:00', 12 * 60, 15 * 60)]}
        out = checks.source_mismatches(pack, dt.date(2020, 1, 1), {})
        self.assertEqual(sorted(x.split(' ')[0] for x in out), ['a', 'c', 'd', 'g'])        # f: another time zone, converted by a person
        self.assertEqual(checks.source_mismatches(pack, dt.date(2020, 1, 1), {'a': '17:00 后紧接前一件事', 'c': '核对：按资料'})[0].split(' ')[0], 'c')
        # a person's reason takes it out of the problems but not out of sight
        noted = checks.source_mismatches(pack, dt.date(2020, 1, 1), {'a': '17:00 后紧接前一件事', 'c': '核对：按资料'}, noted=True)
        self.assertEqual(len(noted), 1)
        self.assertTrue(noted[0].startswith('a ') and noted[0].endswith('（理由：17:00 后紧接前一件事）'))
        # an exact time no source states (a clock the summary filled in) and windows that do not hold the order
        pack2 = {'events': [e('h', '9月2日中午', 12 * 60, 12 * 60 + 30), e('i', '', 13 * 60, 13 * 60 + 30), e('j', '下午', 12 * 60, 17 * 60 + 59, 'part_of_day'),
                            e('k', '下午', 12 * 60, 17 * 60 + 59, 'part_of_day')],
                 'edges': [{'from': 'i', 'to': 'j', 'relation': 'enables'}, {'from': 'j', 'to': 'k', 'relation': 'precedes'}]}
        self.assertEqual(sorted(x.split(' ')[0] for x in checks.invented_precision(pack2, {})), ['h', 'i'])
        self.assertEqual(checks.invented_precision(pack2, {'h': '中午，送别时刻据番外推定'}), [checks.invented_precision(pack2, {})[1]])
        self.assertEqual([x.split(' ')[0] for x in checks.order_mismatches(pack2)], ['i'])   # j may open before i does
        lint = {'warnings': [{'path': '/events/1/when', 'message': '"x" depends on "y" but its window overlaps'}]}
        self.assertEqual(len(checks.lint_findings(lint, {})), 1)
        self.assertEqual(checks.lint_findings(lint, {'"x" depends on "y"': 'they run in parallel in the source'}), [])

    def test_the_same_event_told_twice(self):
        # live 2026-11-14: 「上条与托尔的最后一战」(ichihanaran.001) and 「上条当麻与托尔的决战」(ichihanaran.003), one fight
        def e(i, title, course, lo, ents=('kamijou', 'thor')):
            return {'id': i, 'title': title, 'summary': {'course': course}, 'entity_ids': list(ents), 'cast': [],
                    'when': {'earliest': {'day': 0, 'minute': lo}, 'latest': {'day': 0, 'minute': lo + 30}}}
        fight = '托尔以电弧刀劈开货柜，上条以拳头弹开刀刃，最终上条倒地'
        pack = {'events': [e('s.001.b45', '上条与托尔的最后一战', fight, 960), e('s.003.b7', '上条当麻与托尔的决战', fight + '，托尔讲述雷神传说', 960),
                           e('s.001.b46', '上条与托尔的余波', fight, 990),                                   # the same part: its beats share people by nature
                           e('s.003.b8', '茵蒂克丝做饭', '茵蒂克丝在宿舍做饭', 980, ('index',)),
                           e('s.003.b9', '上条与托尔的最后一战', fight, 960 + 3 * 1440)]}                     # days later: not the same
        got = checks.duplicate_candidates(pack)
        self.assertEqual(sorted((a, b) for _, a, b in got), [('s.001.b45', 's.003.b7'), ('s.001.b46', 's.003.b7')])
        self.assertEqual(len(checks.undecided_duplicates(pack, {'s.001.b45|s.003.b7': {'same': True, 'keep': 's.003.b7'}})), 1)

    def test_version_follows_content(self):
        # live: six rebuilds of the Toaru pack, one in a new format, all went out as 3.0.0
        import json
        import tempfile
        base = {'pack_version': '3.0.0', 'entities': [], 'initial_state': {'facts': []}, 'events': [], 'description': 'a'}
        with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as f:
            json.dump(base, f)
        try:
            def problems(pack):
                res, _ = checks.run(Project(pack={'release': f.name}), pack)
                return {t: ls for _, t, _, ls in res}['历史包变了，版本号没变']
            self.assertEqual(problems(dict(base)), [])                                        # the released pack itself
            self.assertEqual(len(problems(dict(base, description='b'))), 1)                    # changed, same version
            self.assertEqual(problems(dict(base, description='b', pack_version='4.0.0')), [])  # changed, raised
            self.assertEqual(len(problems(dict(base, pack_version='2.9.0'))), 1)               # lower than released
        finally:
            os.unlink(f.name)

    def test_each_kind(self):
        ents = [{'id': 'a', 'name': '甲某人', 'aliases': [], 'kind': 'person'}, {'id': 'b', 'name': '乙', 'aliases': ['甲某人'], 'kind': 'person'},
                {'id': 'o', 'name': '会', 'aliases': [], 'kind': 'organization'}, {'id': 'x', 'name': '甲某人与乙', 'aliases': [], 'kind': 'person'}]
        pack = {'entities': ents, 'initial_state': {'facts': []}, 'events': [
            ev('e1', 1, [st('a', 'status', '昏迷'), st('a', 'alive', False)], ids=['a']),
            ev('e2', 40, [st('a', 'status', '回家')], ids=['a', 'o'], cast=['a']),
            ev('e3', 41, [st('o', 'status', '瓦解'), st('o', 'members', ['b'], 'add')], ids=['o', 'b']),
            ev('e4', 41, ids=['b'], title='同名'), ev('e5', 41, ids=['b'], title='同名'), ev('e6', 42, cls='HARD', ids=['b'])]}
        res, _ = checks.run(Project(checks={'leading': ['丙']}), pack)
        got = {t: ls for _, t, _, ls in res}
        self.assertEqual(len(got['死后仍在之后事件的在场人物里']), 1)
        self.assertEqual(len(got['人物的一时状态挂了三周以上']), 1)
        self.assertTrue(got['组织瓦解后仍有成员'])
        self.assertEqual(got['几个实体共用一个名字'], ['甲某人：a, b'])
        self.assertEqual(got['几个人写成了一个实体'], ['x 甲某人与乙'])
        self.assertEqual(got['主要人物缺失'], ['丙：没有这个实体'])
        self.assertEqual(len(got['同一天同标题的事件']), 1)
        self.assertEqual(got['HARD 事件缺少要求或结果'], ['e6 e6'])
        lines, summary = checks.section(Project(), pack)
        self.assertIn('## 质量检查', lines)
        self.assertTrue(summary.startswith('checks: '))


if __name__ == '__main__':
    unittest.main()
