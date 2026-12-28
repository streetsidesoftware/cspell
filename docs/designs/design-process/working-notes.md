# Design process: working notes

Status: in progress

Working notes for [the design](./README.md). They aren't kept current once the work is finished.

## Where the work stands

- The design is a first snapshot. Everything in it was agreed in the discussion it came from.
- Nothing is rewritten yet. The guide, the design questions, and the skill still describe the old process, apart from
  the What section, which is already in.
- No builder is working on it.

## To do

- [ ] Review the design snapshot.
- [ ] Settle how the rewrite lands. See the open questions.
- [ ] Rewrite the guide.
- [ ] Rewrite the design questions.
- [ ] Rewrite the `feature-design` skill.
- [ ] Find the other text that suggests a design in one line and carries on, such as the `config-option` and
      `cli-option` skills, and bring it in line.

## Open questions

- Does the rewrite replace the guide and the skill in place, or is the new process written next to the old one and
  tried on one design first?
- What happens to the parts of the guide that weren't discussed: "When the feature is finished", "Changing a design
  later", "Keep security details out", and "Designs and RFCs"?
- Do the existing designs and their working notes stay as they are? [#9945] already adds a What to each of them.
- In which section does a design record what's out of scope? The guide says when to record it, but not where.
- What applies when the message that passes work on differs from the design and the notes? The design says a builder is
  given both documents and is told its part. It doesn't cover a message that says something else.
- What happens when building shows that a decision in the notes is wrong? The design covers a wrong working choice, and
  a change that touches the design.
- Does a small design, such as one file in a package, have working notes?

## Ideas

Not agreed. They came up in the discussion, or follow from it.

- After the overview changes, the coordinator restates the whole design on one screen, without being asked.
- A message that passes work on carries the design and the notes themselves, not a summary of them.
- The first pass is one message: the what, the why, and the rest of the first group of questions together. Today the
  skill takes up to four rounds for it.
- When two options are about the same, the coordinator picks one, says so, and moves on. It doesn't ask.
- A discussion has no numbered question with options. Those are for decisions.
- A firm what and why is what lets a session decide on a reviewer's finding. Without one, every finding looks equally
  valid.
- A session that finds a problem in something another session owns sends it there, and doesn't make its own fix. This
  is already done in practice. What it means to own something, and how a session comes to own it, isn't worked out.
- A coordinator can own a concept only once the concept is agreed. Before that, it can only collect findings.

## Working choices

- The design lives under `docs/designs/design-process/`, because it changes docs and a skill that apply to the whole
  repo.
- The roles are called "coordinator" and "builder". The person who decides is called "the maintainer".
- The three kinds of entry in the notes are called "idea", "working choice", and "decision".

## Decisions

None yet about how the rewrite is done.

## Notes

### Where the current text goes against the design

Found by reading the guide, the design questions, and the skill. Named by section, since line numbers move.

- **Interview style.** The skill describes itself as an interview. Its "Decide the overview" step prescribes lettered
  options, one question at a time. "Discuss before offering options" appears only in "Work through each part".
- **A contest between approaches.** "Explore approaches" in the guide and the skill lays out two or three approaches to
  compare, and "Decide the overview" picks one. The guide also says to write the approaches under Overview while
  exploring, which puts ideas that aren't agreed in the design.
- **A wall between the levels.** The skill parks every detail question "without asking it", and says not to start on
  the details before the OK, "even for a detail that looks quick". The guide says the details start only once the
  overview is agreed.
- **One kind of decision.** Each choice is written into the design with its reason, committed, and pushed as it's
  settled. Going back is its own step, and applies only when a detail shows the overview is wrong.
- **Every question applies.** The design questions say that all the overview groups apply to every feature.
- **Builders edit the documents.** "Where it lives" in the guide says a feature built over several PRs updates its
  working notes in each one. "Stop when the code is the easier answer" in the skill says whoever builds keeps the
  working notes current, and updates the design when the code shows a decision was wrong.
- **No roles.** The text says "whoever builds" and "anyone who works on the feature". It has no coordinator.
- **Holding back.** The guide says a design is never required. The skill says never to start it unprompted, and to
  suggest it in one line. The only sign it names is a public, hard-to-undo choice.
- **One place for designs.** "Where it lives" puts every design under `docs/designs/`.
- **No merge of a design that isn't final.** The guide merges a design on its own before the feature is built, but
  never says that a design that isn't final can merge. It ties the notes' status and their last edit to the PR that
  finishes the feature.

### What past designs showed

- A design that had no what and no why at the start improved its parts for a long time without agreeing what they were
  for.
- A design was worked out in one session and passed on in a note. The note left out the what, the why, and the concept,
  and listed a proposal as agreed. The session that received it built on single answers, and its pull requests were
  closed.
- A brief written by another session carried that session's own ideas as if they were agreed. Most corrections that
  followed were against ideas from the brief.
- A design that followed none of the template, one file in a package, read clearly.

[#9945]: https://github.com/streetsidesoftware/cspell/pull/9945
