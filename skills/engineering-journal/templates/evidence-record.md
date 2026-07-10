---
id: "{{project}}-evidence-{{slug}}"
title: "{{title}}"
project: "{{project}}"
project_id:
type: evidence-record
kind: analysis
status: active
validity: current
observed_at:
source_revision:
supersedes: []
author:
created:
updated:
tags:
  - engineering/evidence
---

# {{title}}

## 当前快照

> 可覆盖更新，最多 8 项；生命周期只修改 frontmatter。`kind` 使用 `analysis / decision / incident`。

| 项目 | 当前内容 |
| --- | --- |
| 记录目的 |  |
| 观察对象 |  |
| 核心结论 |  |
| 适用范围 |  |
| 关键证据 |  |
| 最大未知项 |  |
| 建议动作 |  |
| 最大风险 |  |

## Record Contract

- `validity`: `current / stale / superseded / disputed`
- `observed_at`: 事实或事件被观察到的时间，不等同于文件更新时间。
- `source_revision`: 对应代码提交、配置版本、文档版本或运行环境标识。
- `supersedes`: 被本记录替代的 evidence record `id` 列表；替代时旧记录的 `validity` 应改为 `superseded`。

## 问题与范围

### 要回答的问题

1. 待填写

### 包含

- 待填写

### 排除

- 待填写

## 方法

| 方法 | 输入 | 输出 | 局限 |
| --- | --- | --- | --- |
| 静态代码检索 |  |  | 不能证明运行时一定触发 |
| 调用链追踪 |  |  | 动态分发可能需要运行时校正 |
| 日志 / 埋点 / 复现 |  |  |  |

## 事实 / 假设 / 待验证

### 已确认事实

| 事实 | 证据编号 | observed_at |
| --- | --- | --- |
|  |  |  |

### 分析假设

| 假设 | 推理依据 | 验证方式 |
| --- | --- | --- |
|  |  |  |

### 待验证

| 问题 | 为什么重要 | 所需证据 |
| --- | --- | --- |
|  |  |  |

## 证据矩阵

| 编号 | 来源 / 路径 / 符号 | 观察 | source_revision | 支持或反驳 |
| --- | --- | --- | --- | --- |
| E1 | `path/to/file.ext#symbol` |  |  |  |

## 结论

| 结论 | 证据编号 | 适用条件 | 置信度 |
| --- | --- | --- | --- |
|  | E1 |  | `high / medium / low` |

## 建议与影响

| 优先级 | 建议 | 原因 | 影响范围 | 前置条件 |
| --- | --- | --- | --- | --- |
| P0 |  |  |  |  |

## 验证

| observed_at | 命令 / 场景 | 结果 | 对结论的影响 |
| --- | --- | --- | --- |
|  |  |  |  |

## 风险与局限

| 风险 / 局限 | 影响 | 缓解方式 |
| --- | --- | --- |
|  |  |  |

## 事件日志

> 新事件追加在表格顶部。正文只保留最近 10 条；第 11 条起移入 `engineering/projects/{{project}}/events/YYYY-MM.md`，不得改写历史条目。

| observed_at | 事件 | 证据 / 关联记录 | 影响 / 下一步 |
| --- | --- | --- | --- |
|  |  |  |  |

## 接力协议

1. 先核对 `kind`、`validity`、`observed_at`、`source_revision` 和 `supersedes`。
2. 静态推断不得写成事实；补齐运行或代码证据后再更新结论。
3. 记录被替代时建立双向链接，不删除旧记录。
4. 每次修订覆盖当前快照，并在事件日志顶部追加变化。
