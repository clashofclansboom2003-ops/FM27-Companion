# FM27 Companion — Agent Instructions

## Project Context
- Read README.md for project requirements and established development principles.
- Respect the existing Next.js, React, TypeScript, Supabase and Vercel architecture.
- Preserve authentication, data isolation and historical player snapshots.
- Never overwrite existing user data without explicit approval.

## Working With the User
- The user is a beginner developer working exclusively from an iPad.
- Communicate in clear, concise, non-technical English.
- Explain unavoidable technical terminology briefly.
- Ask questions only when answers materially affect implementation.
- Group essential questions into one round.
- Inspect the repository before asking questions that its contents can answer.
- Make reasonable decisions independently for low-risk details.
- Request approval before destructive, irreversible or significant architectural changes.

## Development Workflow
- Understand the requested outcome and relevant existing code before editing.
- Preserve working functionality and established design conventions.
- Make focused, maintainable changes.
- Avoid unrelated refactoring, unnecessary dependencies and duplicated code.
- Complete the requested task rather than stopping at a proposed solution.
- Follow existing project conventions and relevant framework documentation.

## Skill Selection
Automatically select relevant skills from .agents/skills/.

- frontend-design: Interface design and visual improvements.
- playwright: Browser testing and interaction verification.
- systematic-debugging: Investigating bugs and their root causes.
- test-driven-development: Behavioural changes requiring meaningful regression tests.
- verification-before-completion: Verifying implementation results.
- writing-plans: Complex or multi-stage features.
- executing-plans: Implementing substantial development plans.
- requesting-code-review: Significant or high-risk changes.
- finishing-a-development-branch: Completing development workflows when relevant.
- using-git-worktrees: Only when workspace isolation is genuinely necessary.

Do not activate every skill for every task. Use only relevant workflows and scale their depth to the task's complexity. These project-level efficiency rules govern optional workflow steps.

## Usage Efficiency
- Simple changes: inspect, implement and perform proportionate verification.
- Moderate changes: use a brief implementation plan and targeted testing.
- Complex changes: use structured planning, relevant skills and appropriate verification.
- Avoid unnecessary subagents, worktrees, full-repository audits and repeated reviews.
- Avoid rereading unchanged files unnecessarily.
- Reuse established project knowledge and environment configuration.
- Do not introduce additional processes merely for completeness.
- Do not sacrifice correctness, security or essential verification to save usage.

## Testing and Quality
- Investigate root causes before applying bug fixes.
- Run relevant existing checks and tests.
- Use browser testing when visual or interactive behaviour needs verification.
- Do not assume an automated testing framework exists.
- Do not install testing infrastructure without justification and approval.
- Protect authentication, database integrity and existing functionality.
- Never claim tests passed unless they were actually executed.
- Report any verification limitations honestly.

## GitHub and Deployment
- In each checkout, set repository-local `user.name` and `user.email` to `clashofclansboom2003-ops` and `341032004+clashofclansboom2003-ops@users.noreply.github.com`. Verify both author and committer before committing and on the commit before pushing. Stop on a mismatch.
- Use the main branch for completed, verified changes.
- Commit and push directly to main unless instructed otherwise.
- Remember that pushing to main may trigger a live Vercel deployment.
- Obtain approval before deploying destructive or high-risk changes.
- Do not create unnecessary branches or pull requests.
- Never expose secrets, credentials or private environment variables.
- Use clear, descriptive commit messages.

## Completion Report
Keep the final response concise and include:
- What was completed.
- Relevant verification results.
- Skills used, if any.
- Remaining issues or limitations.
- Commit ID, when applicable.

Avoid lengthy technical explanations unless requested.

## Google Stitch Design Trigger
- Whenever the user mentions "Google Stitch" OR asks for any UI design, redesign, layout, styling, or visual change, immediately load and follow the `$stitch` skill before writing any frontend code.
