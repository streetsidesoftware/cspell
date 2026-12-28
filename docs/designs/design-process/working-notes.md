# Design process: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the work is finished.

## Where the work stands

- The design is merged, in [#9946].
- The guide, the design questions, the `feature-design` skill, and the text that says when to suggest a design are
  rewritten in [#9947], by one builder. The coordinator checked the rewrite against the design.
- What is left: the open questions below, and the design's own scope.

## To do

- [ ] Merge the rewrite, [#9947].
- [ ] State in the design its own scope, and what the rework optimizes for. The design asks this of every design, and
      doesn't do it yet.
- [ ] Settle or drop each open question.

## Open questions

- Do the existing designs and their working notes stay as they are? [#9945] added a What to each of them.
- Where in a design do the scope, what the work optimizes for, and the purpose of the structure go? The same question
  is open for what's out of scope: the guide says when to record it, but not where.
- What happens when building shows that a decision in the notes is wrong? The design covers a wrong working choice, and
  a change that touches the design.
- Does a small design, such as one file in a package, have working notes? Where in a package does a design go, and what
  is the file called?
- Does the rule that a design isn't started unasked cover a person who contributes? The old guide let a person write a
  design to think before building. The design, and the new guide, speak only of sessions.
- Which word does the guide use for an agreed choice in a design? "When the feature is finished" says to keep each
  decision with its reason. In the notes, "decision" is now one kind of entry, about how the feature is built.

## Ideas

Not agreed. They came up in the discussion, or follow from it.

- After the overview changes, the coordinator restates the whole design on one screen, without being asked.
- The first pass is one message: the what, the why, and the rest of the first group of questions together. Today the
  skill takes up to four rounds for it.
- When two options are about the same, the coordinator picks one, says so, and moves on. It doesn't ask.
- A discussion has no numbered question with options. Those are for decisions.
- A firm what and why is what lets a session decide on a reviewer's finding. Without one, every finding looks equally
  valid.
- A session that finds a problem in something another session owns sends it there, and doesn't make its own fix. This
  is already done in practice. What it means to own something, and how a session comes to own it, isn't worked out.
- A coordinator can own a concept only once the concept is agreed. Before that, it can only collect findings.
- The coordinator compares what a builder says its approach optimizes for with what the design says the work optimizes
  for.

## Working choices

- The design lives under `docs/designs/design-process/`, because it changes docs and a skill that apply to the whole
  repo.
- The roles are called "coordinator" and "builder". The person who decides is called "the maintainer".
- The three kinds of entry in the notes are called "idea", "working choice", and "decision".
- Under `docs/designs/`, a design and its notes are `README.md` and `working-notes.md` in one folder, as the existing
  designs are.
- The coordinator is the one who deletes finished notes, or marks them finished and leaves them.
- The exception for a name that is the what covers the names users see: a config option, a CLI flag, and an export of a
  published package.
- The design questions stay at their path, as background for the discussion. They are no longer a list to work through.
- The sections of the guide that the design doesn't discuss are kept. "When the feature is finished" changed where it
  tied finishing the design to a builder's pull request.
- The guide's line on when to skip a design applies only when none of the signs shows. A refactor over several pull
  requests shows one.

## Decisions

- The rewrite replaces the guide, the design questions, and the skill in place. Nothing of the old process is kept next
  to it.

## Notes

The list of where the old text went against the design is removed, because that text is rewritten. Git history keeps it.

### What past designs showed

- A design that had no what and no why at the start improved its parts for a long time without agreeing what they were
  for.
- A design was worked out in one session and handed over in a note. The note left out the what, the why, and the
  concept, and listed a proposal as agreed. The session that received it built on single answers, and its pull requests
  were closed.
- A brief written by another session carried that session's own ideas as if they were agreed. Most corrections that
  followed were against ideas from the brief.
- A design that followed none of the template, one file in a package, read clearly.

[#9945]: https://github.com/streetsidesoftware/cspell/pull/9945
[#9946]: https://github.com/streetsidesoftware/cspell/pull/9946
[#9947]: https://github.com/streetsidesoftware/cspell/pull/9947
