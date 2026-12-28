# Design process

## What

Rework how a cspell feature is designed: the [guide](../../feature-design.md), the [design
questions](../../design-questions.md), the `feature-design` skill, and the other text that says when to suggest a
design. The rework covers how a design is discussed, written down, kept, handed over, and reviewed, and when and where
one is written.

## Why

Over several features, designing with coding agents went wrong in the same ways:

- **The work lost its direction.** A session followed the steps, and forgot what was being built.
- **Questions came before background.** The maintainer was given options to pick from before having what was needed to
  answer.
- **Choices became fixed.** A choice made only so the work could continue was later treated as final, even when new
  information showed a better one.
- **Building started before there was a design.** A pull request was opened as soon as one question was answered. Those
  pull requests had to be closed.
- **A design was lost in a handover.** It was clear in the session that worked it out, and unclear to the one
  that had to build it.
- **A builder built without understanding.** It was given instructions and built them, without considering whether they
  were the right thing to build. The code that results lowers the quality of the repository. The effect compounds: the
  lower the quality, the more the next session has to guess.
- **What a builder optimized for was hidden.** One session optimized for a single copy of a data structure. It removed
  one of two structures because they had the same signature. The two had different purposes and different audiences.
- **Updating the documents each time the code changed took a lot of time, and added little.**

The current guide leads to some of this. It moves forward by settling a list of questions. It has one kind of decision.
It doesn't say who keeps the documents.

## Overview

A design is worked out in a discussion between the maintainer and a coordinator. The coordinator is the person or the
coding-agent session that holds the design. The discussion goes in this order:

1. **The what and the why.** What is being built or changed, and why.
2. **The shape.** The parts of the design, its structure, and which parts matter.
3. **The details.** Only the ones that matter, once the shape is agreed.

The order isn't strict. A detail can come up early. It gets noted, and the discussion goes back to where it was.

The work produces two documents. The design holds what is being built and why. The working notes hold where the work
stands. The coordinator keeps both. Builders, the sessions or people who write the code, work from them and report back.

The parts:

- [The discussion](#the-discussion)
- [The design and the working notes](#the-design-and-the-working-notes)
- [The coordinator and the builders](#the-coordinator-and-the-builders)
- [Reviews and edge cases](#reviews-and-edge-cases)
- [When to suggest a design](#when-to-suggest-a-design)
- [Where a design lives](#where-a-design-lives)

## The discussion

**It's a discussion, not an interview.** The coordinator explains how things work today before it asks anything. An
answer given without the background is a guess, and a list of questions hides what the design is for.

**The what and the why stay in use.** They are settled first, and every later step is checked against them. Most
corrections in past designs went back to "what are we trying to do here?"

**The shape is discussed, not picked from a list.** The discussion stays on what is being built, its structure, and its
parts. Ways to build it come up during the discussion, as examples. They are noted as ideas. One is agreed when it needs
to be, not because a step says to choose one. Comparing approaches made an early choice look final.

**Several rounds are fine.** A good design is found together, and that takes several rounds. Finding the right concept
often makes the rest clear.

## The design and the working notes

**The design holds the what, the why, and what was agreed about structure and shape.** Its wording is clear and
definite, so someone can build from it. If the design is right, building doesn't change it.

**A design states its scope, what the work optimizes for, and what the structure it touches is for.** A builder that
isn't told one of them decides it, and doesn't say what it decided.

- **The scope.** How far the change reaches: a focused change, or a broader one.
- **What the work optimizes for.** It can be correctness, the smallest change, or something else.
- **What the structure is for.** The code shows the shape of a structure, not its purpose. Two data structures with the
  same signature can have different purposes, such as one for reading and one for writing. A layer can exist to separate
  concerns, so that the higher levels don't depend on the details of the lower ones.

**A design is written for a competent, experienced engineer.** The reader knows data structures, algorithms, memory
management, and the concepts of TypeScript, and makes the usual trade-offs without help. A design can refer to a
concept, or point toward one. It doesn't teach it.

**A design uses the terms.** These are the terms of software, of spell checking and grammar, and of documentation. The
design doesn't explain them. A term is more exact than a description that avoids it.

**An idiom or shorthand is checked before it goes into the design.** Shorthand comes up in a discussion, and that's fine
in the chat. The check is whether readers will know it. If they won't, the term or plain words replace it. Most readers
aren't native English speakers. They know the terms, and an idiom makes them guess.

**A design can have a section for its terms.** It says what a word means in that design, when the word could mean
several things. For example, in a design about reading files, "encoding" covers a character encoding and a binary
format, and nothing else.

**A name goes in the design when the name is part of what is being designed.** That covers what a published package
exposes, such as a class, an interface, a function, or a constant, and a config option or a CLI flag. It also covers an
internal class or structure that the design is about. Other internal names, such as variables, helper functions, and
private classes, go in the working notes. In a design they read as fixed. A builder follows them as a detailed
specification, and every rename in the code becomes a change to the design.

**The working notes are a snapshot of where the work stands.** They hold what the design leaves out. Each entry says
which kind it is:

- **An idea:** something that came up. It isn't agreed.
- **A working choice:** the choice for now, made so the work can continue. It can be reopened at any time, without
  giving a reason.
- **A decision:** agreed and firm, about how the feature is built.

They also hold the open questions, what is left to do, and who is building what.

**Where an agreed thing goes depends on what it's about, not on how firm it is.** What is being built, its structure,
and its shape go in the design. How it's built goes in the notes, as a decision.

**The notes exist so the work can continue without its coordinator.** When a coordinator is no longer available, another
one takes over from the design and the notes. That is also the test for the notes: a new coordinator can continue from
them. They don't need to be better than that.

**A snapshot can be merged.** A design that has most of its pieces but isn't final is fine to merge. The work continues
in the next pull request. An open pull request is also a good place to keep work in progress.

**Finished notes can be deleted.** When the feature is finished, the notes are no longer needed. What was built, and
why, is in the design. How it was built is in the code.

## The coordinator and the builders

**One coordinator keeps the design and the notes.** Several builders can work at the same time. If each one edited the
notes, the notes would be spread over their pull requests, or builders would change each other's. With one coordinator
editing the documents, neither happens.

**The coordinator makes minor changes, and raises a change of direction with the maintainer.** It changes the working
notes as builders bring more information: it adds to them, removes from them, and clarifies them. It makes minor changes
to the design, such as fixing the wording. A change that affects the overall design, or the overall approach, goes back
to the maintainer for review.

**A builder is given the whole design and the working notes, and is told which part to work on.** The design and the
notes give the direction.

**The design and the notes apply when the handover message differs from them.** The builder tells the coordinator about
the difference. The coordinator corrects the message, or updates the documents.

**A builder doesn't build what it doesn't understand.** When the scope or the design is unclear to it, it stops and
works out its understanding. Then it sends that to the coordinator, and asks whether it matches. Building from
instructions, without considering whether they are the right thing to build, produces low-quality code.

**A builder stops and goes back to the coordinator when it sees a sign that it is no longer considering the overall
structure.** The signs:

- a change that makes a higher level depend on the details of a lower one;
- two things about to be merged because they have the same shape;
- one more parameter added to a chain of calls, where a field in the options already passed would do;
- repeated changes to get a test to pass, without looking at the overall problem.

**A builder says what its approach optimizes for, when it proposes or reports one.** Otherwise it shows only in the
result.

**A builder reports to the coordinator by message.** The coordinator checks the report against the design, and updates
the notes. The design doesn't need to follow every code change.

**A builder builds from the design and the notes, working choices included.** Building is often what shows whether a
choice was right. When it shows a better one, the builder switches and reports it. When the change touches the design,
the builder asks the coordinator first.

## Reviews and edge cases

**Reviewers aren't restricted.** They look at how the feature is built, raise edge cases, and can be strict about
details. A reviewer limited to the what and the why would find less.

**The session that owns the work decides on each finding.** It fixes a finding that is right, and says why when one is
wrong. It doesn't pass findings on undecided. When it's unsure, or the finding challenges the design, it asks the
coordinator. The coordinator handles a challenge to the design, because it keeps the design. The session that owns the
work passes a finding to the maintainer only when it can't resolve it.

**An edge case is checked before time is spent on it.** The owning session first checks whether the case can happen in
cspell. If it can't, the session says so, and doesn't build for it. If it can, the session says how, and shows the code
when it asks for a decision. A real case that doesn't change a decision is recorded in the notes: a builder reports it
to the coordinator.

## When to suggest a design

**A design is still the maintainer's choice.** A session doesn't start one unasked.

**A session pauses and suggests one when it sees a sign.** It stops that part of the work, and waits for an answer. The
signs:

- a public choice that is hard to undo, with more than one reasonable answer;
- work that another session is about to take over or build;
- work that takes several pull requests, or several builders;
- design questions that keep coming up while building.

When a session suggested a design in one line and then continued, building started before the design.

**A design can be small.** A small design is still a folder with a `README.md`.

## Where a design lives

**A design lives with what it affects.** A design about one package lives in that package, under
`packages/<package>/docs/designs/`. Any other design, such as one that changes several packages, lives under
`docs/designs/` at the root of the repo. The structure is the same at both levels.

**A design is a folder.** The folder is named for the feature. It holds a `README.md`, which is the design, and any file
that supports the design. The working notes are one of those files, `working-notes.md`. One file for the design and the
notes together didn't work: a session couldn't tell which part it owned, and which part could change.

**A design isn't a description of how something works.** A description, such as how a package handles encodings, comes
from the design and the code together, and it follows the code. It lives in the `docs/` folder, next to `designs/`.
