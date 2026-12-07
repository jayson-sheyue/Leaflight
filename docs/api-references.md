# API 与本地数据

桌面 0.13.0 新增 DeepSeek / OpenAI；Android 0.3.0-preview.10 保留现有 Gemini 接口，Web 预览不提供 AI 生成。平台范围和发布验证见文末及版本说明。

## 桌面端多模型配置

所有模型请求从 Electron 主进程直连官方 HTTPS 接口，不经过 Leaflight 中转服务器，不使用模型 SDK：

| 设置中的 AI 服务 | 接口 | 鉴权与结构化输出 |
| --- | --- | --- |
| Google AI Studio · Gemini API | `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | `x-goog-api-key`；JSON MIME + `responseSchema` |
| Vertex AI Express | `POST https://aiplatform.googleapis.com/v1beta1/publishers/google/models/{model}:generateContent` | `x-goog-api-key`；JSON MIME + `responseSchema` |
| DeepSeek | `POST https://api.deepseek.com/chat/completions` | Bearer；`response_format: json_object` + JSON Schema/示例提示 + 本地结构校验 |
| OpenAI | `POST https://api.openai.com/v1/chat/completions` | Bearer；`response_format: json_schema`、`strict: true` + 本地结构校验 |

在「系统设置 → AI 服务」选择密钥所属平台，填写 API Key 和模型 ID，点击「保存设置」。每个服务分别保留模型与加密密钥；选择当前服务后保存，才会改变新任务的默认配置。切换服务会保留本页各服务尚未保存的输入，保存仅提交当前服务；关闭设置后未保存的输入丢弃。支持手动输入模型 ID，也可通过输入框建议值或「恢复默认模型」选择初始值。建议值是接口配置示例，不代表当前账户可用，也不代表已经完成真实服务质量验收。初始值：Gemini `gemini-2.5-flash`、DeepSeek `deepseek-flash`、OpenAI `gpt-4.1-mini`。

「测试连接」使用当前表单（含未保存的 Key/模型）发起一次小型 JSON 生成，可能产生少量费用；不会保存配置或改变默认服务。成功仅证明当次认证、网络及基础 JSON 输出可用。空白、拒绝、截断、无效结构及网络/认证/余额/配额错误分别提示；不自动重试。输入变化后旧测试结果失效，晚到的结果不会给新配置标记成功。模型无权访问或不支持所需接口时，应手动更换模型。

首版只有官方地址，不接受自定义 Base URL、代理地址、Azure 专用部署或任意 OpenAI 兼容服务。不能根据 Key 前缀自动识别平台，也不会在失败时切换服务或模型。

## 请求、任务与凭据边界

- 试读规划、章节续写、连续多章、选级对照和写作评审使用所选服务。生成发送创作设定、故事设定、大纲、摘要、连续性记忆与近期正文；评审发送提交时的草稿、题目、材料与反馈语言。离线阅读、导入、导出与保存草稿不需要模型 Key。
- 请求使用非流式接口。Gemini/DeepSeek 继续采用故事与评审各自的采样温度，DeepSeek 显式关闭 thinking；OpenAI 不透传各模型支持范围不同的温度参数，并设置 `store: false`。正常请求输出预算为 16384 tokens，测试为 512；这些上限不保证返回指定长度。OpenAI 可选评审字段在严格 Schema 中用必填 nullable 表示，读取后还原为业务可选字段。
- 各服务返回值统一解析，沿用规划、大纲数量、章节记忆、日语注音、难度检查及评审原文摘录等业务验证；JSON 有效不代表小说质量、语言等级或科学事实正确。无效的故事/评审结构不归档，也不自动重试原生成。日语正文已有效、只缺注音时按下节规则补全。
- 连续多章按顺序每章调用一次，每章成功后立即归档。队列中的任务在提交时固定服务、模型与密钥；修改、替换或清除配置只影响新任务。同一次批量任务不会混用新旧 Key。消息盒子显示提交时的服务/模型；最近一次成功生成显示实际返回的 token 用量，不估算账单。
- 正文生成失败时停止后续章节，不自动重试；手动重试/继续使用当前已保存的配置，操作旁明确显示服务、模型与可能再次计费。仅补原定范围内尚未保存的章节。停止等待、断网或退出不能保证服务端请求停止，仍可能计费；重启不自动续跑。
- API Key 经 Electron `safeStorage` 加密后保存在本机 SQLite，macOS 加密密钥由系统 Keychain 保护；安全存储不可用时不退回明文存储。界面仅获得已配置状态，刚输入的 Key 在保存后改为掩码。Key 不进入 URL、任务/评审记录、备份、书池、源码或日志。作品数据库本身不是全库加密。
- 首次升级按旧配置的实际服务来源迁移原有密文和模型，只归属原服务；其他服务初始未配置。GitHub 投稿 Token 独立保留，不随模型 Key 清除。

## 日语全量注音（桌面 0.13.0）

N1–N5 的试读与章节统一要求全部汉字提供读音，不再随等级提高而减少注音。试读覆盖书名、简介与试读正文；章节覆盖章名与正文；难度对照覆盖两个版本的正文。读音仍由模型提供，覆盖完整不代表每个读音一定正确，尤其专名与多音词仍需结合上下文判断。

每次生成后用与阅读器相同的最长优先匹配检查覆盖率（包括重复词、送假名、数字量词与汉字迭代号）。完整时不追加请求。存在缺失时，每篇试读、每章或每组难度对照最多追加一次同服务/模型的注音请求；两个对照版本合并在一次请求中。额外调用只返回读音数据，不改写正文、大纲或连续性记忆；可能增加输入/输出 token 费用，提交前界面会明确说明。成功返回的额外用量计入最近一次生成用量。

补全失败、超时或仍有缺失时，保留有效正文与已有读音，在消息盒子和阅读器提示。不会无限补全、重新生成故事或悄悄切换服务。已归档的篇章在阅读器目录下提供「补全当前篇章注音」，使用当前已保存的模型发起一次请求，缺失检测为零则不请求。旧作品不在升级时自动联网补全。修补只更新读音，保持正文、连续性、书签与阅读进度；原文变化或作品删除时拒绝过期写入。关闭或取消尚未完成的请求仍不能保证服务端停止计费。

本轮单元测试 96/96、Android 既有单元测试 11/11 和构建通过；新增注音桌面回归通过。测试首次将中文界面标签「第／章／字」计入日语汉字覆盖，已限定为生成的标题与正文，排除界面标签后通过。

测试：`node --test tests/furigana.test.cjs`、`LEAFLIGHT_TEST_MOCK_KEYCHAIN=1 node tests/furigana.desktop.cjs`。覆盖全等级提示词与漏注音警告、重叠词条误判、额外调用次数、失败保留正文、已有篇章修补、导出、取消与重启；桌面 API 使用受控响应，本轮未使用真实密钥执行补全。此前用户反馈 DeepSeek 基础调用管道已可用。

## UI 层次与配色（桌面 0.13.0）

当前开发版保留 Antigravity 后续调整的编辑部风格：几何色块画布、辅助面板、实色阅读纸面与卡片形成层次，使用细边框与小圆角。主操作使用独立焦点色，次按钮使用柔和填充，书卡分享／删除与阅读辅助工具使用轻量样式。阅读顶栏保留原操作入口，将辅助操作与「Aa 排版／放大阅读区」分组，窄窗口隐藏辅助按钮文字但保留图标、完整名称与提示。

消息盒子为 100% 不透明的浮层抽屉，背后使用轻遮罩，打开时不改变正文／目录／写作面板的宽度。任务卡分为类型与状态、标题、单行模型与时间、阶段与真实章节进度、错误提示、操作和折叠历史。重试费用说明为按钮行上方独立的 11px 文本，按钮允许换行。后台消息刷新时保留历史展开状态、焦点和滚动位置。

保留全部 10 个主题 ID；当前色板包含多段基底色（bg／bg2／bg3）、结构色（accent）与焦点色（pop／popInk），主题选项显示配色色点。阅读与写作纸面使用不透明底色叠加局部渐变和纸纹。新增 `tests/ui-hierarchy.desktop.cjs` 检查三语、1360／1120／960 窗口、按钮尺寸、抽屉不挤压正文、进度可访问属性、刷新保留与部分结果导航，并纳入 `npm run test:desktop`。测试截图只含临时合成数据，保存在被 Git 忽略的 `artifacts/`。

对比度验收：10 套主题的阅读正文均达到 7:1；书架、悬停、设置、创作、排版、写作与消息盒子共 6,358 项可见文字／字段检查均达到 4.5:1，包含透明度与渐变停靠色。已检查浅色书架／阅读页、深色写作页和消息抽屉截图。

2026-12-06 上一轮 UI 层次升级验收（Antigravity 后续改动前）：`npm test` 96/96、`npm run test:desktop` 全部 25 项及其 TypeScript／Vite 构建通过；`tests/ai.browser.cjs` 网页边界回归与脱敏检查也通过。测试使用临时数据与受控模型响应，未调用真实付费 API；未进行推送、发版或已安装应用替换。

### 纸面纹理接续验收（2026-12-06）

接续 Antigravity 未完成的桌面验证，保留其纸面修复：SVG 使用保留灰阶变化的颗粒与成对明暗横纹；阅读／写作纸面按 85% 主题基底和 15% surface 混色，保留可辨的局部渐变。高对比或减少透明度模式移除装饰纹理与渐变。

新增 `tests/paper-material.desktop.cjs` 并纳入 `npm run test:desktop`：在十套主题分别测量阅读区和写作稿纸的真实渲染像素，对比关闭纹理前后的空间变化，检查渐变色差，并用正常文字颜色与纸面像素计算对比度。采样暂时隐藏文字并避开边框、滚动条，随后恢复原样；不是只读取 CSS backgroundColor。当前窗口实测最低阅读对比度为 8.92:1、写作为 9.04:1；该数字不代表所有窗口、缩放与显示设备的全局下界。浅／深色截图与数据保存在 `artifacts/paper/`，不含真实用户作品或凭据。

本轮构建与 96/96 单元测试通过；受影响的 9 项桌面检查（视觉材质、全主题文字对比度、纸面像素、阅读更新、英日翻页像素衔接、面板放大、写作、消息层次、主题设置）均通过。全窗口测试的工具栏底色从旧固定色值改为跟随当前 paper 色板，仍检查不透明表面、圆角、焦点、选区和恢复行为。首次像素检查将亮色滚动条误算为纸面，采样改为纸面内缩 16px 后通过；失败证据留在本地日志。该轮没有重新执行其余不受影响的全量桌面用例，未进行安装包或 Windows 实机验收。

## Android 与 Web

Android 本轮没有新增服务商。继续通过原生 HTTPS 访问上表两个 Gemini 接口，使用 Android Keystore 加密密钥；生成开始时在原生内存保留密钥快照。前端与备份不接触密钥。Android 的试读、逐章请求同样支持停止及手动补齐，进程退出后不会自动恢复。密钥前缀不决定来源，Vertex Express 使用 `v1beta1`。两端作品进度不自动同步，功能范围见 [Android 说明](../android-reader/README.md)。

Web 预览只提供本地阅读与演示，不新增模型密钥采集或浏览器直连。

## 官方接口参考

多模型接口于 2026-12-06 核对。文档核对与模拟回归不能替代真实账户联调：

- [OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)
- [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [OpenAI GPT-4.1 mini 能力](https://developers.openai.com/api/docs/models/gpt-4.1-mini)
- [DeepSeek Chat Completions](https://api-docs.deepseek.com/api/create-chat-completion/)
- [DeepSeek JSON Output](https://api-docs.deepseek.com/guides/json_mode/)
- [Gemini generateContent](https://ai.google.dev/api/generate-content)
- [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)
- [Gemini 标准密钥与授权密钥](https://aistudio.google.com/docs/api-key)
- [Express mode REST](https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/express-mode/api-reference)
- [Electron safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage)

## 本地验收

```sh
npm test
npm run build
LEAFLIGHT_TEST_MOCK_KEYCHAIN=1 node tests/ai.desktop.cjs
node tests/ai.browser.cjs
```

桌面测试启动真实 Electron 窗口，但模型响应受控模拟，数据与测试凭据放在临时目录；`LEAFLIGHT_TEST_MOCK_KEYCHAIN` 仅供现有测试辅助模块使用，不加入应用启动配置。覆盖旧配置迁移、服务隔离、保存/清除/重启、未保存配置测试、晚到结果失效、英日生成与评审、批量快照、取消/重试、备份脱敏，以及三语/窄窗口/浅深主题。

2026-12-06 本地验证：桌面单元测试 88/88、Android 既有单元测试 11/11、TypeScript/Vite 构建通过；新增多模型 Electron 流程和网页密钥清理回归通过。另独立运行了后台生成、连续多章、写作/题库、科学、创作向导、删除、主题、对比度、书池和 Gemini 来源回归。接口响应均为受控模拟。

最后一轮将 Electron 与无头浏览器并行运行时，曾出现一次测试输入少一个字符；随后也在串行回归中出现过；增加每步填写完成后的即时值断言和输入事件长度诊断后通过。原因尚未确证，不能据此认定并行窗口就是根因；失败记录保留，当前建议 UI 验收串行执行。

此前桌面全量检查曾在 `tests/page-swipe.desktop.cjs` 的系统剪贴板断言失败，未修改的基准提交 `3b4e6ec` 也能复现。本轮将程序化 `execCommand('copy')` 改为窗口前台的真实 Cmd+C／Ctrl+C 按键，保持系统剪贴板与所选文字完全相等的断言，该回归现已通过。翻页快照的纸色期望同步为本轮指定的 `#F4F1EA`；冒烟测试补齐日语读音模拟数据，标题断言读取 ruby 正文而不混入读音。未修改翻页实现，也未跳过或放宽交互断言。

发布前真实 API 验收方式：从源码运行 `npm run start:preview`（独立书架与凭据，系统应用数据目录下的 `Leaflight Local Preview`；窗口标明本地验收版，不触及已安装版本数据），分别配置自己的官方 Key，完成「测试连接 → 故事试读 → 保存 → 续写 → 写作评审」。真实调用可能计费；目前没有执行真实账户联调，也未验证 Windows 实机或安装包升级。这段记录对应发布前的独立验收阶段；本次发布和安装状态另见版本说明。

## 安装与更新边界

当前提供 Apple Silicon macOS DMG，采用手动下载安装；没有应用内检查更新、更新清单或 OTA 安装功能。当前 Mac 版本使用通过严格校验的 ad-hoc 整包签名，未取得 Developer ID 和 Apple 公证；Gatekeeper 默认评估仍可能拒绝，SHA-256 文件只能核对下载完整性。安装与报错处理见 [macOS 说明](macos-installation.md)。安全自动更新与干净系统安装仍是未完成的分发条件，不能将本次发布理解为 OTA 已验证。

升级前建议在系统设置导出备份，等待后台任务完成，退出后替换应用。用户数据目录为 `~/Library/Application Support/novel-reading/`，不在应用包内。备份不包含 API Key；迁移到其他电脑时需重新配置。

## GitHub 共享书池（Mac / Android）

目录 `community-pool/index.json` version 2 只含元数据、试读、相对路径、SHA-256 和字节数；正文在借阅时从固定仓库的 raw HTTPS 路径下载并验证。用户通过浏览器上传 ZIP 附件到公开 Issue，Actions 下载、解压校验、归档后通过 Issue Comments REST 接口回复结果。客户端不包含公共 PAT 或上传凭据；Mac 可选短篇直传继续使用 `X-GitHub-Api-Version: 2022-11-28`。旧版正文 JSON 投稿仍兼容。

详情见 [共享书池格式与限制](community-pool.md)。官方依据：[附件支持与大小](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)、[Issue 评论接口](https://docs.github.com/en/rest/issues/comments)。2026-11-04 核对。

## 0.13.0 发布范围

桌面 0.13.0 汇总多模型官方 API、日语按需注音补全及已验收 UI／纸面材质。Mac 与 Windows 使用相同功能源码，Web 只同步阅读与视觉更新，不采集新模型密钥。Android 0.3.0-preview.10（versionCode 13）只同步共享主题色板与共享翻页背景变量兼容，保持 Gemini 与既有移动布局；未新增桌面多模型或注音修补接口。之前标为本地开发、未推送的记录是发布前验收历史；本次发布证据见 [v0.13.0](releases/v0.13.0.md)。


## Android preview.11 发布范围

Android `0.3.0-preview.11` 对齐桌面官方四服务配置与日语注音契约：Keystore 独立加密密钥和模型、未保存连接测试、任务快照与当前配置重试、按需一次自动注音和已有章节手动补全。另同步十主题完整色板、纸面纹理和渐变，保留 Android 布局。桌面版仍为 0.13.0；旧的 preview.10 范围与“仅本地”记录是历史阶段。实际发行、升级验证、校验值与未覆盖项见 [preview.11](releases/android-v0.3.0-preview.11.md)。
