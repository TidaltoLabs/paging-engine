---
title: M01 · 独立 DOM 分页与图表适配
type: milestone
status: accepted
updated: 2026-12-05
version_range: 0.1.z
---

# M01 · 独立 DOM 分页与图表适配

## 一、目标

Chromium 为纯 HTML 和带图表 Markdown 生成页面。四个压缩包在独立项目安装通过。

## 二、非目标与依赖

平台及应用专属功能保留在宿主边界内，原因见 [[A1-paging-contract]] §一。依赖 已有公开 GitHub 压缩包与独立 CI。

## 三、前置调研

| 核对项 | 结论 |
| --- | --- |
| 复用 | `packages/paging-engine/src/paging-runtime.ts` 与四个工作区包 |
| 公共接口 | PagedDocumentRuntime.render、ContentBlockRegistry、markdownItPaging |
| 兼容边界 | [[A1-paging-contract]] C1–C4。以 MorphDoc v0.6.8 输出为对照 |
| 架构决策 | [[D1-split-paging-adapters]] |

依赖与外部事实的证据见 [[01-morphdoc-paging-baseline]]。变更底层驱动或格式时，追加对应官方资料或实测记录。

## 四、交付物

- 包清单、独立公开入口、消费说明和对应测试。
- 可从固定提交重建的压缩包，附接口和资源核对结果。
- 兼容用例、实际分页结果及可追溯的验收记录。

## 五、数据模型变更

采用版本化参数、清单与内存结果，无持久化数据库。主仓现有文件格式和配置作为兼容输入。

## 六、测试套件

| 测试层 | 场景 |
| --- | --- |
| 单元 | 参数、顺序和公开契约 |
| 集成 | 独立包组装及压缩包安装 |
| E2E | Chromium 为纯 HTML 和带图表 Markdown 生成页面。四个压缩包在独立项目安装通过。 |
| 故障注入 | 取消、缺图、表格漏行及增量分页回退 |

## 七、验收门禁

文档阶段校验九段、来源、版本、交付物。覆盖率为 N/A。编码阶段按 [[AGENTS]] §五执行。发布前确认项目版式、资源、正文和导出结果，记录存量差异及复核方式。

## 八、风险与未决

固定浏览器与字体，按同一环境逐项对照，以区分历史平台差异与拆包引入的回归。正式标签和 npm 发布等待整体收口。

## 九、验收记录

`v0.1.0` 的标签工作流通过 206 项 Vitest 和 4 项独立 Chromium 验证。四个包通过独立安装与 SHA-512 校验。 [标签 CI](https://github.com/TidaltoLabs/paging-engine/actions/runs/47422231408)
