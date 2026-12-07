# Android 多模型与日语注音 · 第一轮本地验收

后续已获授权发布 Android `0.3.0-preview.11`；当前发行状态见 [发布说明](releases/android-v0.3.0-preview.11.md)。本页保留本地验收阶段的包身份和测试历史。

后续 `0.3.0-preview.11-local.2` 继续包含本页功能，并补齐桌面式主题材质；最新 APK 与验证见 [主题本地验收](android-theme-material-local.md)。本页保留第一轮 APK 的身份与测试记录。

2026-12-06，基于 `ce0288aad255ea3dd37d9f133d6337c2bd85cb5c` 的未提交本地工作树。未推送源码、未打标签、未创建或修改 Release；本机桌面 0.13.0 未替换。公开 Android 下载仍为 preview.10。

验收包：`android-reader/build/Leaflight-Reader-0.3.0-preview.11-local.1-debug.apk`，versionCode 14，应用标识 `local.leaflight.reader`，Android 10+（API 29），target 36。沿用 preview.10 的调试签名；同签名覆盖安装保留数据，先卸载会清除数据。安装前请导出阅读备份。

- SHA-256：`a99a53fe32f12597ad57485105c362aa63f32b6b5494b923e848f541f5c7d4b3`
- 签名证书 SHA-256：`f33e269d9dfbd1b017bd56d4088fb2d56bd9e3657db81a329008b7f73fb96224`（与公开 preview.10 一致）
- 本地构建身份：`android-reader/build/local-acceptance-manifest.json`。实际 APK 内的网页资源与当前生产构建逐文件一致。

## 操作验收

1. 覆盖安装后进入「生成故事 → AI 设置」，分别选 Google AI Studio、Vertex AI Express、DeepSeek 或 OpenAI。填写自己的密钥与模型；测试连接只使用当前表单，不保存设置，可能计费。保存后新任务才使用新设置。密钥输入框不会回显已保存密钥，清除只影响当前服务。
2. 用 DeepSeek 或 OpenAI 生成英文和日文试读／短篇；连载创建后生成单章或连续多章。运行时切换设置，后续章节仍应使用启动时的服务、模型和密钥；主动重试使用当前保存设置。任务元信息显示服务与模型，API Key 不进入历史、备份或分享包。
3. 日语 N5–N1 都要求所有汉字注音。已有完整注音不增加请求；缺注音最多追加一次，试读检查标题／简介／试读，章节检查章标题／正文。失败或仍有缺漏时保留正文、有效注音并显示消息提示，不无限重试。批量界面单列正文请求次数与可能追加的注音费用。
4. 旧日语章节进入「目录与书签 → 日语注音 → 补全本章注音」。一次点击只请求一次当前保存模型，合并与原文匹配的有效注音；不接受模型改写的正文。确认正文、摘要、连续性记忆、书签与阅读位置保持。仍不完整时可以显式再次补全；完整时不显示补全按钮。

## 已执行验证

- Android 单元测试 18/18；桌面单元回归 96/96；原生 Java 网关编译与测试通过，Android TypeScript/Vite 与完整 APK 构建通过。
- 六个 Android 浏览器脚本：reader、pool、long-import、generation、series、ai 全部通过。覆盖三语、320/360/600/800/1280 等手机／平板宽度、四服务设置、未保存测试、晚到响应、服务独立清除、重启、导出脱敏、阅读与注音、长篇导入及既有连载流程。
- 实际最终 APK 在专用 Android 16 ARM64 `LeaflightTablet` 模拟器通过 preview.10 → 本地版覆盖升级。旧版加密密钥只迁移到原来源，旧模型、合成书籍和书签保留；原生 Keystore 各服务密钥隔离、错误保存不覆盖、未保存测试不持久化、清除／重启／同签名重装均通过。
- 实际 APK 用真实原生凭据／会话桥接、受控网络响应完成连接测试、DeepSeek 日语 N2 创作及自动注音、已有 N1 章节手动注音；检查 ruby、正文、摘要和书签保留。另通过旧网关设置与连载原生回归。
- 源码与最终构建目录（含 APK/JAR）脱敏扫描通过，签名验证与包内版本检查通过。

新增测试曾因重复关闭弹窗、未等待异步导出完成以及新增第二本合成书后使用单元素定位而失败，均修正为明确的状态等待或定位。既有原生连载测试返回书架后过早统计卡片，补上书架出现等待，保留原计数断言。

所有模型调用均为受控响应、使用合成测试凭据；本轮没有使用个人 Key 或发起真实付费 API 调用。浏览器测试不能替代原生密钥测试，模拟器不能替代实体 Pad 或最低 Android 10 验收。注音覆盖完整不代表每个读音都正确，仍需人工判断。此包为本地开发签名验收包，没有 OTA、商店分发或正式发布。

## 复现命令

```sh
node --test android-reader/tests/*.test.cjs
node_modules/.bin/tsc --noEmit -p android-reader/tsconfig.json
node_modules/.bin/vite build --config android-reader/vite.config.ts
node android-reader/tests/ai.browser.cjs
JAVA_HOME=/path/to/jdk21 node android-reader/build.cjs
# 仅专用 LeaflightTablet 模拟器，会重置该测试应用的合成数据：
READER_UPGRADE_FROM=/path/to/preview.10-debug.apk node android-reader/tests/ai.android.cjs
node android-reader/tests/gateway.android.cjs
node android-reader/tests/series.android.cjs
```

接口契约沿用桌面，2026-12-06 核对 [DeepSeek Chat Completions](https://api-docs.deepseek.com/api/create-chat-completion/)、[OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) 与 [Android Keystore](https://developer.android.com/privacy-and-security/keystore)。只访问固定官方 HTTPS 端点，禁跟随重定向；原生层添加对应服务的鉴权头，前端不读取已保存密钥。Google 来源的参考见 [官方接口记录](api-references.md)。
