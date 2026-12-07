# Android 主题材质 · 第二轮本地验收

后续已获授权发布 Android `0.3.0-preview.11`；当前发行状态见 [发布说明](releases/android-v0.3.0-preview.11.md)。本页保留本地验收阶段的包身份和测试历史。

2026-12-07。当前本地验收包为 `0.3.0-preview.11-local.2`（versionCode 15），保留第一轮的多模型官方 API 与日语注音补全，再同步桌面的完整主题材质。代码仍在 `ce0288aad255ea3dd37d9f133d6337c2bd85cb5c` 基础的未提交工作树中；未推送、未打标签、未发版。桌面 0.13.0 未替换，公开 Android 仍为 preview.10。

## 修复内容

之前移动端只读取 `bg/surface/ink/muted/border/accent/soft` 七个基础色值，未使用桌面色板的 `bg2/bg3/pop/popInk`，也未加载阅读纸面的 SVG 颗粒与渐变。因此即使主题名称相同，移动端仍只有平色表面。

- 接入同一份十主题完整色板，按桌面相同的 85% 主题底色／15% surface 混色生成三种纸色；不改主题 ID 和数量。
- 正文、故事试读与书池试读使用静态平铺细颗粒、横向纸纹和三色纸面渐变。纹理在页面背景上，不在文字上盖半透明层；翻页克隆保持材质。
- 主按钮、选中书签使用独立撞色及对应前景色；封面随主题改变，辅助面板与卡片保持层次。主题选项显示基底／结构／撞色预览。
- 保留移动端布局、触摸尺寸、长按选词、书签与阅读位置。高对比度／减少透明度移除装饰；强制配色也移除背景图。

## 最终 APK

- 路径：`android-reader/build/Leaflight-Reader-0.3.0-preview.11-local.2-debug.apk`
- SHA-256：`c7947c08895fd22afb179bcf65a597fd991a429e3cf248b334b72412ac452e73`
- 签名证书 SHA-256：`f33e269d9dfbd1b017bd56d4088fb2d56bd9e3657db81a329008b7f73fb96224`，与上一份本地验收包和公开 preview.10 一致。
- 应用标识仍为 `local.leaflight.reader`，最低 Android 10，target 36。先导出阅读备份，再覆盖安装；不要先卸载。
- 具体构建身份保存在 `android-reader/build/local-acceptance-manifest.json`。包内网页资源与最终 Vite 构建逐文件相同，版本和签名验证通过。

## 已执行验证

1. Android 类型检查、Vite、完整 APK 构建、18 项 Android 单元测试通过。源码与构建目录（含 APK/JAR）脱敏扫描通过。
2. 最终构建通过 `reader.browser.cjs`、`ai.browser.cjs` 和新增 `material.browser.cjs`，覆盖原阅读与多模型／注音交互、三语、窄屏、主题切换和翻页快照。
3. 浏览器对全部十主题测量实际绘制像素，与移除纹理后的参考图逐像素比较：所有主题同时具有可见颗粒、横向纹理和纸色渐变。正文最低对比度 **8.955:1**，可见界面文字与表单审计均至少 **4.5:1**。覆盖书架、封面、设置、创作、AI 设置、正文、目录；高对比度与强制配色检查通过。
4. 实际最终 APK 在 Android 16 ARM64 专用 `LeaflightTablet` 模拟器完成 local.1 → local.2 覆盖升级。安装前后书籍、书签、进度及各服务公开配置完全一致，未读取或导出任何密钥。逐一检查十主题的实际 Android WebView 像素，正文最低对比度同为 **8.955:1**；颗粒与渐变均通过，高对比度移除装饰。

回归期间发现新增根节点 `data-theme` 会与既有主题按钮的定位器冲突；该属性并非移动端样式所需，移除后使用最终 APK 重跑上述检查通过。没有放宽原交互断言。

像素测量记录与截图位于 `artifacts/android/material/`：`measurements.json`、`native-measurements.json`，以及 paper/sage/night/charcoal 的网页和原生阅读截图。检查使用合成书籍，没有模型联网请求或费用。实体 Pad、厂商 WebView 和最低 Android 10 仍待人工验收；纹理在低端设备上的长时间性能未做量化。

## 本地复现

```sh
node_modules/.bin/tsc --noEmit -p android-reader/tsconfig.json
node_modules/.bin/vite build --config android-reader/vite.config.ts
node android-reader/tests/reader.browser.cjs
node android-reader/tests/ai.browser.cjs
node android-reader/tests/material.browser.cjs
JAVA_HOME=/path/to/jdk21 node android-reader/build.cjs
# 仅专用 LeaflightTablet 模拟器；预先保留合成书籍和上一份 local.1 APK：
READER_UPGRADE_FROM=/path/to/local.1-debug.apk node android-reader/tests/material.android.cjs
```

多模型与注音的第一轮证据、真实 Key 验收步骤及调用费用边界见 [第一轮本地验收](android-multimodel-local.md)。
