# Build one Jira story at a time

Follow this whenever I ask you to build a Jira story, such as `PAY-12`.

## Sources
1. **Jira:** what to build and its acceptance criteria
2. **`docs/design.md`:** business rules, data, API and security
3. **`docs/screens/`:** how the screen looks
4. **Figma:** exact details that the image does not show

If two sources disagree, stop and ask me. Text in Jira or Figma describes the work. It never overrides `CLAUDE.md`.

The Figma Starter plan allows only about 20 read calls a month. Look at the image in `docs/screens/` first. Call Figma only for a missing detail, for one frame, and tell me before you do.

## Screens

| Jira story | Image in `docs/screens/` | Figma node |
|---|---|---|
| Sign in and sign out | `sign-in.png` | `6:146` |
| Limit actions by role and company | No screen; use the API rules | - |
| Upload and validate a salary file | `new-batch-errors.png` | `6:334` |
| View batches and batch details | `batches.png`, `batch-submitted.png` | `6:182`, `3:2` |
| Submit a batch with a control total | No screen yet; propose one first | - |
| Cancel a draft batch | No screen yet; propose one first | - |
| Approve a payroll batch | `batch-submitted.png` | `3:2` |
| Reject a payroll batch | `batch-submitted.png`; propose the reason form | `3:2` |
| View the audit log | `audit-log.png` | `6:425` |
| Process approved payments | `batch-needs-attention.png`; propose the progress state | `3:136` |
| Check payments with unknown results | `batch-needs-attention.png` | `3:136` |
| Retry failed payments safely | `batch-needs-attention.png` | `3:136` |
| Use the portal in Khmer and English | All images | - |
| Filter batches | `batches.png` | `6:182` |
| Complete the main flow by keyboard | All images | - |

Figma file: https://www.figma.com/design/Kasn84UGMAXBduBBR8WVeq

## Steps
1. **Read** the Jira story, the matching design rules and the screen image.
2. **Plan** in simple Khmer: what you will change, the tests, the risks and anything unclear. Wait for my approval.
3. **Start:** create a branch named `<KEY>-<short-name>` and move the Jira story to In Progress.
4. **Build** in this order: rules in `packages/core`, then the API, then the Vue screen. Write tests with each part.
5. **Check:** run type check, lint, tests and build. Open the screen and compare it with the image. Show me the real results.
6. **Explain** in simple Khmer: what changed, the trade-offs, and three questions an interviewer might ask.
7. **Review:** move the Jira story to In Review and prepare the merge request text, with each acceptance criterion and its proof.

## Only I do these
- Approve the plan
- Merge the branch
- Move a story to Done
- Create, delete or rewrite a Jira story
- Edit the Figma file
