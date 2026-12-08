# Leaflight Reader · Android 平板阅读预览

当前版本 **0.3.0-preview.13**（versionCode 19）。安卓端的阅读、连载创作与共享书池仍是独立客户端，使用独立的应用标识、用户数据、构建目录和签名。安卓版和 Mac 的数据及构建相互独立。全屏阅读隐藏阅读页眉、底栏，以及系统状态栏和导航栏；进入后正文上不常驻按钮。

当前界面素材按应用显示语言分别提供：[中文操作指南](../docs/user-guide.zh-CN.md) · [English guide](../docs/user-guide.en.md) · [日本語ガイド](../docs/user-guide.ja.md)。

![中文 Android 界面与真实翻页动图](../docs/assets/current/zh/android-tour.gif)

以上既有总览素材为 preview.12 APK 的专用模拟器实拍，采用中文界面与合成作品。三语素材的来源与复拍见 [视觉素材说明](../docs/visual-assets.md)。

## 阅读笔记与 PDF 导出

本轮发行版为 **0.3.0-preview.13**（versionCode 19），输出 `build/Leaflight-Reader-0.3.0-preview.13-debug.apk`；从已验收 local.1 升级，旧公开版本保持不变。沿用原应用 ID 与签名，可覆盖已安装预览版并保留数据，安装前建议导出备份，不要卸载。

已补齐高光备注、词汇与句子收藏、整书／章节笔记、筛选搜索与原文定位，以及阅读／笔记两种 PDF。长按正文后底部显示选文工具条；「本书笔记」在阅读顶栏和全屏临时控制条中均可进入。编辑适配软键盘，系统返回先关闭编辑／笔记，再退出全屏。

「目录与书签 → PDF」导出全书阅读或笔记文档；从本书笔记导出时采用当前筛选及分组。Android 打开系统打印界面，请选择「另存为 PDF」后保存。打开打印窗口不代表文件已保存，取消不会删除正文或笔记。支持振假名独立选项，打印窗口使用单独、无联网和无脚本的 WebView，不改变当前阅读布局。

笔记跟随阅读备份，导入桌面 JSON 时会保留已保存的批注。旧书没有批注字段时可补入桌面批注；已有 Android 批注（包括明确删除后的空列表）保持本机版本，重复导入不会覆盖或复活旧笔记。不会自动合并双端修改。公共分享包剔除全部个人笔记。详见 [本地验收步骤与边界](../docs/android-notebook-local.md)。

## 多模型设置与日语注音

「生成故事 → AI 设置」支持 Google AI Studio、Vertex AI Express、DeepSeek 与 OpenAI 官方 API。各服务分别保存模型和 Android Keystore 加密的密钥；模型可手工填写。切换表单只改变未保存输入，保存后才用于新任务。留空保留当前服务原有密钥，移除只影响当前服务。旧版 Gemini 密钥和模型迁移到原来的来源，不复制给其他服务。密钥不进入任务记录、阅读备份或分享包。

「测试连接」使用当前未保存的服务、模型和新输入密钥（留空时读取该服务已保存密钥），调用一次很小的结构化请求，可能计费；测试不会保存设置。运行中的试读、短篇与连续章节固定启动时的服务、模型和密钥，修改或清除设置不改变它们。失败后主动重试使用当前已保存设置，不自动跨服务重试。

日语 N5–N1 生成要求所有汉字注音。若试读（含标题和简介）或章节（含章标题）仍有缺漏，最多自动追加一次注音请求；该调用可能增加费用，正文有效时即使补全失败也会保存并在消息盒子提示。英文及已完整注音的结果不追加调用。连载每章分别检查；停止或退出不会自动继续请求。

已有日语作品打开「目录与书签 → 日语注音 → 补全本章注音」。界面显示未覆盖汉字数量，每次手动操作只调用一次当前保存的模型；仅合并有效注音，不重写正文、摘要、连续性记忆、书签或阅读位置。若仍有缺漏，会保留正文并提示；读音正确性仍需人工判断。没有缺漏时不显示补全按钮。

APK：`build/Leaflight-Reader-0.3.0-preview.13-debug.apk`。沿用原有应用标识和调试签名，覆盖安装保留数据；不要先卸载。发行范围、验证和已知边界见 [preview.13 说明](../docs/releases/android-v0.3.0-preview.13.md)。本次 Android 与桌面分别发版；桌面为 0.14.0。

## 主题与纸面材质

十套主题现在使用桌面完整色板：基础色、第二／第三背景色、结构色与独立撞色。阅读正文、试读和书池试读使用与桌面相同的纸面渐变、细颗粒与横向纸纹；翻页快照保留材质，不会切回平底。主按钮、选中书签和封面按主题着色，设置中显示基底／结构／撞色三色预览。保持 Android 的触摸尺寸和移动布局；高对比度／减少透明度时移除装饰。

`0.3.0-preview.13`（versionCode 19）可直接覆盖 preview.12、preview.11、preview.10 和已验收的本地版。主题、阅读进度、书签及各服务密钥配置均保留。材质与验证记录见 [主题本地验收](../docs/android-theme-material-local.md)。

## 共享书池与长篇分享

在「共享书池」刷新目录及开篇试读，加入书架时才下载全文并验证 SHA-256，成功后离线可读。在作品「目录与书签 → 分享到共享书池」选择「分享包投稿」，用系统文件选择器保存 ZIP，再在打开的 GitHub 页面上传该 ZIP，等待上传完成后提交。收录结果回复在投稿下；取消保存不提交作品。消息盒子可查看分享包和借阅状态。

可导入 Mac / Android 导出的 ZIP 和单书 JSON；旧备份保持兼容。ZIP 25 MiB、解压 JSON 30 MiB、每书最多 100 章。[完整操作及限制](../docs/community-pool.md)。

## 在 Pad 上阅读

1. 从 [Android 预览 Release](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.13) 下载并安装 `Leaflight-Reader-0.3.0-preview.13-debug.apk`。这是开发签名的预览包，尚未上架应用商店。已安装更早的预览版时直接覆盖安装，先卸载会清掉本机书架。
2. 在 Mac 版的「系统设置 → 导出备份」导出 JSON，通过 USB 或你自己的文件传输方式复制到 Pad。
3. 在安卓版点击「导入 TXT / EPUB / 备份」，用系统文件选择器选中 JSON。只导入小说、章节、书签、阅读位置及本版支持的批注；不导入写作草稿、评审或 API Key。
4. 打开作品阅读。已导入内容完全离线可用，阅读无需联网。应用为 AI 生成与共享书池访问申请联网权限，不申请账户或全盘存储权限。

也可以点击「体验离线示例」，不用传书即可试读固定的三章英文示例。

## 功能

- 英文和日文正文、日语注音、目录与章节跳转。
- 分页和滚动阅读；分页支持屏幕左右轻滑翻页、长按拖动选取复制文字，以及前后按钮与外接方向键。
- 8 种翻页特效及关闭动画选项，尊重系统减少动态效果设置。
- 10 套主题、4 类系统字体、字号、行距和正文宽度。
- 全屏阅读：隐藏页眉、翻页条、状态栏和导航栏，正文上不放常驻按钮。轻点页面后，右上角短暂出现「消息」和「退出」，约三秒后收回；再点一次页面也可收回。系统返回键先退出全屏。从屏幕边缘滑出可短暂看到系统栏。中／英／日界面；横竖屏重排和重新打开时保留文字位置。
- 书签添加、取消和列表删除；旧的同位置重复记录在导入时合并。
- 本机保存与阅读备份导出；删除 Pad 上的作品不会修改 Mac。

**再次导入**：同 ID 作品保留 Pad 的进度与书签，仅追加正文前缀相同的新章节。较旧或正文冲突的副本跳过，不覆盖当前版本。新设备导入安卓版阅读备份时可恢复阅读设置。

0.3.0-preview.13 在 preview.12 基础上加入完整阅读笔记与两种 PDF 导出，保留四服务 API、日语注音补全、蔷薇默认主题及纸面材质；保持移动布局，不包含桌面写作评审与难度校准。

## 平台功能与发布对应

| 本次用户任务 | Mac / Windows 0.14.0 | Android 0.3.0-preview.13 |
| --- | --- | --- |
| 共享书池免 Key 借阅、GitHub 同步与脱敏分享 | 支持 | 支持 |
| 试读、大纲、修改原始要求后重新试读 | 支持 | 支持 |
| 单章／连续多章、逐章保存与消息盒子 | 支持 | 支持 |
| 停止、失败后手动补齐剩余章节 | 支持 | 支持 |
| 离线阅读、主题、字体、翻页、书签与进度 | 支持 | 支持 |
| 官方四服务 API、独立加密配置、未保存测试 | 支持 | 支持 |
| N5–N1 自动／已有章节手动注音补全 | 支持 | 支持 |
| 十主题纸纹、渐变、结构与撞色配色 | 支持 | 支持（移动布局） |
| 写作草稿、题库、AI 评审、选级对照等既有模块 | 支持 | 尚未移植 |
| 全屏阅读，隐藏菜单和系统栏 | 支持，并隐藏桌面菜单栏。正文上不常驻按钮；轻点后短暂显示消息与退出 | 支持。正文上不常驻按钮；轻点后短暂显示消息与退出 |

两端版本独立演进。本次同步的是多模型、注音和主题材质，不表示所有历史模块完全相同；数据暂不自动同步，Android 阅读备份也不能当作 Mac 全库备份。

## 边界与数据

- 支持英／日独立短篇和**章节连载**。点击「生成故事」，选择语言、难度、题材，填写自己的想法；「篇幅与更多选项」可设置每章篇幅与总章数（2–100）。连载先生成试读和大纲，在「生成消息 → 查看试读」确认后加入书架，再生成章节。
- 试读页的「修改要求，重新试读」返回最初的创作要求并保留输入；修改后生成新的试读与大纲，**不基于上次 AI 大纲做局部微调**。短篇仍可直接生成一篇完整故事。
- 作品的「目录与书签」中可选择「生成下一章」或「连续生成多章」；新建空作品也直接显示入口。可选章数或全部剩余章节，按顺序每章请求一次并立即保存，后续章节使用最新摘要和连续性记忆；生成期间可以继续阅读。
- 失败或停止会保留已完成章节，在「生成消息」点击「继续未完成章节」只补原定范围的剩余章节，不重复生成已保存内容。退出或系统结束进程后标记中断，不会自动发起付费请求。每章一次正文 API 调用，日语缺注音时最多再调用一次；已发出的请求仍可能计费；连续生成减少重复点击，不承诺缩短单章生成时间。
- 同一任务保留开始时的模型与密钥快照；密钥只在原生内存中短暂使用，不进入前端、任务记录或导出备份。阅读自动保存只更新进度和书签，避免覆盖后台新章节。
- 点击「生成故事 → AI 设置」填写所选服务的 API Key 和模型（Gemini AI Studio Key 可前往 [Google AI Studio (`https://aistudio.google.com/apikey`)](https://aistudio.google.com/apikey) 获取）；密钥使用 Android Keystore 加密存储，不包含在阅读备份中。联网生成可能产生 API 费用。生成时可以继续阅读，结果和失败显示在「生成消息」。系统结束进程时任务可能中断，不会自动重试；中断的请求仍可能产生费用。
- 两端没有自动同步；Android 阅读备份用于安卓版恢复，不能作为 Mac 全库备份导入。
- 支持 UTF-8 TXT 和未加密的常见 EPUB 文字章节导入；不保证保留排版、图片或复杂结构。单篇文件无法恢复原始书签、进度与生成设定；完整迁移应使用 JSON 备份。不支持 PDF 和加密 EPUB。
- JSON 备份上限 128 MiB；TXT/EPUB 单文件上限 50 MiB，EPUB 总展开量 128 MiB、文字资源 64 MiB，最多 20000 个文件条目。最多 500 本备份记录；本地导入作品每本最多 5000 章／分段、正文最多 3200 万字符，AI 连载与共享书池仍分别为 100 章。普通 HTML/XHTML 文档声明可读取，过长单章按段落或单词边界拆分。完整 Mac JSON 备份中的大纲、设定、摘要与连续性信息可供安卓版续写；早期安卓版导入时未保留这些信息，需重新导入一份完整 Mac 备份。TXT/EPUB 和旧独立短篇不具备连载大纲，只支持阅读。
- 数据在本应用的私有 WebView IndexedDB 中，不依赖 Mac 在线。卸载应用会丢失本机数据，先导出备份；外部 JSON 本身未加密。
- Android 10（API 29）及以上，需要较新的 Android System WebView。字体使用设备实际提供的字体，四种类别不等于额外捆绑四套字库。
- 此包使用本机调试签名；后续更换签名可能需要先备份，再重新安装。没有应用内自动更新；尚未完成实体 Pad 和最低 Android 版本实机验收。

## 构建

复用仓库锁定的 Vite / TypeScript，不向 Mac 项目添加 Android 运行依赖。原生壳仅使用 Android 平台 API，无第三方原生运行库。

需要 Node、JDK 21、Android SDK Platform 36 和 Build Tools 36.1.0。已有 SDK 通过 `ANDROID_SDK_ROOT` 指定；脚本不自动安装 SDK 或接受许可。

在仓库根目录执行：

```sh
npm ci
export JAVA_HOME=/path/to/jdk-21
export ANDROID_SDK_ROOT=/path/to/android-sdk
node android-reader/build.cjs
```

输出位于 `android-reader/build/`，包括 APK 与 SHA-256 校验文件。使用官方 `aapt2 → javac → d8 → zipalign → apksigner` 工具链；安装后无需任何开发工具。调试签名保存在 `android-reader/.local/`，已从 Git 排除。跨构建保留这份签名才能覆盖安装同一预览应用。

正式签名可通过 `READER_KEYSTORE`、`READER_KEY_ALIAS`、`READER_STORE_PASSWORD` 和 `READER_KEY_PASSWORD` 配置，密码以环境变量传给签名器。正式模式关闭 WebView 调试。不要把私钥或密码提交到 Git。

## 验证

```sh
node_modules/.bin/tsc --noEmit -p android-reader/tsconfig.json
node --test android-reader/tests/*.test.cjs
node_modules/.bin/vite build --config android-reader/vite.config.ts
node android-reader/tests/reader.browser.cjs
node android-reader/tests/pool.browser.cjs
# 专用模拟器（会清空该模拟器中的阅读器测试数据）
node android-reader/tests/pool.android.cjs
node android-reader/tests/generation.browser.cjs
node android-reader/tests/series.browser.cjs
node android-reader/tests/ai.browser.cjs
# 专用模拟器：旧包到新包覆盖升级，合成数据与受控模型响应
READER_UPGRADE_FROM=/path/to/preview.10-debug.apk node android-reader/tests/ai.android.cjs
npm test
```

浏览器测试使用隔离数据，覆盖真实 Mac 备份导入、恶意 HTML 转义、损坏备份不覆盖、再次导入、横竖屏／字体重排、翻页与书签、重启恢复、日语注音、主题和备份导出。`reader.browser.cjs` 另检查全屏阅读与拟真卷页过渡：页眉和底栏隐藏，控制是透明文字而不是白底胶囊；消息可打开，退出和返回都会恢复页眉，控制会自动收回，再点正文可以叫出，并调用 `setImmersive`。浏览器验证不能代替实际 APK、系统文件选择器或实体 Pad 测试。0.3.0-preview.10 没有在模拟器或实体设备上重跑系统栏验收。上述为自动化验证，具体 APK 的测试范围请以本次交付说明为准。

历次 APK 已在 Android 16 ARM64 专用平板模拟器验证覆盖升级、密钥库、系统文件导入／导出、滑动阅读、书签、横竖屏与同签名重装。生成请求使用模拟 Gemini 响应验证，未调用真实付费 API；具体范围见 [发布说明](../docs/releases/android-v0.3.0-preview.5.md)。实体 Pad 与 Android 10 最低版本尚未实机验证。

原生测试默认对当前 APK 执行安装与同签名重装；需要指定旧版升级来源时设置 `READER_UPGRADE_FROM=/path/to/previous-same-signed.apk`。重复原生验收需安装官方 Playwright Android 驱动（`node_modules/.bin/playwright install android`），准备名为 `LeaflightTablet` 的专用模拟器并启动 adb，再运行 `node android-reader/tests/reader.android.cjs`，随后运行 `node android-reader/tests/series.android.cjs` 验证连载流程。该测试会清空此专用模拟器中阅读器的测试数据，脚本拒绝在实体设备或其他名称的模拟器执行。

`node android-reader/tests/pool-live.android.cjs` 在上述专用模拟器中验证真实公开 GitHub 目录和原生全文下载，并与本地同版本归档逐章核对。先同步仓库目录，默认选择非内置作品；可用 `LEAFLIGHT_TEST_POOL_ID=<公开作品标识>` 指定。它仅移除模拟器中该作品和目录缓存，借阅后重启核对保存，不投稿、不调用模型。24 章长篇的实际投稿／借阅结果见 [发布说明](../docs/releases/android-v0.3.0-preview.5.md)。

## 官方技术依据

- [Android：加载应用内 Web 内容](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)——资源随 APK 打包，固定可信 HTTPS 来源；原生壳提供本地资源并阻止其他导航。
- [Android：Storage Access Framework](https://developer.android.com/training/data-storage/shared/documents-files)——用户选择具体文档导入／导出，无需全盘存储权限。
- [Android：AAPT2](https://developer.android.com/tools/aapt2) 与 [命令行构建及签名](https://developer.android.com/build/building-cmdline)——APK 打包、调试与发布签名的边界。

- [Gemini：文本生成](https://ai.google.dev/gemini-api/docs/text-generation)——使用用户密钥、模型与结构化 JSON。
- [Android Keystore](https://developer.android.com/privacy-and-security/keystore)——密钥材料由系统密钥库保护。

以上官方页面于 2026-10-28 核对。

- [DeepSeek Chat Completions](https://api-docs.deepseek.com/api/create-chat-completion/)
- [OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)

多模型接口于 2026-12-06 核对，Android preview.13 发行于 2026-12-07；模拟测试不等于真实账户联调。
