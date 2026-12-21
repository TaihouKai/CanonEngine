// The whole reference, in the order it is shown. GROUPS: the headings of the side list.
import { START } from './start.js';
import { LEDGER } from './ledger.js';
import { QUERIES } from './queries.js';
import { STEPS } from './steps.js';
import { RUNTIME } from './runtime.js';
import { MORE } from './more.js';
export { SAMPLE } from './sample.js';
export const GROUPS = [
  ['start', 'Start', '开始'], ['concepts', 'Concepts', '概念'], ['world', 'Defining a world', '定义世界'],
  ['ledger', 'The ledger', '账本'], ['query', 'Queries', '查询'], ['steps', 'Reasoning steps', '推理步骤'], ['runtime', 'A game on a history pack', '在历史包上运行游戏'], ['more', 'More', '其他'],
];
export const ITEMS = [...START, ...LEDGER, ...QUERIES, ...STEPS, ...RUNTIME, ...MORE];
