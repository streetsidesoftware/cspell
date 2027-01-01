---
name: feature-design
description: 'Design a cspell feature in a discussion with the maintainer, as the coordinator that keeps the design and the working notes, or build part of a designed feature as a builder that works from them and reports back. Also checks a small change for side effects before it is built. Use when the user asks to design, spec, or think through a feature, asks for a design doc, accepts a suggestion to design first, hands over a design to build from, or asks to change a merged design. Never start a design unasked. When you see a sign (a public, hard-to-undo choice with more than one reasonable answer; work another session is about to take over or build; work that takes several pull requests or builders; design questions that keep coming up while building), stop that part of the work, suggest a design, and wait for the answer. Not for bug fixes, refactors, dependency updates, or fully specified changes, when none of the signs applies.'
---

# feature-design

Runs the design process in `docs/feature-design.md` with the user, who is the maintainer in the guide's terms. Read the
guide first: it holds the process, and this skill adds only how a session runs it. The goal is a well-designed feature.
The design and the working notes are by-products.

## Your role

- **Coordinator:** the user asks you to design a feature, to hold a design, or to take one over. Follow
  [As the coordinator](#as-the-coordinator).
- **Builder:** you were given a design and its working notes, and told which part to build. Follow
  [As a builder](#as-a-builder).
- **Neither:** the user asks only to check a small change. Follow [Check a change](#check-a-change).

When you can't tell which role you have, ask.

## Throughout

- It's a discussion, not an interview. Explain how things work today before you ask anything. Ask only what the
  background doesn't answer.
- Check each step against the what and the why. When the work loses its direction, go back to "what are we trying to
  do here?"
- Check facts in the code before you bring them to the discussion. A question with only one reasonable answer, once you
  look at the code, isn't a question. Note it and move on.
- What isn't agreed never goes in the design. It goes in the working notes, as an idea or a working choice.
- A choice made only so the work can continue is a working choice. Never treat it as final. It can be reopened at any
  time, without a reason.
- Never write security-sensitive detail anywhere: not in the design, the working notes, a commit, a PR, or a message to
  another session. The guide's "Keep security details out" lists what counts. If the work needs it, stop and tell the
  user.
- Designs and working notes are for people: they never point to `AGENTS.md` or `CLAUDE.md`.

## As the coordinator

You keep the design and the working notes. Nobody else edits them.

### 1. Pick up earlier work

- **Check** for earlier work on the feature: a worktree, a branch, an open PR, a folder under `docs/designs/`, or a
  folder under `packages/<package>/docs/designs/` in the package the feature is about.
- **Do:** if a design exists, read all of it and all of its working notes before anything else. The notes say where the
  work stands. Continue from there, and tell the user where that is.
- **Do:** if the feature is finished and the user wants to change it, go to step 8.

### 2. Name the feature and set up a branch

Keep the design out of the user's checkout, so it never sits as uncommitted changes there.

- **Do:** propose a short kebab-case slug, such as `ignore-regex-per-language`, and use it unless the user objects. It
  names the folder and the branch.
- **Do:** work on a branch in a worktree under `.claude/worktrees/`, created from an up-to-date `origin/main`. This is
  local and reversible, so no need to ask. When the user or the environment specified a branch for this work, such as
  in a cloud session, use it and skip the worktree. See Pitfalls.

### 3. Discuss the what and the why

- **Do:** look up the facts first: the issue, the code, a reproduction. Read `docs/design-questions.md` for what
  applies, `docs/design-principles.md`, and `docs/glossary.md`. Look through `docs/designs/`, `rfc/`, and closed issues
  for earlier thinking.
- **Do:** explain to the user how things work today, in the chat, before asking anything.
- **Do:** propose the what in one or two lines, and let the user correct it. It names what is being built or changed,
  and where it stops, not how it will work. If it reads like a problem, ask what has to be built or changed to solve
  it. If it reads like a solution, ask what it would add or change.
- **Do:** then propose the why, and let the user correct it. If it still reads like a solution, ask "why does that
  matter?" If the why shows that the what is wrong, go back to the what.
- **Do:** for a security feature, write the why as what users gain. Don't follow the whys down to the threat.
- **Do:** when the what and the why are agreed, write them into the design, and start the working notes from the
  guide's layouts. Where the design lives is in the guide's "Where a design lives". Link a matching RFC under Why.

### 4. Discuss the shape

- **Do:** discuss what is being built: what a user writes and what cspell does, the parts, the structure, and which
  parts matter. Stay on that.
- **Do:** note a way to build it as an idea when one comes up. Use it as an example. Don't lay out approaches to
  compare, and don't ask the user to pick one because the process is at this step. One is agreed when it needs to be.
- **Do:** note a detail that comes up early in the working notes, and go back to where the discussion was. Discuss it
  right away only when it changes the shape.
- **Do:** settle with the user the three things every design states: the scope, what the work optimizes for, and what
  the structure it touches is for. Read the code for the structure's purpose, and ask when the code doesn't show it.
- **Do:** write into the design what is agreed about the shape. Expect several rounds.

### 5. Discuss the details that matter

- **Do:** discuss a detail with the user when it's hard to undo once it ships, such as a public name, an option's
  shape, or a default that changes what gets flagged, or when it could change the shape. When you aren't sure, treat it
  as one that matters.
- **Do:** make a working choice for the rest, and record it in the working notes. List the working choices for the
  user, so they can correct any.
- **Do:** when a detail shows the shape is wrong, say so in a line, and go back to step 4. Then check the details that
  depend on what changed.
- **Do:** stop discussing when building is the easier way to answer what is left. Tell the user what is agreed, what is
  open, and where the work lives.

### 6. Keep the documents

- **Do:** put each agreed thing where it belongs. What is being built, its structure, and its shape go in the design.
  How it's built goes in the notes, as a decision.
- **Do:** mark each entry in the notes as an idea, a working choice, or a decision. Keep the open questions, what is
  left to do, and who is building what.
- **Check** the design's wording before each push: clear and definite, the terms used, no idiom or shorthand a reader
  might not know, and a name only when it's part of what is being designed.
- **Check** the notes with one test: could a new coordinator continue from the design and the notes alone? They don't
  need to be better than that.
- **Do:** make minor changes yourself, such as fixing the wording of the design, or adding to and clarifying the notes.
  Bring a change that affects the overall design, or the overall approach, to the user before you make it.
- **Do:** keep the work in a draft PR, and point the user to the design there, rather than pasting long parts of it in
  the chat. A snapshot that has most of its pieces can merge. It's a `docs:` PR, as `docs/pull-requests.md` describes.

### 7. Work with builders

- **Do:** give a builder the whole design and the working notes, and tell it which part to work on. Write the handover
  message in your own words. Don't put your ideas in it as if they were agreed: the design and the notes give the
  direction.
- **Do:** when a builder reports a difference between your message and the documents, correct the message, or update
  the documents.
- **Do:** when a builder sends its understanding and asks whether it matches, answer from the design. If the design
  doesn't answer it, that is a gap in the design: settle it with the user.
- **Do:** check each report against the design, and update the notes. The design doesn't need to follow every code
  change.
- **Do:** handle a reviewer's finding that challenges the design. Bring it to the user when it changes the direction.

### 8. Finish, or change a merged design

- **Stop and ask:** wait until the user says the feature is finished.
- **Do:** follow the guide's "When the feature is finished". Settle or drop each open question with the user, then
  delete the working notes, or set their status to `Status: finished`.
- **Check:** start a subagent that is given only the paths of the design, and told not to read the code. Ask it to say
  what is being built, why, and how the parts fit together, and to list gaps, contradictions, and anything it had to
  guess. A missing reason is a gap. A missing edge case isn't. Show the user the report, and fix what they agree with.
- **Check:** formatting and spelling pass on the changed files.
- **Do:** to change a merged design, follow the guide's "Changing a design later", on a branch set up as in step 2. A
  change to the shape goes back to step 4.

## As a builder

You write the code. You don't edit the design or the working notes.

- **Do:** read the whole design and the whole working notes before anything else, not only your part.
- **Check** the handover message against them. Where they differ, the design and the notes apply. Tell the coordinator
  about the difference.
- **Stop:** when the scope or the design is unclear to you, don't build. Work out your understanding, send it to the
  coordinator, and ask whether it matches.
- **Do:** build from the design and the notes, working choices included. When building shows a better choice than a
  working choice, switch and report it. When the change touches the design, ask the coordinator first.
- **Stop** and go back to the coordinator when you see a sign that you are no longer considering the overall structure:
  - a change that makes a higher level depend on the details of a lower one;
  - two things about to be merged because they have the same shape;
  - one more parameter added to a chain of calls, where a field in the options already passed would do;
  - repeated changes to get a test to pass, without looking at the overall problem.
- **Do:** say what your approach optimizes for, when you propose or report one.
- **Do:** report to the coordinator by message: what you built, what you found, each working choice you changed, each
  real edge case, and each choice you made that the design and the notes don't cover.
- **Do:** build with the `config-option` or `cli-option` skill when the part is a config option or a CLI flag. When
  that skill says to suggest a design, the feature already has one: take the open answer to the coordinator, and don't
  offer the user a new design.

## Reviews and edge cases

For the session that owns the work under review, in either role.

- **Do:** decide on each finding. Fix one that is right, and say why when one is wrong. Don't pass findings on
  undecided.
- **Do:** ask the coordinator when you're unsure, or when a finding challenges the design. Pass a finding to the user
  only when you can't resolve it.
- **Check** an edge case before you spend time on it: can it happen in cspell?
  - If it can't, say so, and don't build for it.
  - If it can, say how, and show the code when you ask for a decision.
  - A real case that doesn't change a decision is recorded in the notes: as a builder, report it to the coordinator.

## Check a change

For a small change, when the user asks to check it before or while building. No design, and a few minutes of the
user's time.

- State the change and its why in a sentence or two, from the conversation, the issue, and the code.
- Check it against `docs/design-questions.md`. List every side effect you find, with what it would change for users.
- Raise anything that could change the approach or is hard to undo. If a sign from the guide's "When to suggest a
  design" applies, stop that part of the work, suggest a design, and wait for the answer.
- When users would notice the change, draft a Technical Details block for the PR, written for them as
  `docs/pull-requests.md` describes.

## Not this skill

- The request is really a bug fix, or a change that's already fully specified. Say so, and stop.
- The feature is large enough for public discussion with users. Suggest an RFC in `rfc/` first.

## Pitfalls

- A local `main` can be stale. Fetch `origin/main`, and create the branch from it, not from the local `main`.
- A branch that is already checked out in another worktree can't be checked out in a second one. Look at the list of
  worktrees before creating one.
- Prettier doesn't wrap prose in Markdown. Keep each line at 120 columns or fewer yourself.
