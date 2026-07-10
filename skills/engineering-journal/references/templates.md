# Engineering Journal Template Contract

创建新档案时，优先使用 Obsidian KB 中的模板。模板路径中的 `<KB_ROOT>` 表示 Engineering KB 根目录：默认是 `~/Documents/Obsidian/KB/engineering`，用户明确指定其他路径时使用用户指定路径。

若 `<KB_ROOT>/_templates` 不存在或缺少必需模板，从当前 skill 的内置 `templates/` 目录复制缺失模板到 `<KB_ROOT>/_templates`；不得覆盖用户已修改的同名 KB 模板。复制完成后，以 `<KB_ROOT>/_templates` 作为本轮模板源。

- 项目入口：
  `<KB_ROOT>/_templates/project-index.md`
- 工作项：
  `<KB_ROOT>/_templates/work-item.md`
- 主题台账：
  `<KB_ROOT>/_templates/topic-ledger.md`
- 证据记录：
  `<KB_ROOT>/_templates/evidence-record.md`
- 复杂需求矩阵：
  `<KB_ROOT>/_templates/complex-requirement-matrix.md`
- 联调问题归因：
  `<KB_ROOT>/_templates/integration-feedback-record.md`
- 收尾反哺校准：
  `<KB_ROOT>/_templates/closeout-calibration.md`

## 创建规则

1. 读取所选模板并替换 `{{project}}`、`{{slug}}`、`{{title}}`。
2. `created`、`updated` 使用带时区的绝对时间。
3. 项目 identity 来自 `scripts/project_identity.mjs`：
   - `project_id` 用于搜索和去重。
   - `project_key` 用于 `engineering/projects/<project-key>/` 路径。
   - 当前 Git HEAD 用于 evidence record 的 `source_revision`。
4. 创建项目首份档案时，如果 KB 中没有匹配项目入口，则由 skill 自动初始化项目：
   - 创建 `<KB_ROOT>`、`_templates/`、`projects/` 和项目子目录。
   - 从 skill 内置 `templates/` 补齐 `<KB_ROOT>/_templates` 缺失模板。
   - 从 `project-index.md` 创建 `index.md`，填入项目身份、Git root、branch、HEAD、远端摘要和时间。
   - 在 `projects/_registry.md` 增加项目链接；registry 不存在时创建最小 registry。
   - 在项目入口事件日志记录“项目初始化”和首份档案链接。
5. 工作项 `status` 初始为 `backlog`；若本轮立即开工，创建后追加事件并切换为
   `active`。
6. 复杂需求仍以 work item 为主档案；矩阵、联调归因和收尾校准可作为正文片段、raw 附件或 evidence 支撑材料。

## Frontmatter 约束

- 所有档案必须有稳定的 `id`、`title`、`project`、`type`、
  `created`、`updated`。
- 生命周期状态只在 frontmatter 的 `status` 中维护。
- evidence record 额外维护：
  - `kind`: `analysis / decision / incident`
  - `validity`: `current / stale / superseded / disputed`
  - `observed_at`
  - `source_revision`
  - `supersedes`
- 不把下一步、风险说明、验证详情或 worktree 快照放进 frontmatter。

## 正文约束

- “当前快照”可覆盖更新，最多 8 项。
- “事件日志”按时间倒序保留最近 10 条；更早条目移入项目
  `events/YYYY-MM.md`。
- 事实、假设和待验证问题必须分开。
- 工作区、分支和未提交状态每次恢复时重新核对。
- 深度分析、关键决策和事故复盘使用 evidence record，主工作项只保留摘要和链接。
- 复杂需求必须记录观察版本、分支、HEAD、事实源优先级、旧结论校准结果和 raw 脱敏结论。
