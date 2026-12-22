"""A whole-pack read's findings: a person's corrections in the review file (cpb/corrections.py), the checks that list
each kind of problem it found (cpb/checks.py text_problems), and the builder changes that came with them."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from cpb import assemble, changes, checks, corrections, start  # noqa: E402


def ev(i, day, effects=(), ents=(), title=None, **kw):
    e = {'id': i, 'title': title or i, 'classification': 'SOFT', 'when': {'earliest': {'day': day, 'minute': 0}, 'latest': {'day': day, 'minute': 30}, 'label': f'D{day}'},
         'entity_ids': list(ents), 'location_ids': [], 'canonical_effects': [dict(x) for x in effects],
         'summary': {'course': kw.get('course', '经过。'), 'result': '结果。'}, 'outcomes': []}
    e.update({k: v for k, v in kw.items() if k != 'course'})
    return e


def setf(ent, pred, val, until='lasting'):
    return {'op': 'set', 'fact': {'entity_id': ent, 'predicate': pred, 'value': val}, 'until': until}


def chg(op, ent, pred, val):
    return {'op': op, 'entity_id': ent, 'predicate': pred, 'value': val, 'until': 'lasting'}


def pack(events, ents):
    return {'events': events, 'entities': ents, 'initial_state': {'facts': []}, 'arcs': [{'id': 'arc.a', 'title': '甲篇', 'summary': '概要'}]}


PEOPLE = [{'id': 'ann', 'name': '安妮', 'kind': 'person', 'aliases': []}, {'id': 'bo', 'name': '博文', 'kind': 'person', 'aliases': []},
          {'id': 'club', 'name': '社团', 'kind': 'organization', 'aliases': []}, {'id': 'cat', 'name': '猫', 'kind': 'other', 'aliases': []},
          {'id': 'box', 'name': '盒子', 'kind': 'object', 'aliases': []}]


class CorrectionsTest(unittest.TestCase):
    def test_event_corrections(self):
        e = ev('a.001.b1', 1, [chg('add', 'club', 'members', ['ann', 'bo']), setf('ann', 'status', '入会')], ents=['ann', 'bo', 'club'],
               cast=[{'entity_id': 'ann', 'role': '新人'}, {'entity_id': 'bo', 'role': '旧人'}],
               visibility={'mode': 'secret', 'knower_ids': ['ann', 'bo']}, course='安妮与博文入会。')
        e['summary']['motives'] = [{'who': '博文', 'entity_ids': ['bo'], 'motive': '陪安妮。'}]
        p = pack([e], [dict(x) for x in PEOPLE])
        rv = {'events': {'a.001.b1': {'drop': [{'entity': 'club', 'predicate': 'members', 'value': ['bo']}], 'unlink': ['bo'],
                                      'texts': [{'old': '与博文', 'new': ''}, {'old': '不存在的字', 'new': 'x'}]}}}
        miss = corrections.apply(p, rv)
        x = p['events'][0]
        # who the change took in, less the one wrongly listed; the unlinked one gone with their motive and role
        self.assertEqual([o['value'] for o in x['canonical_effects'] if o.get('predicate') == 'members'], [['ann']])
        self.assertNotIn('bo', x['entity_ids'])
        self.assertEqual([c['entity_id'] for c in x['cast']], ['ann'])
        self.assertEqual(x['summary']['motives'], [])
        self.assertEqual(x['visibility']['knower_ids'], ['ann'])
        self.assertEqual(x['summary']['course'], '安妮入会。')
        # a correction that finds nothing is listed (a stale decision)
        self.assertEqual(miss, ['events.a.001.b1.texts：「不存在的字」没找到'])

    def test_where_an_event_happens_can_be_given(self):
        # live 2026-12-05: a talk aboard the ship had no place; "link" of a place only says the event concerns it
        p = pack([ev('a.001.b1', 1, ents=['ann'])], [dict(x) for x in PEOPLE] + [{'id': 'ship', 'name': '船', 'kind': 'place', 'aliases': []}])
        rv = {'events': {'a.001.b1': {'at': ['ship'], 'link': ['bo']}}}
        self.assertEqual(corrections.apply(p, rv), [])
        self.assertEqual((p['events'][0]['entity_ids'], p['events'][0]['location_ids']), (['ann', 'bo'], ['ship']))
        rv = {'events': {'a.001.b1': {'at': ['ship', 'bo']}}}
        self.assertEqual(corrections.apply(p, rv), ['events.a.001.b1.at：ship 不是包里的地点，或事件已在那里', 'events.a.001.b1.at：bo 不是包里的地点，或事件已在那里'])

    def test_an_event_can_be_made_a_secret(self):
        # live 2026-12-05 (fgo w305.005.b2): the reader watches a spy being summoned; the summary told it as public
        p = pack([ev('a.001.b1', 1, ents=['ann'])], [dict(x) for x in PEOPLE])
        rv = {'events': {'a.001.b1': {'secret': ['ann', 'bo']}}}
        self.assertEqual(corrections.apply(p, rv), [])
        self.assertEqual(p['events'][0]['visibility'], {'mode': 'secret', 'knower_ids': ['ann', 'bo']})
        # who knows it is not who is in it (live 2026-12-06, fgo w404: the one who alone remembers 月球迪拜 was put in all 162 events)
        self.assertEqual(p['events'][0]['entity_ids'], ['ann'])
        self.assertEqual(corrections.apply(p, rv), ['events.a.001.b1.secret：事件本来就是这样'])
        self.assertEqual(corrections.apply(p, {'events': {'a.001.b1': {'secret': []}}}), [])
        self.assertEqual(p['events'][0]['visibility'], {'mode': 'public', 'knower_ids': []})
        self.assertEqual(corrections.apply(p, {'events': {'a.001.b1': {'secret': ['nobody']}}})[0], 'events.a.001.b1.secret：nobody 不是包里能知情的实体')

    def test_a_place_an_event_is_about_is_not_where_it_happens(self):
        # live 2026-12-05 (fgo w305.003.b2): a meeting in Olympus on the tree of Britain being cut; "unlink" would
        # take the state of Britain away with the place
        e = ev('a.001.b1', 1, [setf('far', 'status', '树被砍了')], ents=['ann'])
        e['location_ids'] = ['here', 'far']
        p = pack([e], [dict(x) for x in PEOPLE] + [{'id': 'here', 'name': '这里', 'kind': 'place', 'aliases': []},
                                                    {'id': 'far', 'name': '远方', 'kind': 'place', 'aliases': []}])
        rv = {'events': {'a.001.b1': {'about': ['far']}}}
        self.assertEqual(corrections.apply(p, rv), [])
        self.assertEqual(p['events'][0]['location_ids'], ['here'])
        self.assertEqual(p['events'][0]['entity_ids'], ['ann', 'far'])
        self.assertEqual(len(p['events'][0]['canonical_effects']), 1)
        self.assertEqual(corrections.apply(p, rv), ['events.a.001.b1.about：事件本来就不在 far'])

    def test_someone_an_event_is_told_by_is_not_at_it(self):
        # live 2026-12-22 (toaru element.001.b19): the one who tells of a hunt afterwards was listed as there; the
        # engine reads the cast as who the event has at its time
        e = ev('a.001.b1', 1, ents=['ann', 'bo'], cast=[{'entity_id': 'ann', 'at': {'day': 1, 'minute': 0}, 'role': '转述者'}])
        p = pack([e], [dict(x) for x in PEOPLE])
        rv = {'events': {'a.001.b1': {'absent': ['ann']}}}
        self.assertEqual(corrections.apply(p, rv), [])
        self.assertNotIn('cast', p['events'][0])
        self.assertEqual(p['events'][0]['entity_ids'], ['ann', 'bo'])
        self.assertEqual(corrections.apply(p, rv), ['events.a.001.b1.absent：ann 不在出场名单里'])

    def test_a_new_entity_by_a_persons_word(self):
        # the summaries told an Alter under the original's name: a person adds her, and a recast moves her events
        e1 = ev('a.001.b1', 1, [setf('ann', 'status', '被打倒')], ents=['ann', 'bo'])
        ents = [dict(x) for x in PEOPLE]
        by_id = {x['id']: x for x in ents}
        rv = {'entities': {'ann-alter': {'new': True, 'name': '安妮·Alter', 'kind': 'person', 'description': '从安妮分出的另一人。', 'aliases_add': ['黑安妮']},
                           'ann': {'new': True, 'name': '安妮', 'kind': 'person', 'description': '已有。'}, 'zed': {'new': True, 'name': '泽'}},
              'events': {'a.001.b1': {'recast': {'ann': 'ann-alter'}}}}
        miss = corrections.add_entities(ents, by_id, rv, 'src')
        self.assertEqual(sorted(m.split('：')[0] for m in miss), ['entities.ann.new', 'entities.zed.new'])
        self.assertEqual(by_id['ann-alter']['aliases'], ['黑安妮'])
        p = pack([e1], ents)
        self.assertEqual(corrections.apply(p, {'entities': {'ann-alter': rv['entities']['ann-alter']}, 'events': rv['events']}), [])
        self.assertEqual(p['events'][0]['entity_ids'], ['ann-alter', 'bo'])
        self.assertEqual(p['events'][0]['canonical_effects'][0]['fact']['entity_id'], 'ann-alter')
        self.assertEqual(next(x for x in p['entities'] if x['id'] == 'ann-alter')['aliases'], ['黑安妮'])

    def test_recast_and_entity_merge(self):
        e1 = ev('a.001.b1', 1, [setf('ann', 'status', '被认错')], ents=['ann'])
        e2 = ev('a.001.b2', 2, [chg('add', 'club', 'members', ['ann']), setf('box', 'holder', 'bo')], ents=['ann', 'box', 'bo'])
        ents = [dict(x) for x in PEOPLE] + [{'id': 'ann2', 'name': '安妮（重复）', 'kind': 'person', 'aliases': ['小安']},
                                            {'id': 'place', 'name': '某地（地点）', 'kind': 'place', 'aliases': []}]
        e2['location_ids'] = ['place']
        p = pack([e1, e2], ents)
        alive = lambda i: {'fact': {'entity_id': i, 'predicate': 'alive', 'value': True}, 'note': '基线'}  # noqa: E731
        p['initial_state']['facts'] = [{'fact': {'entity_id': 'club', 'predicate': 'members', 'value': ['ann2']}}, alive('ann'), alive('ann2')]
        rv = {'events': {'a.001.b1': {'recast': {'ann': 'bo'}}},
              'entities': {'ann2': {'merge_into': 'ann'}, 'place': {'drop': True}, 'box': {'name': '箱子', 'kind': 'object', 'aliases_add': ['盒子']}}}
        self.assertEqual(corrections.apply(p, rv), [])
        self.assertEqual(p['events'][0]['canonical_effects'][0]['fact']['entity_id'], 'bo')
        self.assertEqual(p['events'][0]['entity_ids'], ['bo'])
        ids = {x['id'] for x in p['entities']}
        self.assertNotIn('ann2', ids)
        self.assertNotIn('place', ids)
        ann = next(x for x in p['entities'] if x['id'] == 'ann')
        self.assertEqual(sorted(ann['aliases']), ['安妮（重复）', '小安'])
        self.assertEqual(p['initial_state']['facts'][0]['fact']['value'], ['ann'])
        # live (fgo-cn): the two halves of one person were alive at the baseline, each on its own: said once
        self.assertEqual([x['fact']['entity_id'] for x in p['initial_state']['facts']], ['club', 'ann'])
        self.assertEqual(p['events'][1]['location_ids'], [])
        box = next(x for x in p['entities'] if x['id'] == 'box')
        self.assertEqual((box['name'], box['aliases']), ('箱子', ['盒子']))

    def test_dropped_alias_stays_dropped_through_a_merge(self):
        # live (fgo-cn): 「牢房」 was merged into 丹佛城塞 and left its name there as an alias; the drop came too early
        ents = [dict(x) for x in PEOPLE] + [{'id': 'fort', 'name': '丹佛城塞', 'kind': 'place', 'aliases': ['城塞']},
                                            {'id': 'cell', 'name': '牢房', 'kind': 'place', 'aliases': ['地牢']}]
        p = pack([ev('a.001.b1', 1, [], ents=['ann'])], ents)
        rv = {'entities': {'cell': {'merge_into': 'fort'}, 'fort': {'aliases_drop': ['牢房']}}}
        self.assertEqual(corrections.apply(p, rv), [])
        self.assertEqual(next(x for x in p['entities'] if x['id'] == 'fort')['aliases'], ['城塞', '地牢'])
        # a drop that names nothing is still reported
        p = pack([ev('a.001.b1', 1, [], ents=['ann'])], [dict(x) for x in ents])
        self.assertEqual(corrections.apply(p, {'entities': {'cell': {'merge_into': 'fort'}, 'fort': {'aliases_drop': ['监狱']}}}),
                         ['entities.fort.aliases_drop：没有别名「监狱」'])

    def test_wordings_everywhere_and_an_empty_part_goes(self):
        e = ev('a.001.b1', 1, [setf('ann', 'knows', '奥莉弗的秘密')], course='奥莉弗来了。')
        e['summary']['aftermath'] = '只是重复。'
        ents = [dict(x) for x in PEOPLE]
        ents[0]['static_description'] = '奥莉弗的朋友。'
        p = pack([e], ents)
        rv = {'texts': [{'old': '奥莉弗', 'new': '奥利芙'}], 'events': {'a.001.b1': {'texts': [{'old': '只是重复。', 'new': ''}]}}}
        self.assertEqual(corrections.apply(p, rv), [])
        x = p['events'][0]
        self.assertEqual((x['summary']['course'], x['canonical_effects'][0]['fact']['value']), ('奥利芙来了。', '奥利芙的秘密'))
        self.assertNotIn('aftermath', x['summary'])
        self.assertEqual(p['entities'][0]['static_description'], '奥利芙的朋友。')

    def test_a_person_takes_away_adds_and_moves_what_the_model_wrote_of_a_person(self):
        # live 2026-12-06 (fgo): the model gave 玛修 her new armour at the wrong event, wrote a 常态 for people with no power
        # and versions where nothing changed; a fix could only rewrite a text of a version that was there
        def people():
            four = {'habits': '平', 'uses': '用', 'others': '旁', 'limits': '限'}
            return [dict(PEOPLE[0], aspects={'nature': [dict(four, from_event=None), dict(four, from_event='a.001.b2', why='变了'), dict(four, from_event='a.001.b3')],
                                             'mind': {'approach': '做法'}}),
                    dict(PEOPLE[1], aspects={'nature': [dict(four, from_event=None)]})]
        evs = [ev('a.001.b1', 1, []), ev('a.001.b2', 2, []), ev('a.001.b3', 3, [])]
        p = pack(evs, people())
        rv = {'minds': {'ann': {'mind': None, 'nature': {'a.001.b2': None, 'a.001.b3': {'from_event': 'a.001.b1', 'why': '其实在这里'}}},
                        PEOPLE[1]['id']: {'nature': None}}}
        self.assertEqual(corrections.apply_people(p, rv), [])
        ann, bob = p['entities'][0], p['entities'][1]
        self.assertEqual([(v['from_event'], v.get('why')) for v in ann['aspects']['nature']], [(None, None), ('a.001.b1', '其实在这里')])
        self.assertNotIn('mind', ann['aspects'])
        self.assertNotIn('aspects', bob)
        # a version the model left out, written whole; it takes its place in the story's order
        p = pack(evs, people())
        whole = {'habits': '新平', 'uses': '新用', 'others': '新旁', 'limits': '新限', 'why': '补上'}
        self.assertEqual(corrections.apply_people(p, {'minds': {'ann': {'nature': {'a.001.b1': whole}}}}), [])
        self.assertEqual([v['from_event'] for v in p['entities'][0]['aspects']['nature']], [None, 'a.001.b1', 'a.001.b2', 'a.001.b3'])
        # what matches nothing is reported: a part of a version that is not there, an event the pack does not have, nothing to take away
        p = pack(evs, people())
        miss = corrections.apply_people(p, {'minds': {'ann': {'nature': {'a.001.b1': {'habits': '只有一条'}, 'x.9': whole}}, PEOPLE[1]['id']: {'mind': None}}})
        self.assertEqual(len(miss), 3)

    def test_a_person_writes_the_mind_of_someone_the_model_had_no_page_for(self):
        # live 2026-12-06 (fgo): 思考方式 is written from a page of the person's own, and the people of the story who are
        # not servants have none (罗玛尼, 戈尔德鲁夫: hundreds of events each); a fix could only change a mind that was there
        whole = {'deliberation': 'habitual', 'sharpness': 'sharp', 'approach': '先想清楚再动手。', 'blind': '看不见自己的累。'}
        p = pack([], [dict(x) for x in PEOPLE])
        self.assertEqual(corrections.apply_people(p, {'minds': {'ann': {'mind': whole}}}), [])
        self.assertEqual(p['entities'][0]['aspects']['mind'], whole)
        # not without the three that make one, not with a word the engine does not know, and one that is there keeps its other texts
        for part in ({'approach': '只有做法'}, dict(whole, sharpness='很聪明'), dict(whole, approach=' ')):
            p = pack([], [dict(x) for x in PEOPLE])
            self.assertEqual(len(corrections.apply_people(p, {'minds': {'ann': {'mind': part}}})), 1)
            self.assertNotIn('aspects', p['entities'][0])
        p = pack([], [dict(PEOPLE[0], aspects={'mind': dict(whole)})])
        self.assertEqual(len(corrections.apply_people(p, {'minds': {'ann': {'mind': {'sharpness': '很聪明', 'blind': '改过的。'}}}})), 1)
        self.assertEqual(p['entities'][0]['aspects']['mind'], dict(whole, blind='改过的。'))

    def test_people_fixes(self):
        ents = [dict(PEOPLE[0], aspects={'nature': [{'from_event': None, 'habits': '习惯；', 'uses': '用', 'others': '', 'limits': '限'}], 'mind': {'approach': '主杀派的做法'}})]
        p = pack([], ents)
        rv = {'minds': {'ann': {'nature': {'start': {'habits': '习惯。', 'others': '旁人知道。'}}}}, 'texts': [{'old': '主杀派', 'new': '杀害派', 'people': True}]}
        self.assertEqual(corrections.apply_people(p, rv) + corrections.apply(p, rv, people=True), [])
        v = p['entities'][0]['aspects']['nature'][0]
        self.assertEqual((v['habits'], v['others'], p['entities'][0]['aspects']['mind']['approach']), ('习惯。', '旁人知道。', '杀害派的做法'))


class ChecksTest(unittest.TestCase):
    def test_whole_pack_read_kinds(self):
        ents = [dict(x) for x in PEOPLE] + [{'id': 'g', 'name': 'GROUP」联络人', 'kind': 'person', 'aliases': ['GROUP」管理者'], 'static_description': '故事中登场的人物。'}]
        evs = [ev('a.001.b0', 0, [setf('bo', 'alive', True)], ents=['bo', 'ann']),                           # born: no revival
               ev('a.001.b1', 1, [chg('add', 'cat', 'members', ['ann']), setf('ann', 'alive', True), setf('club', 'alive', False),
                                  setf('ann', 'injury', '伤口已缝合'), setf('box', 'holder', 'box')], ents=['ann', 'bo'],
                  course='见open_questions。此 beat 很 reluctantly。'),
               ev('a.001.b2', 2, [setf('bo', 'alive', False), setf('ann', 'status', '等着', until={'event': 'a.001.b1'})], ents=['bo']),
               ev('a.001.b3', 3, [chg('add', 'club', 'members', ['bo'])], ents=['bo'])]
        for x in ents:
            x.setdefault('static_description', '社团里的人。')
        ents[0]['aspects'] = {'nature': [{'from_event': None, 'habits': '习惯；', 'uses': '用。', 'others': '', 'limits': '同时因为他太强。'}]}
        ents.append({'id': 'dante', 'name': '但丁', 'kind': 'person', 'static_description': '诗人。',     # a name that starts like a connective
                     'aspects': {'mind': {'approach': '但丁先看清对方的来意。'}}})
        out = {t: ls for _, t, _, ls in checks.text_problems(pack(evs, ents), ['texts：「x」没找到'])}
        self.assertEqual(len(out['谓词与实体种类不符']), 3)       # members on a cat, alive on a club, holder of itself
        self.assertEqual(len(out['没死过的人「复活」']), 1)       # ann, not bo (born)
        self.assertEqual(len(out['死人加入组织']), 1)
        self.assertEqual(len(out['状态的结束事件不在它之后']), 1)
        self.assertEqual(len(out['把治疗写成了伤']), 1)
        self.assertEqual(len(out['正文里有研究过程的话']), 1)
        self.assertTrue(any('reluctantly' in x and 'beat' in x for x in out['中文正文里夹着英文词']))
        self.assertEqual(len(out['常态、思考方式、关系的文字残缺']), 3)    # cut off, starts mid-sentence, empty
        self.assertEqual(len(out['名字、别名里的引号不成对']), 2)
        self.assertEqual(len(out['空洞的实体描述']), 1)
        self.assertEqual(out['核对文件里的更正没有对上'], ['texts：「x」没找到'])


class BuilderTest(unittest.TestCase):
    def test_plain_text(self):
        e1 = ev('a.001.b1', 1, title='相遇')
        e2 = ev('a.001.b2', 2, course='为a.001.b1埋下伏笔；此 beat 是本 arc 的转折。')
        ents = [{'id': 'x', 'name': 'X', 'kind': 'place', 'static_description': '在 a 章节中作为场景出现。'}]
        p = pack([e1, e2], ents)
        self.assertEqual(assemble.plain_text(p), 2)
        self.assertEqual(p['events'][1]['summary']['course'], '为「相遇」埋下伏笔；此事件是本篇章的转折。')
        self.assertEqual(ents[0]['static_description'], '在甲篇中作为场景出现。')

    def test_a_dead_leader_leads_nothing_and_a_return_gives_it_back(self):
        evs = [ev('b1', 1, [chg('add', 'club', 'leader', 'ann'), chg('add', 'club', 'members', ['ann'])]),
               ev('b2', 2, [setf('ann', 'alive', False)]), ev('b3', 3, [setf('ann', 'alive', True)])]
        changes.complete(evs, [])
        ops = lambda e: sorted((x['op'], x['predicate']) for x in e['canonical_effects'] if x.get('entity_id') == 'club')  # noqa: E731
        self.assertEqual(ops(evs[1]), [('remove', 'leader'), ('remove', 'members')])
        self.assertEqual(ops(evs[2]), [('add', 'leader'), ('add', 'members')])

    def test_a_revival_is_no_place(self):
        st = assemble.FactState({'ann': {'kind': 'person'}}, None)
        put = []
        st.apply('ann', 'revive', '被唤醒', '', None, lambda *a: put.append(a))
        self.assertEqual(put, [('ann', 'status', '复活（被唤醒）')])

    def test_start_fixes_and_the_dead(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, 'start'))
            with open(os.path.join(d, 'start', 'club.json'), 'w', encoding='utf-8') as f:
                json.dump({'id': 'club', 'members': ['ann', 'bo', 'cy'], 'leader': 'cy', 'why': 'page'}, f)

            class P:
                def p(self, *a):
                    return os.path.join(d, *a)
            by_id = {x['id']: x for x in PEOPLE + [{'id': 'cy', 'name': '赛琳', 'kind': 'person'}]}
            evs = [ev('b1', 1, [setf('bo', 'alive', False)], ents=['bo']), ev('b2', 2, [], ents=['club', 'ann']), ev('b3', 3, [], ents=['cy'])]
            init = start.place(P(), by_id, evs, {'club': {'drop': ['cy'], 'at': {'ann': 'b3'}}})
            # ann where a person put her, bo dead before the club is seen, cy (leader) taken out
            self.assertEqual(evs[2]['canonical_effects'], [{'op': 'add', 'entity_id': 'club', 'predicate': 'members', 'value': ['ann']}])
            self.assertEqual(evs[1]['canonical_effects'], [])
            self.assertEqual(init, [])

    def test_an_organization_is_in_the_story_from_its_first_mention(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, 'start'))
            for name, r in {'club.json': {'id': 'club', 'members': ['ann-old'], 'leader': 'ann-old'},
                            'cat.json': {'id': 'cat', 'members': ['bo']}}.items():
                with open(os.path.join(d, 'start', name), 'w', encoding='utf-8') as f:
                    json.dump(r, f)

            class P:
                def p(self, *a):
                    return os.path.join(d, *a)
            by_id = {x['id']: x for x in PEOPLE}
            # 社团 is named in b2 and linked only in b4; ann is there in b2 and b4; "大社团" is another name
            evs = [ev('b1', 1, [], ents=['ann'], course='大社团的人来了。'), ev('b2', 2, [], ents=['ann'], course='安妮带领社团出发。'),
                   ev('b3', 3, [], ents=['bo']), ev('b4', 4, [], ents=['club', 'ann'])]
            by_id['big'] = {'id': 'big', 'name': '大社团', 'kind': 'organization'}
            start.place(P(), by_id, evs, {}, {'ann-old': 'ann'})
            # the list made before a merge names ann-old: it is ann; she leads it from b2, not from b4 (nor b1: another name)
            self.assertEqual(sorted((x['predicate'], str(x['value'])) for x in evs[1]['canonical_effects']), [('leader', 'ann'), ('members', "['ann']")])
            self.assertEqual(evs[3]['canonical_effects'], [])
            self.assertEqual(evs[0]['canonical_effects'], [])
            # a cat has no members, whatever list was kept for it
            self.assertEqual(evs[2]['canonical_effects'], [])

    def test_a_member_dropped_stays_out_when_merged_later(self):
        # live 2026-12-06 (fgo): 爱迪生·Alter, dropped by a person from 迦勒底's list, was later merged into 爱迪生; the
        # list was renamed, the drop was not, and 爱迪生 joined 迦勒底 at his first scene in the fifth singularity
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, 'start'))
            with open(os.path.join(d, 'start', 'club.json'), 'w', encoding='utf-8') as f:
                json.dump({'id': 'club', 'members': ['ann-old', 'bo-old'], 'why': 'page'}, f)

            class P:
                def p(self, *a):
                    return os.path.join(d, *a)
            by_id = {x['id']: x for x in PEOPLE}
            evs = [ev('b1', 1, [], ents=['club', 'ann']), ev('b2', 2, [], ents=['club', 'bo'])]
            init = start.place(P(), by_id, evs, {'club': {'drop': ['ann-old'], 'at': {'bo-old': 'start'}}}, {'ann-old': 'ann', 'bo-old': 'bo'})
            self.assertEqual([e['canonical_effects'] for e in evs], [[], []])
            self.assertEqual([f['fact'] for f in init], [{'entity_id': 'club', 'predicate': 'members', 'value': ['bo']}])


if __name__ == '__main__':
    unittest.main()
