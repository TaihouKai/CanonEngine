"""A story built on a setting pack (setting.base_of, golden_setting, place, attach; settingpack): the pack's nodes are in
the story's pool as they are, the story's own part holds only what is the story's.
Run: python -m unittest discover -s tests"""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from cpb import setting, settingpack  # noqa: E402

P = lambda part='effect', text='x', secret=False: {'part': part, 'text': text, **({'visibility': {'mode': 'secret', 'knower_ids': []}} if secret else {})}  # noqa: E731
REF = {'pack_id': 'world-setting', 'pack_version': '1.0.0', 'title': '世界设定'}


def base():
    n = lambda i, kind, name, **k: {'id': i, 'kind': kind, 'name': name, 'gist': name + '的要点', 'text': name + '的全文', 'source': 'w', **k}  # noqa: E731
    return {'project': None, 'ref': dict(REF), 'basis': '世界照这样运转',
            'nodes': [n('mage', 'concept', '魔术师'), n('rune', 'ability', '卢恩', parts=[P(), P('limits', '怕水', secret=True)]), n('mystery', 'rule', '神秘')],
            'links': [{'from': 'mage', 'to': 'mystery', 'label': '规则'}]}


def pack():
    ent = lambda i, kind, name=None: {'id': i, 'name': name or i, 'aliases': [], 'kind': kind, 'static_description': i, 'source_refs': ['s']}  # noqa: E731
    return {'entities': [ent('ann', 'person'), ent('bo', 'person')], 'initial_state': {'facts': []},
            'events': [{'id': 'e1', 'title': 'e1', 'entity_ids': [], 'canonical_effects': []}], 'sources': [{'id': 's'}]}


class Proj:
    name = 'x'

    def __init__(self, d, data):
        self.d, self.data = d, data

    def p(self, *a):
        return os.path.join(self.d, *a)

    def get(self, k, default=None):
        return self.data.get(k, default)


class StoryOnASettingPackTest(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.d, 'setting'), exist_ok=True)
        self.proj = Proj(self.d, {'setting_pack': 'world'})
        self.kept = (setting.review_path, setting.golden_path, setting.base_of)
        setting.review_path = lambda project: os.path.join(self.d, 'review.json')
        setting.golden_path = lambda project: os.path.join(self.d, 'golden.json')
        setting.base_of = lambda project: base() if project.get('setting_pack') else None

    def tearDown(self):
        setting.review_path, setting.golden_path, setting.base_of = self.kept

    def write(self, name, data):
        with open(os.path.join(self.d, name), 'w', encoding='utf8') as f:
            json.dump(data, f, ensure_ascii=False)

    def golden(self, review, merged=()):
        self.write('review.json', review)
        self.write(os.path.join('setting', 'merged.json'), {'nodes': list(merged)})
        return setting.golden_setting(self.proj, pack())

    def test_the_packs_nodes_are_in_the_pool_as_they_are(self):
        add = {'id': 'fire-rune', 'kind': 'ability', 'name': '火之卢恩', 'gist': 'g', 'text': 't', 'parts': [P()], 'links': [{'to': '卢恩', 'label': '属于'}]}
        g = self.golden({'add': [add], 'owners': {'rune': ['ann']}})
        by = {n['id']: n for n in g['nodes']}
        self.assertEqual([by[i]['origin'] for i in ('mage', 'rune', 'mystery', 'fire-rune')], ['base', 'base', 'base', 'setting'])
        self.assertEqual(by['rune']['owner_ids'], ['ann'])      # whom the people pass offers it to as theirs already
        self.assertEqual(g['basis'], '世界照这样运转')
        self.assertEqual(g['setting_pack'], REF)
        # the story's node links to a node of the pack by its name; the pack's own link is there, marked as the pack's
        self.assertIn({'from': 'fire-rune', 'to': 'rune', 'label': '属于', 'origin': 'setting'}, g['links'])
        self.assertIn({'from': 'mage', 'to': 'mystery', 'label': '规则', 'origin': 'base'}, g['links'])

    def test_what_the_pack_has_is_not_written_again(self):
        again = {'id': 'mage', 'kind': 'concept', 'name': '魔术师', 'gist': 'g', 'text': 't'}
        with self.assertRaises(SystemExit) as c:
            self.golden({'add': [again]})
        self.assertIn('nodes of the setting pack', str(c.exception))
        with self.assertRaises(SystemExit) as c:
            self.golden({'basis': '另一种说法'})
        self.assertIn('basis comes with the setting pack', str(c.exception))
        with self.assertRaises(SystemExit) as c:
            self.golden({'links': [{'from': 'mage', 'to': 'mystery', 'label': '规则'}]})
        self.assertIn('links the setting pack already has', str(c.exception))

    def test_an_entity_cannot_take_the_id_of_a_node_of_the_pack(self):
        self.write('review.json', {})
        self.write(os.path.join('setting', 'merged.json'), {'nodes': []})
        pk = pack()
        pk['entities'].append({'id': 'mage', 'name': '某人', 'aliases': [], 'kind': 'person'})
        with self.assertRaises(SystemExit) as c:
            setting.golden_setting(self.proj, pk)
        self.assertIn('ids are fixed', str(c.exception))

    def place(self, review, extra_nodes=(), extra_links=()):
        b = base()
        pool = {'basis': b['basis'], 'setting_pack': dict(REF),
                'nodes': [{**n, 'origin': 'base', 'owner_ids': []} for n in b['nodes']] + list(extra_nodes),
                'links': [{**l, 'origin': 'base'} for l in b['links']] + list(extra_links), 'styles': {}}
        self.write(os.path.join('setting', 'pool.json'), pool)
        self.write('review.json', review)
        return setting.place(self.proj, pack())

    def test_the_story_part_holds_only_what_is_the_storys(self):
        fight = {'id': 'fight-e1', 'kind': 'fight', 'name': '一战', 'gist': 'g', 'text': 't', 'who': ['ann', 'bo'], 'event_id': 'e1', 'origin': 'fight'}
        own = {'id': 'ann-rune', 'kind': 'ability', 'name': '安的卢恩', 'gist': 'g', 'text': 't', 'parts': [P()], 'origin': 'people', 'owner_ids': ['ann']}
        case = {'id': 'case-1', 'kind': 'precedent', 'name': '卢恩被读出', 'gist': 'g', 'text': 't', 'origin': 'setting', 'owner_ids': []}
        g = self.place({'knowers': {'rune': {'limits': ['bo', 'ann']}}}, [fight, own, case],
                       [{'from': 'ann', 'to': 'mage', 'label': '是', 'origin': 'people'}, {'from': 'ann', 'to': 'ann-rune', 'label': '能力', 'origin': 'people'},
                        {'from': 'ann-rune', 'to': 'rune', 'label': '属于', 'origin': 'setting'}, {'from': 'case-1', 'to': 'rune', 'label': '一例', 'origin': 'setting'},
                        {'from': 'case-1', 'to': 'ann-rune', 'label': '一例', 'origin': 'setting'}])
        self.assertEqual([n['id'] for n in g['nodes']], ['fight-e1', 'case-1'])     # none of the pack's nodes
        # nor its links: the story's precedent is a case of a node of the pack and of a person's own ability
        self.assertEqual(g['links'], [{'from': 'case-1', 'to': 'rune', 'label': '一例'}, {'from': 'case-1', 'to': 'ann-rune', 'label': '一例'}])
        self.assertEqual(g['basis'], '')
        self.assertEqual(g['setting_pack'], REF)
        self.assertEqual(g['knowers'], [{'node': 'rune', 'part': 'limits', 'knower_ids': ['ann', 'bo']}])
        self.assertEqual(g['entities']['ann']['setting'], [{'node': 'mage', 'label': '是'}])
        self.assertEqual(g['entities']['ann']['abilities'][0]['links'], [{'to': 'rune', 'label': '属于'}])
        # in the pack: the story's part, naming the setting pack it still lacks
        pk = pack()
        setting.attach(pk, g, 's')
        self.assertEqual(pk['setting_pack'], {**REF, 'included': False})
        self.assertEqual(sorted(pk['setting']), ['knowers', 'links', 'nodes'])
        self.assertEqual(setting.problems(pk, {**g, 'styles': {'ann': [], 'bo': []}, 'entities': {**g['entities'], 'bo': {'setting': [{'node': 'mage', 'label': '是'}]}}}, base()), [])

    def test_a_node_of_the_pack_is_never_placed_here_and_knowers_are_of_its_secrets(self):
        with self.assertRaises(SystemExit) as c:
            self.place({'placement': {'rune': {'owner': 'ann'}}})
        self.assertIn('a node of the setting pack is not placed here', str(c.exception))
        with self.assertRaises(SystemExit) as c:
            self.place({'knowers': {'rune': {'effect': ['ann']}, 'mage': {'': ['ann']}, 'nothing': {'': ['ann']}, 'rune ': {}}})
        self.assertIn('knowers rune.effect: the setting pack does not keep it secret', str(c.exception))
        self.assertIn('knowers mage: the setting pack does not keep it secret', str(c.exception))
        self.assertIn('knowers nothing: not a node of the setting pack', str(c.exception))
        with self.assertRaises(SystemExit) as c:
            self.place({'knowers': {'rune': {'limits': ['nobody']}}})
        self.assertIn("['nobody']", str(c.exception))

    def test_a_node_merged_into_one_of_the_packs_brings_no_link_the_pack_has(self):
        dup = {'id': 'magus', 'kind': 'concept', 'name': '魔术使', 'gist': 'g', 'text': 't', 'origin': 'setting', 'owner_ids': []}
        g = self.place({'placement': {'magus': {'merge': 'mage'}}}, [dup],
                       [{'from': 'magus', 'to': 'mystery', 'label': '规则', 'origin': 'setting'}, {'from': 'magus', 'to': 'rune', 'label': '会用', 'origin': 'setting'}])
        self.assertEqual(g['nodes'], [])
        self.assertEqual(g['links'], [{'from': 'mage', 'to': 'rune', 'label': '会用'}])

    def test_pool_and_project_must_agree_on_the_setting_pack(self):
        self.proj.data = {}
        with self.assertRaises(SystemExit) as c:
            self.place({})
        self.assertIn('run --part golden again', str(c.exception))


class SettingProjectTest(unittest.TestCase):
    def test_the_pack_of_a_setting_project_has_nothing_in_it_but_its_sources(self):
        proj = Proj('.', {'kind': 'setting', 'pack': {'pack_id': 'world-setting', 'pack_version': '1.2.0', 'title': '世界设定'},
                          'sources': [{'id': 'w', 'title': 't', 'locator': 'l', 'kind': 'editorial', 'notes': 'n'}]})
        self.assertTrue(setting.is_setting_project(proj))
        pk = settingpack.skeleton(proj)
        self.assertEqual((pk['pack_id'], pk['pack_version'], pk['entities'], pk['events'], pk['arcs']), ('world-setting', '1.2.0', [], [], []))
        self.assertEqual([s['id'] for s in pk['sources']], ['w'])
        self.assertTrue(pk['predicates'])
        # the verified setting goes in whole: its basis, nodes and links
        g = {'basis': 'b', 'nodes': [{'id': 'mage', 'kind': 'concept', 'name': '魔术师', 'gist': 'g', 'text': 't'}], 'links': []}
        setting.attach(pk, g, 'w')
        self.assertEqual(pk['setting']['basis'], 'b')
        self.assertEqual(pk['setting']['nodes'][0]['source_refs'], ['w'])
        self.assertNotIn('setting_pack', pk)
        with self.assertRaises(SystemExit):
            settingpack.skeleton(Proj('.', {'kind': 'setting', 'pack': {}}))

    def test_paths(self):
        proj = Proj('w', {'pack': {'pack_id': 'tale'}})
        self.assertTrue(settingpack.pack_path(proj).endswith(os.path.join('out', 'tale.canon.json')))
        self.assertTrue(settingpack.story_path(proj).endswith(os.path.join('out', 'tale.story.json')))


if __name__ == '__main__':
    unittest.main()
