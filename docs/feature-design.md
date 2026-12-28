# Designing a feature

A design helps you think a feature through before and while you build it. It holds what is being built or changed, why
it's needed, and what was agreed about its structure and shape. It's for whoever builds the feature, for the people who
review it, and for anyone who later wonders why it's shaped the way it is.

A design doesn't describe how the code behaves. The code, tests, and docs are the source of truth, and most readers
assume a design is out of date. It isn't a contract either: when building or using a feature shows a better answer,
change the design.

A design is worked out in a discussion between the maintainer and a coordinator. The coordinator is the person or the
coding-agent session that holds the design. The work produces two documents:

- **The design** holds what is being built, and why.
- **The working notes** hold where the work stands.

The coordinator keeps both. Builders, the sessions or people who write the code, work from them and report back.

The parts of this guide:

- [When to suggest a design](#when-to-suggest-a-design)
- [The discussion](#the-discussion)
- [The design](#the-design)
- [The working notes](#the-working-notes)
- [The coordinator and the builders](#the-coordinator-and-the-builders)
- [Reviews and edge cases](#reviews-and-edge-cases)
- [Where a design lives](#where-a-design-lives)
- [Keep security details out](#keep-security-details-out)
- [When the feature is finished](#when-the-feature-is-finished)
- [Changing a design later](#changing-a-design-later)
- [Designs and RFCs](#designs-and-rfcs)
- [With Claude Code](#with-claude-code)

## When to suggest a design

A design is the maintainer's choice. A session doesn't start one unasked. A reviewer can suggest one.

A session pauses and suggests a design when it sees a sign. It stops that part of the work, and waits for an answer.
The signs:

- a public choice that is hard to undo, with more than one reasonable answer;
- work that another session is about to take over or build;
- work that takes several pull requests, or several builders;
- design questions that keep coming up while building.

A suggestion followed by more building puts the code before the design.

In cspell, the public choices that are hard to undo are mostly these:

- a config option's name, shape, default, or where it can be set
- a CLI command or flag
- a change to what gets flagged, or to how config files are resolved and merged
- a change to the public API of a published package
- a command that writes to users' config files or dictionaries

A design can be small. A small design is still a folder with a `README.md`.

When none of the signs applies, skip a design for bug fixes, refactors, dependency updates, and changes whose behavior
is already fully specified.

## The discussion

The discussion goes in this order:

1. **The what and the why.** What is being built or changed, and why.
2. **The shape.** The parts of the design, its structure, and which parts matter.
3. **The details.** Only the ones that matter, once the shape is agreed.

The order isn't strict. A detail can come up early. It gets noted, and the discussion goes back to where it was.

It's a discussion, not an interview. The coordinator explains how things work today before it asks anything. An answer
given without the background is a guess. A list of questions hides what the design is for. Several rounds are fine: a
good design is found together, and finding the right concept often makes the rest clear.

The [design questions](./design-questions.md) are background for the discussion. They list cspell's fixed rules,
and where its hard-to-undo choices are. They aren't a list to work through.

### The what and the why

Look at the issue and the code first, so the what and the why rest on facts.

Then state the what: what are we building or changing, and where does it stop? Keep it to one or two sentences, and
leave out how it will work.

- When a feature starts as a problem, name what has to be built or changed to solve it.
- When it starts as a solution ("we need an option"), name what the solution would add or change. The solution itself is
  one way to build it, and is noted as an idea.

Next, get to the why. Ask "why?" until you reach the reason: who is affected, and what goes wrong for them today. If the
why shows that the what is wrong, change the what. For a security feature, the why is what users gain: see
[Keep security details out](#keep-security-details-out).

The what and the why stay in use. Every later step is checked against them. When the discussion loses its direction, the
question that brings it back is "what are we trying to do here?"

### The shape

The shape is the structure of what is being built: what a user writes (the config or the command line), what cspell
does, the parts, and which parts matter. A part is a piece of the feature that can be discussed on its own, such as a
config option, a CLI flag, or how a setting merges across config files.

The shape is discussed, not picked from a list. The discussion stays on what is being built. Ways to build it come up as
examples, and are noted as ideas. One is agreed when it needs to be, not because a step says to choose one. Comparing
approaches side by side makes an early choice look final.

### The details

Discuss a detail when it matters: when it's hard to undo once it ships, or when it could change the shape. The rest
don't need a discussion. They are settled while building, and recorded in the working notes as working choices.

When a detail shows that the shape is wrong, go back to the shape. Then check the details that depend on what changed.

When a question is easier to answer by building or trying something, build. Building is often what shows whether a
choice was right.

## The design

The design holds the what, the why, and what was agreed about structure and shape. Its wording is clear and definite, so
someone can build from it. If the design is right, building doesn't change it.

### What a design states

A design states three things. A builder that isn't told one of them decides it, and doesn't say what it decided.

- **The scope.** How far the change reaches: a focused change, or a broader one.
- **What the work optimizes for.** It can be correctness, the smallest change, or something else.
- **What the structure it touches is for.** The code shows the shape of a structure, not its purpose. Two data
  structures with the same signature can have different purposes, such as one for reading and one for writing. A layer
  can exist to separate concerns, so that the higher levels don't depend on the details of the lower ones.

### How a design is written

- **For a competent, experienced engineer.** The reader knows data structures, algorithms, memory management, and the
  concepts of TypeScript, and makes the usual trade-offs without help. A design can refer to a concept, or point toward
  one. It doesn't teach it.
- **With the terms.** These are the terms of software, of spell checking and grammar, and of documentation. The design
  doesn't explain them. A term is more exact than a description that avoids it.
- **Without unchecked idioms or shorthand.** Shorthand comes up in a discussion, and that's fine there. Before it goes
  into the design, check whether readers will know it. If they won't, use the term or plain words. Most readers aren't
  native English speakers. They know the terms, and an idiom makes them guess.
- **With a section for its terms, when it needs one.** It says what a word means in this design, when the word could
  mean several things. For example, in a design about reading files, "encoding" covers a character encoding and a binary
  format, and nothing else. A term used across the repo goes in the [glossary](./glossary.md).
- **With a name only when the name is part of what is being designed.** That covers what a published package exposes,
  such as a class, an interface, a function, or a constant, and a config option or a CLI flag. It also covers an
  internal class or structure that the design is about. Other internal names, such as variables, helper functions, and
  private classes, go in the working notes. In a design they read as fixed. A builder follows them as a detailed
  specification, and every rename in the code becomes a change to the design.

### The layout

A design has no fixed template. This layout fits most features:

```markdown
# <Feature>

## What

<What we're building or changing, and its boundaries, in one or two sentences. Not how it will work.>

## Why

<The problem, who has it, and what they can't do today. A few lines.>

## Overview

<The shape: what a user writes (the config or the command line) and what cspell does. The parts, and which ones matter.>

## <Part>

<One section per part: what was agreed about it, with the reason.>
```

- Start with the what, so a reader knows what the design is about before reading why it's needed. Name something you can
  point at when the work is finished. How it will work goes in the Overview.
  - Do: "Change which config files `cspell lint` searches for and loads when a config is specified on the command line."
  - Don't: "Users aren't surprised by which config files get loaded." It doesn't say what is being built or changed.
- Add anything else the reader needs to understand the why, such as who it affects, under Why.
- Record what's out of scope only when a reader would otherwise assume the feature covers it.
- Add an example when it makes the design clearer. An example that is part of what was agreed, such as a config shape or
  a command line, changes only when the design does. An example of behavior or output goes stale as the code changes, so
  add one only when it explains the design, and don't keep it in step with the code.
- Say when a choice is only for now, such as "could be added later". Otherwise a later reader takes it as a lasting
  rule.
- Leave out what isn't agreed. Ideas and working choices go in the working notes.

## The working notes

The working notes are a snapshot of where the work stands. They hold what the design leaves out. Each entry says which
kind it is:

- **An idea:** something that came up. It isn't agreed.
- **A working choice:** the choice for now, made so the work can continue. It can be reopened at any time, without
  giving a reason.
- **A decision:** agreed and firm, about how the feature is built.

The notes also hold the open questions, what is left to do, and who is building what.

Where an agreed thing goes depends on what it's about, not on how firm it is. What is being built, its structure, and
its shape go in the design. How it's built goes in the notes, as a decision.

The notes exist so the work can continue without its coordinator. When a coordinator is no longer available, another one
takes over from the design and the notes. That is also the test for the notes: a new coordinator can continue from them.
They don't need to be better than that.

```markdown
# <Feature>: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the feature is finished. The code is the
source of truth.

## Where the work stands

- <What is agreed, what is built, and who is building what.>

## To do

- [ ] <What's left to design or build, one item per line.>

## Open questions

- <A question that isn't answered yet, in one line.>

## Ideas

Not agreed.

- <Something that came up, such as a way to build a part.>

## Working choices

- <The choice for now, made so the work can continue.>

## Decisions

- <Agreed and firm, about how the feature is built.>

## Notes

<Names, where things live, findings, and the edge cases that can happen, grouped by part.>
```

The status line says whether the feature is in progress or finished. When the feature is finished, the notes are no
longer needed. The coordinator deletes them, or sets the status to `Status: finished` and leaves them as they are. What
was built, and why, is in the design. How it was built is in the code.

## The coordinator and the builders

One coordinator keeps the design and the notes. Several builders can work at the same time. If each one edited the
notes, the notes would be spread over their pull requests, or builders would change each other's. With one coordinator
editing the documents, neither happens.

### The coordinator

- **Makes minor changes.** It changes the working notes as builders bring more information: it adds to them, removes
  from them, and clarifies them. It makes minor changes to the design, such as fixing the wording.
- **Raises a change of direction with the maintainer.** A change that affects the overall design, or the overall
  approach, goes back to the maintainer for review.
- **Gives a builder the whole design and the working notes, and says which part to work on.** The design and the notes
  give the direction.
- **Checks a builder's report against the design, and updates the notes.** The design doesn't need to follow every code
  change.

### A builder

- **Builds from the design and the notes, working choices included.** When building shows a better choice than a
  working choice, the builder switches and reports it. When the change touches the design, the builder asks the
  coordinator first.
- **Follows the design and the notes when the handover message differs from them.** The builder tells the coordinator
  about the difference. The coordinator corrects the message, or updates the documents.
- **Doesn't build what it doesn't understand.** When the scope or the design is unclear to it, it stops and works out
  its understanding. Then it sends that to the coordinator, and asks whether it matches. Building from instructions,
  without considering whether they are the right thing to build, produces low-quality code.
- **Says what its approach optimizes for, when it proposes or reports one.** Otherwise it shows only in the result.
- **Reports to the coordinator by message.** It doesn't edit the design or the notes.

A builder stops and goes back to the coordinator when it sees a sign that it is no longer considering the overall
structure. The signs:

- a change that makes a higher level depend on the details of a lower one;
- two things about to be merged because they have the same shape;
- one more parameter added to a chain of calls, where a field in the options already passed would do;
- repeated changes to get a test to pass, without looking at the overall problem.

## Reviews and edge cases

Reviewers aren't restricted. They look at how the feature is built, raise edge cases, and can be strict about details.
A reviewer limited to the what and the why would find less.

The session that owns the work decides on each finding:

- It fixes a finding that is right, and says why when one is wrong. It doesn't pass findings on undecided.
- When it's unsure, or the finding challenges the design, it asks the coordinator. The coordinator handles a challenge
  to the design, because it keeps the design.
- It passes a finding to the maintainer only when it can't resolve it.

An edge case is checked before time is spent on it. The owning session first checks whether the case can happen in
cspell:

- If it can't, the session says so, and doesn't build for it.
- If it can, the session says how, and shows the code when it asks for a decision.
- A real case that doesn't change a decision is recorded in the notes: a builder reports it to the coordinator.

## Where a design lives

A design lives with what it affects:

- A design about one package lives in that package, under `packages/<package>/docs/designs/`.
- Any other design, such as one that changes several packages, lives under `docs/designs/` at the root of the repo.

The structure is the same at both levels.

A design is a folder, named for the feature by a short kebab-case slug, such as `ignore-regex-per-language`:

- `README.md` is the design.
- `working-notes.md` holds the working notes.
- Any other file that supports the design goes in the folder too. When a part of the design can be read on its own, it
  gets its own file, named by a slug, such as `merging.md`. The `README.md` links to it.

The design and the notes are separate files. In one file for both, a session couldn't tell which part it owned, and
which part could change.

A design isn't a description of how something works. A description, such as how a package handles encodings, comes from
the design and the code together, and it follows the code. It lives in the `docs/` folder, next to `designs/`.

For a design under the root `docs/designs/`, add a line to the list in [`docs/designs/README.md`](./designs/README.md)
in the same PR.

Edit the files in place as the design changes. Git history keeps the earlier versions, so the files don't have to.

A snapshot can be merged. A design that has most of its pieces but isn't final is fine to merge, and the work continues
in the next pull request. An open pull request is also a good place to keep work in progress: reviewers read the design
there, not in pieces in a chat or an issue.

A design merges with a `docs:` PR, so it stays out of the release notes. A small feature can ship its design and code
together in one PR, and the code decides the PR's type. See [Pull requests](./pull-requests.md).

## Keep security details out

The design, the working notes, PRs, and commits are public as soon as they're pushed. Never write anything in them that
could help an attacker, whether against this repo or against people who use cspell:

- secrets, tokens, or credentials;
- a vulnerability that isn't fixed and released, or how to trigger one;
- a way to make cspell load or run code from a source the user didn't choose to trust;
- a weakness in the CI workflows, the release process, or the repo's settings.

An open checklist item can give one away as easily as a paragraph. Report and discuss a vulnerability privately, as
[`SECURITY.md`](../SECURITY.md) describes.

A security feature can still have a public design. Write it as what the feature gives users, such as more control over
which config code runs, not as what it prevents, such as an attacker running code.

## When the feature is finished

The coordinator finishes the design when the feature is finished. This removes working detail from the design, not the
reasons.

- Add a `tl;dr` at the top: the choices that matter, in short, plain sentences.
- Add a line saying that the code and docs are the source of truth.
- Keep each decision with its reason.
- Keep an idea that wasn't chosen only when it's a real lesson that would save the next person from repeating it, and
  write it in the decision's text. A list of rejected ideas reads as a firm ruling, and can stop a later improvement.
- Remove what only restates the code, such as internal names and internal steps. How it was built is in the code.
- Settle or drop each open question in the working notes. Open an issue only for a real problem someone would act on.
- Delete the working notes, or set their status to `Status: finished`.
- Finish each part's own file the same way, and delete one that no longer adds anything.
- Have someone new to the feature read only the design, without the code. They should be able to say what was decided,
  why, and how the decisions fit together. A missing decision or reason is a gap; a missing edge case isn't.

If the design set a rule that holds beyond this feature, add it to the [design principles](./design-principles.md) or
the doc under `docs/` where it applies. When it could affect other designs, do that in its own `docs:` PR.

After that, nothing in the feature's folder is left to do.

## Changing a design later

Update a design only when the design changes: a decision, or the reason for it. Don't update it because the code
changed. A fix for an edge case changes the code and its tests, not the design.

- Rewrite the decision in place. Say what showed the old choice was wrong, if that would save the next person from
  repeating it.
- When the overview changes, check the details that depend on it.
- Update the `tl;dr` when it summarizes a decision that changed.
- Delete a part that no longer applies. Git history keeps it.
- An older design that is a single file moves to a folder, as its `README.md`, when one of its decisions changes.

A change that fits in one PR updates the design, and leaves finished working notes alone. A larger change, such as a
new part or a rework over several PRs, reopens the feature:

- Set the working notes' status back to `Status: in progress`, or start working notes if there are none.
- Replace their contents with the change's checklist, open questions, and notes. Git history keeps the old ones.
- Keep the `tl;dr`, and update it as decisions change.
- Finish it again as in [When the feature is finished](#when-the-feature-is-finished).

## Designs and RFCs

[RFCs](../rfc/) are public proposals for large capabilities, discussed with users. They describe a problem and a
direction. A design works out how to build a feature, whether or not an RFC motivated it. A design based on an RFC
links to it under Why.

## With Claude Code

The `feature-design` skill runs this process, as the coordinator or as a builder. It can also check a small change for
side effects before it's built.
