---
name: requesting-code-review
description: Use when completing tasks, implementing major features, or before merging to verify work meets requirements
---

# Requesting Code Review

**Codex Cloud adaptation:** Perform routine reviews in a separate read-only pass in the current session. This replaces upstream subagent dispatch. A self-review shares the author’s context and cannot provide independent assurance. Identify it as such when you wrote the changes.

**Core principle:** Review early, review often.

## When to Request Review

**Mandatory:**
- After completing major feature
- Before merge to main

**Optional but valuable:**
- When stuck (fresh perspective)
- Before refactoring (baseline check)
- After fixing complex bug

**Executing a plan?** Follow the installed [executing-plans](../executing-plans/SKILL.md) workflow for its whole-branch review using [code-reviewer.md](code-reviewer.md). Avoid duplicate per-task reviews.

## How to Request

**1. Get git SHAs:**
```bash
BASE_SHA=$(git rev-parse HEAD~1)  # or: git merge-base origin/main HEAD
HEAD_SHA=$(git rev-parse HEAD)
```

**2. Perform the review:**

Use the prompt body in [code-reviewer.md](code-reviewer.md) directly as your checklist and reporting format. Ignore the upstream dispatch wrapper and coordinator instructions. Review the full requested range. For pending changes, include staged and unstaged diffs and relevant untracked files. Inspect other revisions with `git show` without creating worktrees. Record findings before making any fixes, and keep review-only requests read-only.

**Placeholders:**
- `[DESCRIPTION]` - Brief summary of what you built
- `[PLAN_OR_REQUIREMENTS]` - What it should do
- `[BASE_SHA]` - Starting commit
- `[HEAD_SHA]` - Ending commit

**3. Act on feedback:**
- Fix Critical issues immediately
- Fix Important issues before proceeding
- Note Minor issues for later
- Push back if reviewer is wrong (with reasoning)

## Common Rationalizations

| Excuse | Reality |
|--------|---------|
| "I remember what I changed" | Check the diff and surrounding code against the requirements in a distinct review pass. |
| "The session history explains the change" | Base findings on the requirements, code and verification evidence. |

## Red Flags

**Never:**
- Skip review because "it's simple"
- Ignore Critical issues
- Proceed with unfixed Important issues
- Argue with valid technical feedback

**If reviewer wrong:**
- Push back with technical reasoning
- Show code/tests that prove it works
- Request clarification

See template at: [code-reviewer.md](code-reviewer.md)
