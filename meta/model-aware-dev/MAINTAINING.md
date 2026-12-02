# model-aware-dev 维护约定

> 改本 Skill 时读。运行时不读。运行入口：[SKILL.md](../../incubating/model-aware-dev/SKILL.md)。

## 定位

从 [recon-driven-dev](../../skills/recon-driven-dev/SKILL.md) 派生的轻量开发流程，两者独立并存，互不调用。

与原版有两处有意的差异，改动时不要回退：

1. **轻**：一份 task.md、两个必停点；评审和子 agent 按风险决定是否使用；验证按项目现有设施，不强制 TDD；不绑定 worktree、收尾菜单和归档。
2. **读写长期资料**：原版否决持久的 `CONTEXT.md` 和 ADR 库，理由是“读长期文档会引入漂移”。本 Skill 允许读，但规定资料与代码冲突时必须摆出来、不默认任何一方对，并在收尾回写。漂移靠每次任务的回写检查纠正，而不是不读。

## 守住“轻”

- **体量上限**：运行文件（SKILL.md + references）合计不超过 15 KB。要加内容先删低价值的，超限不合入。
- **加规则要有证据**：每条新规则都要对应一次真实任务里出过的问题（任务名 + 现象），记进 CHANGELOG。“可能会出问题”不算证据。
- **不加停点**：要加，先说明哪次任务因为缺了这个停点出了什么问题。
- **不教模型本来就会的**：怎么检索、怎么写测试、git 怎么用，一律不写。
- 一句话能说清的，不写成表或清单。

## 自包含

运行文件不引用 `meta/`，不写本机绝对路径，不调用其他 skill 或脚本。改完跑一遍，应该没有任何命中：

```bash
grep -rnE "meta/|MAINTAINING|CHANGELOG|/Users/|~/" incubating/model-aware-dev
```

同时检查：所有 references 链接都能打开；体量没有超限（`wc -c incubating/model-aware-dev/SKILL.md incubating/model-aware-dev/references/*.md`）。

## 验证与毕业

- 每次真实任务试跑，在 CHANGELOG 记录：task.md 大小、实际停了几次、回写有没有发生、出现了哪些问题，以及每个问题属于 Skill 缺陷、项目特例还是模型失误。只有 Skill 缺陷才改 Skill。
- 毕业（`git mv` 到 `skills/`）条件：至少 2 个不同的真实任务完整跑通，并且没有未处理的 Skill 缺陷。
