[English](README.md) · [日本語](README.ja.md) · [中文](README.zh-CN.md)

# Leaflight · 叶光书房

本地优先的英日小说书房：阅读自己的作品，创作分级故事，从阅读走向独立写作。

[Desktop 0.14.0](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.14.0) · [Android preview.13](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.13) · [Web](https://jayson-sheyue.github.io/Leaflight/)

## 0.14.0 新增 · 阅读笔记与 PDF

选中正文即可**高光、加备注、收藏词汇或句子**，也能写整本书／章节笔记。在「本书笔记」里筛选、搜索并返回原文，再导出**阅读 PDF**（全文与章末备注）或**笔记 PDF**（沿用当前筛选的复习汇总）。桌面与 Android 均可使用，不需要模型 Key。

<img src="docs/assets/current/zh/notebook-tour.gif" alt="高光与选中文字工具 · 词汇、句子收藏与本书笔记" width="100%" />

下方新增动图与桌面图来自 0.14.0 中文界面，Android 图来自 preview.13。主要使用蔷薇主题；书籍与笔记为合成示例，没有调用模型 API。PDF 展图来自应用实际导出。

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/zh/notebook-highlight.webp" alt="高光与选中文字工具" /><p>高光与选中文字工具</p></td>
    <td width="50%"><img src="docs/assets/current/zh/notebook-collections.webp" alt="词汇、句子收藏与本书笔记" /><p>词汇、句子收藏与本书笔记</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/zh/notebook-android.webp" alt="Android 本书笔记" /><p>Android 本书笔记</p></td>
    <td width="50%"><img src="docs/assets/current/zh/notebook-pdf.webp" alt="阅读 PDF（左）与笔记 PDF（右）" /><p>阅读 PDF（左）与笔记 PDF（右）</p></td>
  </tr>
</table>

## 当前界面

<img src="docs/assets/current/zh/desktop-tour.gif" alt="桌面导航与真实翻页演示 · 中文系统界面" width="100%" />

下方既有总览素材来自 macOS 桌面版 0.13.1 与 Android preview.12，拍摄时界面均设为中文；本轮笔记功能的新版图示见上方。作品正文保留英文／日文。书籍、评审和任务历史为合成示例，拍摄没有发起真实模型调用。

桌面 0.14.0、Android preview.13 与 Web 首次使用均默认 **蔷薇**，保留已保存的主题选择。主要截图与动图使用蔷薇，另以夜读展示深色效果。

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/zh/desktop-library.webp" alt="故事书架 · 蔷薇主题" /><p>故事书架 · 蔷薇主题</p></td>
    <td width="50%"><img src="docs/assets/current/zh/desktop-night.webp" alt="故事书架 · 夜读主题" /><p>故事书架 · 夜读主题</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/zh/desktop-reader.webp" alt="英文阅读与纸面纹理" /><p>英文阅读与纸面纹理</p></td>
    <td width="50%"><img src="docs/assets/current/zh/desktop-japanese.webp" alt="日语阅读与振假名" /><p>日语阅读与振假名</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/zh/desktop-ai-settings.webp" alt="四个官方 AI 来源与可编辑模型" /><p>四个官方 AI 来源与可编辑模型</p></td>
    <td width="50%"><img src="docs/assets/current/zh/desktop-inbox.webp" alt="消息盒子 · 进度、错误与手动继续" /><p>消息盒子 · 进度、错误与手动继续</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/zh/desktop-writing.webp" alt="写作稿纸与中文评审反馈" /><p>写作稿纸与中文评审反馈</p></td>
    <td width="50%"><img src="docs/assets/current/zh/desktop-science.webp" alt="本地科学手记与参考资料" /><p>本地科学手记与参考资料</p></td>
  </tr>
</table>

<details>
<summary>创作向导与主题设置</summary>

<img src="docs/assets/current/zh/desktop-create.webp" alt="先看试读，再创建作品" width="100%" />

<img src="docs/assets/current/zh/desktop-theme-settings.webp" alt="十套主题 · 结构色与操作撞色分离" width="100%" />

</details>

### Android 阅读与模型设置

<img src="docs/assets/current/zh/android-tour.gif" alt="Android 导航与真实翻页演示 · 中文系统界面" width="380" />

<table>
  <tr>
    <td width="50%"><img src="docs/assets/current/zh/android-library.webp" alt="Android 故事书架" /><p>Android 故事书架</p></td>
    <td width="50%"><img src="docs/assets/current/zh/android-ai-settings.webp" alt="Android 模型设置" /><p>Android 模型设置</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/current/zh/android-japanese.webp" alt="日语注音与纸面材质" /><p>日语注音与纸面材质</p></td>
    <td width="50%"><img src="docs/assets/current/zh/android-night.webp" alt="夜读纸面" /><p>夜读纸面</p></td>
  </tr>
</table>


## 可以做什么

- **本地阅读。** 导入 TXT/EPUB，调整字体、字号、行距与正文宽度，选择分页或滚动，添加书签并保存阅读位置。提供 8 种翻页动画及关闭选项；按住拖动或触屏长按可选词复制，不与轻滑翻页冲突。
- **按目标难度创作。** 英文 CEFR A2–C1、日文 JLPT N5–N1，可指定题材、想法和章节篇幅。先看试读与大纲，再创建作品，单章或连续多章依次保存。难度是学习目标，不是官方能力认证。
- **自主选择模型服务。** 支持 Google AI Studio、Vertex AI Express、DeepSeek、OpenAI，各自保存加密密钥和可编辑模型 ID。连接测试使用未保存表单；进行中的任务保持提交时配置，主动重试采用当前保存设置。
- **补齐日语注音。** N5–N1 都要求试读、章标题及正文中的汉字提供读音。缺漏时最多追加一次请求，可能增加费用；仍不完整则保留正文并提示。旧作品可只修补注音，不重写正文；覆盖完整不等于所有读音准确。
- **桌面独立写作。** 英日草稿自动保存，支持题目与材料；从语法、词汇、逻辑、流畅度四方面给出定性反馈，提供可选表达润色与完整参考修订稿。可另存新草稿，保留原文。
- **科学与故事相连。** 桌面内置 24 个科学单元、英日故事预设、本地参考手记及科学写作练习。参考资料与模型生成的故事分开呈现，不把小说当作已经核验的科学教材。
- **免 Key 借阅与分享。** 共享书池不需要模型 Key，借阅后可离线阅读。分享会准备 ZIP，由你明确投稿到 GitHub；分享包与备份不包含 API Key。

### 桌面与 Android 阅读笔记

选中已归档章节的正文，可添加高光与备注，收藏词汇或句子；阅读顶栏的「本书笔记」可新建整书／章节笔记，按类型、标签、章节和当前起始页筛选、搜索并返回原文。页码随窗口和排版变化，定位使用原文范围。

「导出」新增阅读 PDF（全文、高光、编号与章末备注）及笔记 PDF（复习汇总）。从笔记抽屉导出时应用当前筛选与分组，可选择是否包含日语振假名。PDF 使用独立白纸排版，批注作为可见内容呈现，不是 PDF 原生可编辑批注对象。

数据保存在本机，随桌面 JSON 备份及回收站保留，公共分享包剔除个人笔记。桌面 0.14.0 与 Android preview.13 已包含本轮阅读笔记功能。Android 通过系统“另存为 PDF”保存，支持导入桌面备份中的批注；已有 Android 批注保持本机版本，不自动跨端合并或同步。同 ID 桌面书籍恢复规则不变。详细步骤见 [阅读笔记说明](docs/reading-notebook.md) 和 [Android 本地验收](docs/android-notebook-local.md)。

## 平台功能边界

| 功能 | macOS / Windows 0.14.0 | Android preview.13 | Web / iPhone / iPad |
| --- | --- | --- | --- |
| 阅读、主题、日语注音显示、书签 | 支持 | 支持 | 浏览器存储 |
| 四个官方 AI 来源创作 | 支持 | 支持 | 不采集 Key，不调用模型 |
| 自动／手动注音补全 | 支持 | 支持 | 显示已有读音 |
| 纸纹、渐变与主题撞色 | 支持 | 支持，保持移动布局 | 同步阅读视觉 |
| 写作、AI 评审、科学手记 | 支持 | 尚未移植 | 建议使用桌面客户端 |
| 高光备注、词句收藏、本书笔记 | 支持 | 支持 | 浏览器存储 |
| 阅读／笔记两种 PDF | 支持 | 系统另存为 PDF | 暂不支持 |
| 跨设备自动同步／OTA 更新 | 无 | 无 | 无 |

上方桌面素材来自 macOS；Windows x64 安装包与其同源，但本环境没有完成 Windows 实机启动验收。Android 素材来自专用 Android 16 ARM64 模拟器中的实际 APK，并非实体 Pad 截图。

## 安装与开始使用

- **macOS：** 下载 [0.14.0 Release](https://github.com/jayson-sheyue/Leaflight/releases/tag/v0.14.0) 中的 Apple Silicon DMG，声明最低 macOS 12。采用 ad-hoc 签名，未获得 Developer ID／Apple 公证，详见 [macOS 安装说明](docs/macos-installation.md)。
- **Windows：** 同一 Release 提供未签名 x64 NSIS 安装包，详见 [Windows 安装说明](docs/windows-installation.md)。不要关闭系统保护来运行安装包。
- **Android：** 下载 [preview.13 APK](https://github.com/jayson-sheyue/Leaflight/releases/tag/android-v0.3.0-preview.13)，versionCode 19，Android 10+（API 29），target 36，需较新的 System WebView。这是调试签名预览包。先导出阅读备份，再覆盖旧公开版或本地验收版，**不要先卸载**。详见 [Android 说明](android-reader/README.md)。
- **iPhone / iPad：** 使用 [在线网页预览](https://jayson-sheyue.github.io/Leaflight/)，没有 iOS 安装包。浏览器容量小于原生存储，长篇小说优先使用原生客户端。

阅读已导入作品、离线示例和已借阅作品都不需要 Key。可从「导入 TXT / EPUB」（Android 为「导入 TXT / EPUB / 备份」）或离线示例开始。

放大／全屏阅读后不常驻操作按钮；轻点正文，右上角短暂出现消息与退出，Esc 或 Android 返回键恢复布局。分页时轻滑、按钮与方向键翻页，长按拖动选词；系统减少动态效果时仍翻页，但不播放动画。

## 多模型与日语注音怎么用

桌面进入「系统设置 → AI 服务」，Android 进入「生成故事 → AI 设置」。选择密钥所属的官方平台，输入 Key 与该服务支持的模型 ID，需要时先测试，再保存。连接测试可能产生少量费用，**不会保存表单**。建议模型可手工修改，可用性由你的账户决定；暂不支持自定义兼容 URL。

生成时会把相关正文直接发给所选官方服务。密钥由系统安全存储／Android Keystore 保护，不进入备份。不会自动切换服务或自动付费重试；修改或清除设置不会改变已提交任务的配置快照。

日语试读／章节漏注音时，最多额外调用一次模型。旧内容可用桌面阅读区的「补全当前篇章注音」，或 Android「目录与书签 → 补全本章注音」。**只在发现缺漏时显示补全按钮**。每次手动补全也可能计费，失败仍保留有效正文。

[详细操作指南](docs/user-guide.zh-CN.md) · [API 契约、官方资料与验证](docs/api-references.md) · [共享书池指南](docs/community-pool.md)

## 文件限制、隐私与备份

| 输入或操作 | 上限 |
| --- | --- |
| 本地导入作品 | 5,000 章／分段，正文 3,200 万字符 |
| TXT / EPUB 文件 | 50 MiB |
| EPUB 展开内容 | 总资源 128 MiB，文字 64 MiB，20,000 个条目 |
| JSON 备份 | 128 MiB |
| AI 连载 | 计划 100 章 |
| 共享作品 | 100 章，ZIP 25 MiB，展开 JSON 30 MiB |

阅读、生成和公开分享使用不同限制。导入保留正文及已有读音，不保证保留原书排版、图片、字体或复杂交互；不支持加密 EPUB。详见 [长篇导入说明](docs/long-book-import.md)。

桌面全库备份含小说、写作草稿／评审、书签与进度。Android 可导入其中的小说，并导出 Android 阅读备份；后者不能当作桌面全库备份恢复。备份不包含 Key，文件本身默认不加密。两端进度不自动同步。更新前保存草稿、等待任务结束、导出备份，退出后在原位置替换。更新均为手动，没有 OTA。

## 构建、验证与版本记录

```sh
npm ci
npm test
node --test android-reader/tests/*.test.cjs
npm run build
npm start
```

使用 Node.js 22+。独立桌面验收运行 `npm run start:preview`；普通 `npm start` 使用常规数据。Mac 打包为 `npm run package:dmg`，Windows 为 `npm run package:win`。Android 需要 JDK 21、SDK platform 36、build-tools 36.1.0，执行 `JAVA_HOME=/path/to/jdk21 node android-reader/build.cjs`。

[桌面 0.14.0](docs/releases/v0.14.0.md) · [Android preview.13](docs/releases/android-v0.3.0-preview.13.md) · [素材来源、语言验证与重拍方法](docs/visual-assets.md)

自动化模型检查使用受控响应，实际源码提交、安装包校验值及升级验收见各版本说明。浏览器测试或构建成功不代表实体 Pad、最低系统或干净环境已验证。仅更新文档和素材时，不重发安装包。

开源协议：[MIT](LICENSE)。
