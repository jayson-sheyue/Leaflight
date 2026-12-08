# Android 阅读笔记 · 使用与验证

发行版本：**0.3.0-preview.13**，versionCode **19**。由已验收的 local.1 升级为独立预览 Release；桌面对应版本为 0.14.0。

## 安装与体验

APK 位于 `android-reader/build/Leaflight-Reader-0.3.0-preview.13-debug.apk`，旁边有 SHA-256 文件。沿用 preview.12 的应用 ID `local.leaflight.reader` 与本机调试签名，可以覆盖升级保留数据。请先导出阅读备份，直接覆盖安装，不要先卸载；Android 仍是调试签名预览包。

1. 打开已保存章节，长按正文选词。底部工具条提供「高光」「加备注」「收藏词汇」「收藏句子」，不拦截原生复制或拖动选择。
2. 选择分类、颜色，填写备注／释义与标签后保存。可点击已保存高光编辑；重叠高光会打开笔记列表。定位使用原文范围与章节 ID，不包含 `rt` 读音，不依赖固定页码。
3. 阅读顶栏进入「本书笔记」。新建笔记可归属整书或某章；支持类型、标签、章节、搜索、当前起始页筛选，以及章节／类型分组。点来源页码返回原文。滚动模式按整章为一页。
4. 全屏阅读轻点正文，临时控制条也有「本书笔记」。系统返回优先关闭笔记编辑／列表，其次退出全屏，再返回书架。有未保存修改时先确认是否放弃。
5. 「目录与书签 → PDF」提供阅读 PDF（全文、高光、编号及章末备注）和全书笔记 PDF。从笔记列表导出则采用当前筛选及分组。振假名选项与屏幕显示独立。
6. 在 Android 系统打印窗口选择「另存为 PDF / Save as PDF」，点击 PDF 保存按钮，再选文件位置与名称。应用提示打开系统窗口，不把打开打印窗口当作保存成功。系统取消后可继续阅读或重新导出。

## 数据、兼容与边界

- 沿用桌面批注字段与校验规则：每书 5000 条、选文 20000 个 UTF-16 码元、备注 12000 个、12 个标签且每个最多 40 个。旧书未包含该字段时兼容为空笔记。
- IndexedDB 更新在事务内读取最新书籍，仅修改批注。进度保存、追加章节与注音补全保留已有笔记；乐观版本检查阻止旧编辑覆盖新编辑。
- Android 阅读备份保留已保存笔记；桌面 JSON 导入会保留批注。对白名单以外的未知字段（包括密钥字段）继续剔除，公共分享 JSON／ZIP 不包含个人笔记。
- 同 ID 且正文兼容的重复导入：首次可给旧书补入桌面批注；Android 已有批注时保留 Android 的完整版本，包括明确删除后的空列表，不覆盖、不复活旧记录。新增兼容章节仍照常追加。两端不自动同步，也不自动合并各自的批注修改。
- Android 阅读备份不是桌面全库备份；桌面同 ID 书籍恢复规则不变。跨设备迁移前保留原始备份，避免把恢复理解为双向同步。
- 编辑草稿只暂存于本机 WebView 存储，输入时保存，切后台时补存；重新打开该书的笔记可继续编辑。备份只包含明确保存的批注。
- 两种 PDF 采用共享的白纸文档排版，独立分页。高光与备注是可见内容，不是 PDF 原生可编辑批注对象；不支持导入或编辑外部 PDF。
- 通过系统打印保存，不增加全盘存储权限。打印 WebView 不注册原生桥，关闭脚本、网络、文件与内容访问，文档原文先转义。取消或结束打印会释放打印视图。超大生成 HTML（超过 24 × 1024 × 1024 个 UTF-16 码元）明确拒绝，保留原文与笔记。
- 使用较新的 Android System WebView，支持 CSS Custom Highlight 与既有阅读器依赖的现代 Web API。最低系统仍为 Android 10，实体设备、厂商键盘与最低 Android 版本需要后续实机验收。

## 构建和检查

```sh
node_modules/.bin/tsc --noEmit -p android-reader/tsconfig.json
node --test android-reader/tests/*.test.cjs
JAVA_HOME=/path/to/jdk21 node android-reader/build.cjs
node android-reader/tests/notebook.browser.cjs
# 仅使用仓库已有的 LeaflightTablet 专用模拟器；保留其他作品，只使用合成验收书籍。
PLAYWRIGHT_BROWSERS_PATH=/path/to/playwright node android-reader/tests/notebook.android.cjs
```

原生测试需要 adb、专用 Android 16 ARM64 模拟器、Playwright Android 驱动及用于 PDF 内容核对的 Python PyMuPDF，不在个人设备执行。PDF 实际样本、截图和界面对比度记录保存在忽略提交的 `artifacts/android-notebook/`。

实现采用 Android 官方 [HTML 文档打印流程](https://developer.android.com/training/printing/html-docs)，在页面加载完成后创建独立打印适配器，由系统负责目标选择与文件保存。共享文档生成器为 `electron/notebook-document.mjs`，桌面的 `printToPDF` 调用仍保留在 `electron/notebook-pdf.cjs`，Android 不包含 Electron 运行依赖。

## 本轮验证记录（2026-12-08）

- Android 类型检查、21 项 Android 单元测试及 103 项共用／桌面单元测试通过。
- Android 现有 7 个浏览器回归脚本通过：阅读、书池、生成、连载、四服务接口／注音、材质与长书导入；另有新增笔记流程测试通过。
- 新增笔记界面 10 主题 × 3 语种 × 列表／编辑器，共 60 个状态通过对比度、触摸目标及窄屏检查，最低实测对比度 4.81:1。
- 最终 APK 在 Android 16 ARM64 专用模拟器通过：保留合成数据的覆盖升级、桌面批注的原生 SAF 导入、真实长按选词、四类笔记、振假名锚点、软键盘输入与保存后收起、筛选编辑、系统打印取消／保存、返回键、全屏、旋转、同签名重装保留。
- 实际系统保存的笔记 PDF 为 1 页，阅读 PDF 为 8 页；正文末尾、三语字形、日语振假名、备注、筛选排除及高光填色均通过提取检查，并渲染目检。打印资源拦截已允许应用提供的本地文档；打印视图仍关闭脚本与外部资源。
- 桌面共用组件与两种实际 PDF 的回归通过。没有重打或替换桌面安装包。
- 本地验收源码及 APK 脱敏扫描通过；正式发行验证见 [preview.13 发布说明](releases/android-v0.3.0-preview.13.md)。实体 Pad 与 Android 10 最低系统未做本轮实机验收。

local.1 验收 APK SHA-256（发行包校验值见发布说明）：

```text
da0eae8263b95f25d505222bb0658f17781e86ca1dfbfff454bb1a8b4b02ec4d
```
