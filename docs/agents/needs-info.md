# Needs Info

A workflow, `.github/workflows/needs-info.yml`, looks after issues that wait for an answer. It does part of the lifecycle in `triage-labels.md`. Where the two files differ, follow this one.

## Asking a question

The workflow only sees replies made after `needs-info` was added, so the order matters:

1. Post the question as a comment, and ask for the answer as a comment too.
2. Make any other changes to the issue, such as a clearer title.
3. Check whether an answer has already arrived.
   - **If it has**, don't add `needs-info`: the workflow would miss that answer, and could close the issue. Tell the maintainer, who decides which label the issue gets.
   - **If it hasn't**, replace the issue's triage label with `needs-info`, as the very last step. Use two commands, one after the other. If one command makes both changes, a bot's comment can later look like a reply:

     ```sh
     gh issue edit <number> --remove-label <old label>
     gh issue edit <number> --add-label needs-info
     ```

## While it waits

- **Any comment by a person counts as a reply**, even the maintainer's. So does editing an older comment, and most other changes, such as a new title or label.
- **To ask a follow-up question or edit a comment**, replace `needs-info` with `needs-triage` first, which doesn't need the maintainer's agreement. Then follow the steps above again.
- **Editing the description, or a bot's comment, doesn't reliably count as a reply.** It may only restart the 14 days.

## What the workflow does

It runs once a day, and doesn't need the maintainer's agreement for these changes:

- **After a reply**, it replaces `needs-info` with `needs-triage`.
- **After at least 14 days with no reply**, it closes the issue as not planned, with a comment that says why and how to continue.
- **On closed issues**, it removes any `needs-info` or `needs-triage` label that's left. An issue it closes itself usually keeps `needs-info` until the next day's run.

It doesn't notice replies on issues that are already closed. It skips locked issues completely, even after a reply, so change their labels by hand. Only the maintainer reopens an issue, as `triage-labels.md` says.
