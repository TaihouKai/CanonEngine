<p align="center"><img src="assets/logo.svg" width="96" alt="CanonEngine"></p>

<h1 align="center">CanonEngine</h1>

<p align="center"><b>AI 执笔故事，CanonEngine 执掌世界。</b></p>

<p align="center">
<a href="https://taihoukai.github.io/CanonEngine/">网站</a> ·
<a href="https://taihoukai.github.io/CanonEngine/play/">试玩</a> ·
<a href="https://taihoukai.github.io/CanonEngine/technology/">技术</a> ·
<a href="https://taihoukai.github.io/CanonEngine/docs/">文档</a> ·
<a href="https://taihoukai.github.io/CanonEngine/api/">内核 API</a> ·
<a href="README.md">English</a>
</p>

CanonEngine 是一个**叙事世界引擎**。语言模型很会讲故事，却管不住一个世界。在 CanonEngine 里，世界归程序管：发生过什么、什么是真的、谁知道什么、还有什么没到来。它不只是一份记忆：模型动笔之前先读世界；写出来的东西世界不允许，就退回重写；故事里时间过去了，该发生的事不管有没有人写，都会发生。

它可以是浏览器里的一个网页，可以是 SillyTavern 的一个扩展，也可以是你自己程序里的一个库。

## 为什么需要它

长篇 AI 角色扮演总是崩在同样的几处，而且没有一处是模型文笔的问题：

| 让讲故事的人兼管世界 | 世界有人保管之后 |
| --- | --- |
| 玩到三百回合，没人记得你做过什么。 | 每件事都是一条记录，带着时间、起因和在场的人；按谁在场、什么导致了现在来找回。 |
| 秘密只告诉了一个人，很快人人都像早就知道。 | 什么是真的，和每个人知道什么，是分开记的。 |
| 军师说话像天才，出的主意像傻子。 | 会思考的人物，在回复动笔之前就根据自己知道的事把这一步想好了。 |
| 你离开了一个月，什么都没动。 | 故事时间过去了，这段时间里到期的事就会有个结果。 |
| 世界观的规则前后不一。 | 设定是一张图；场景碰到了哪些，就找出来交给叙述者。 |
| 回复替你的角色做了决定。 | 草稿先私下写好；它让你的角色做的事，在你自己的话里找不到依据，就退回重写。 |
| 你改了一条旧消息，故事却当没改过。 | 对话是源头。随便改，世界从对话重建。 |

这不是更好的提示词，不是记忆插件，也不是世界书。它是一种分工：**世界的状态归程序；需要理解语言的事归模型，一次只问一件，回答先过检查才算数。**[它是怎么做到的](https://taihoukai.github.io/CanonEngine/technology/)

## 原作：故事可以改写，锚点不会动

CanonEngine 最初是为了“在一个已有的故事里玩”而做的，这也仍是只有它在做的事。载入一部作品的历史，从其中任何一天走进去。作者标为 **HARD** 的事件照样发生，走哪条路由你的选择决定；你写的行动只是尝试，「我把他捅死了」也是尝试，「天晴了」不会因为你写了就成真；想杀掉 HARD 事件还需要的人，世界会当场用一个场景里说得通的原因挡下来（除非你打开上帝模式）；**SOFT** 事件没人改变就照原样发生；**FREE** 事件一碰就让位。你这局游戏自己的历史（**ACTUAL**）才是世界的计算依据。[原作时间线与收束](https://taihoukai.github.io/CanonEngine/technology/canon-and-convergence/)

这些都不是必需的。同一个引擎也能运行一个完全没有历史的原创世界。

## 三种用法

| | 适合 | 从这里开始 |
| --- | --- | --- |
| **试玩** | 今晚就想进到一个故事里，什么都不想装。 | [CanonEngine Play](https://taihoukai.github.io/CanonEngine/play/)：选一个世界，带上任意 OpenAI 兼容模型的密钥。密钥和存档都只在你的浏览器里。 |
| **接入** | 已经在用 SillyTavern，但长篇一玩就散。 | [中文玩家指南](docs/USER_GUIDE_ZH.md) · [SillyTavern 手册（英文，最完整）](docs/SILLYTAVERN.md) |
| **开发** | 你在做自己的游戏、跑团工具或叙事应用。 | [内核 API](https://taihoukai.github.io/CanonEngine/api/) · [该接入哪一层](https://taihoukai.github.io/CanonEngine/technology/hosts-and-integration/) |

### 快速开始：SillyTavern

*扩展 → 安装扩展*，填入本仓库的地址，分支填 **`release`**。刷新后打开 **Canon Engine** 抽屉，按[中文玩家指南](docs/USER_GUIDE_ZH.md)完成首次设置。需要 SillyTavern 1.19 以上；不支持群聊。

### 快速开始：内核

一个文件，没有依赖，全是纯函数。数据你自己存，模型你自己调。

```js
import { createWorld, reduce, query } from './dist/canon-kernel.mjs';

const world = createWorld({
  id: 'ford',
  entities: [{ id: 'lin', name: '林渡', kind: 'person' }, { id: 'man', name: '小满', kind: 'person' }, { id: 'wei', name: '魏校尉', kind: 'person' }],
});
const ledger = [
  { type: 'event', at: 1080, id: 'rescue', title: '林渡把小满从河里救起', actors: ['lin'], affected: ['man'], knownTo: ['man'] },
];
const s = reduce(world, ledger);
query.knowsOf(s, 'man', 'rescue');   // true
query.knowsOf(s, 'wei', 'rescue');   // false
```

一个完整的小宿主（两个玩家角色，没有历史包）：`node examples/minimal-host/story.mjs`。游戏也可以是宿主：[首页](https://taihoukai.github.io/CanonEngine/#game)上有一个 2D 小镇，镇上的人写好的台词，只说 `query.check` 认定他们知道的事（[ford-game.js](site/js/ford-game.js)，只用内核）。也可以对他们说任何话：模型只凭内核认定这个人知道的事替他回答（`deliberate`），这段对话要经过 `read` 和 `foresee` 才进账本（[ford-free.js](site/js/ford-free.js)）。默认放录下的真实运行，也可以填自己的 key 实时玩。

## 里面有什么

| 层 | 是什么 | 在哪里 |
| --- | --- | --- |
| **内核** | 世界和它的推理：条目、由条目归并出的状态、查询，以及推理步骤（每个步骤是围绕一次模型调用的两个函数，调用由你来做）。不知道原作、玩家、聊天，也不知道宿主。 | `src/core/kernel`，构建为 `dist/canon-kernel.mjs` |
| **运行时** | 在一个带有原作故事的世界上进行的一局游戏，任何程序都可以驱动：历史包和原作时间线、收束、回合流程（私下起草、审核、确定性关卡、修复）、会结算沿途事件的时间、世界中的玩家、对抗、不用模型的人物日程、人们约好以后要做的事；程序自己模拟的东西仍归程序管。 | `src/core`，构建为 `dist/canon-runtime.mjs` |
| **宿主** | 驱动它的程序。**目前有：SillyTavern、CanonEngine Play，以及一个没有界面的示例（`examples/runtime-host`）。** | `src/hosts`、`examples` |

引入内核并不会得到回合流程或原作时间线；那些属于运行时（`createGame`，见同一份[参考手册](https://taihoukai.github.io/CanonEngine/api/#runtime)），内核就在它里面。某一层越过了另一层，构建检查就会失败。

## 代价，以及它不承诺什么

- 一个受管的回合**大约调用模型四到八次**（回复被退回时更多），回复整段到达，**不是流式的**。叙述和分析都用又快又便宜的模型时实测：每回合 45–60 秒，约 6 美分。
- 引擎会给叙述者的提示词增加 3–20k token 的上下文；大的世界需要 64k 的上下文。
- 代码检查限制了模型出错的范围：条目必须有真实的引文、有效的 id 和自洽的状态。**但它们不能让模型对文字的理解变得确定。**看上去合理的误读会通过；每条记录你都看得到，也改得了。
- 测试主要是在少数几个快速模型和中文世界上做的。别的服务商和语言应该能用，但没有实测。
- 内核的接口有版本、有契约测试，但还没到 1.0。

更多：[成本、延迟，以及会出什么错](https://taihoukai.github.io/CanonEngine/technology/cost-and-reliability/)。

## 去哪里找什么

| | |
| --- | --- |
| **了解它** | [技术专题](https://taihoukai.github.io/CanonEngine/technology/)：内核、历史与状态、时间与检索、认知与头脑、设定图、程序与模型、回合流程、编辑与恢复、原作与收束、宿主、成本。 |
| **使用它** | [文档中心](https://taihoukai.github.io/CanonEngine/docs/) · [中文玩家指南](docs/USER_GUIDE_ZH.md) · [SillyTavern 手册](docs/SILLYTAVERN.md) · [兼容性](COMPATIBILITY.md) |
| **在它上面开发** | [内核 API 参考](https://taihoukai.github.io/CanonEngine/api/)（示例可直接运行） · [开发说明](docs/DEVELOPING.md) · [通用引擎设计](docs/GENERAL_ENGINE_DESIGN_ZH.md) · [架构](docs/ARCHITECTURE.md) |
| **做一个世界** | [历史包编写指南](docs/HISTORY_PACK_AUTHORING_GUIDE.md) · [canon-pack-builder](tools/pack-builder/README.md) · [示例历史包](examples/README.md) |
| **跟进** | [更新记录](CHANGELOG.md) · [测试报告](docs/TEST_REPORT.md) |

## 示例世界与权利

`examples/` 里是两部现成作品的编年史和设定图，由 canon-pack-builder 根据社区维基和游戏数据生成，再经人工更正。它们是爱好者制作的衍生数据，遵循各自来源的条款（注明处为 CC BY-NC-SA 3.0）；CanonEngine 与它们描述的作品没有关联。见 [examples/README.md](examples/README.md)。

## 许可证

CanonEngine 以 [MIT 许可证](LICENSE)开源。现成作品的示例历史包和随站点附带的字体不在其内：见 [NOTICE.md](NOTICE.md) 和 [examples/LICENSE.md](examples/LICENSE.md)。
