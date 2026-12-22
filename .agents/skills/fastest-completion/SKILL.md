---
name: fastest-completion
description: Complete requested repository changes directly, with concise communication and live commits by default.
---

# Fastest completion

- Find the shortest reliable path to the user's requested outcome. Avoid unnecessary planning, tools, tests, refactors, and explanations.
- Inspect the relevant code, make the focused change, and run only verification the user requested or that is necessary to establish correctness.
- Keep updates and final reports brief, direct, and free of filler.
- After changing project files, commit the completed changes and push them to the live deployment branch (normally `main`) unless the user says otherwise.
- Before committing, check repository instructions, branch ancestry, and git author/committer identity. Include only intended files; exclude incidental generated changes.
- If publishing is blocked by a real conflict or repository policy, finish the local work and state the specific blocker clearly.
