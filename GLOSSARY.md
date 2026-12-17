# Marble

Marble lets compliance teams detect risky activity with scenarios and screenings, then investigate the alerts in cases.

## Scenarios

**Iteration**:
One state of a scenario's content (trigger, rules, score thresholds, schedule, screenings). Every iteration is either a draft or a version.
_Avoid_: Version (for the general sense)

**Draft**:
An editable, unnumbered iteration, started from an existing iteration or from scratch.

**Version**:
A numbered, immutable iteration, created by committing a draft.
_Avoid_: Release, commit, draft (once committed)

**Live version**:
The version currently published, the one producing the scenario's decisions. A scenario has at most one.
_Avoid_: Active iteration, production version

**Publication**:
The act of making a version live, or of taking the live version down. A version can be published several times.
_Avoid_: Deployment, activation (for the record itself)

**Version note**:
The author's account of what a version changes and why, written when the draft is committed.
_Avoid_: Changelog, release note, commit message

**Iteration diff**:
What differs between two iterations of the same scenario, at the iteration level and rule by rule.
_Avoid_: Comparison, changeset

**Change summary**:
A generated, factual digest of an iteration diff. It is never stored as, or substituted for, a version note.
_Avoid_: Auto note, generated changelog

## Screening review

**Hit**:
A screening match awaiting or having received a reviewer's decision: Hit (confirmed hit) or No hit.
_Avoid_: Item, alert (for a single match)

**Tentative review**:
A reviewer's non-binding Hit or No hit on a pending hit, always carried by a comment. The hit stays pending until another reviewer confirms it, and the case is escalated for that confirmation. A hit has at most one active tentative review; a newer one replaces it.
_Avoid_: Comment review, annotation, draft decision

**Validation**:
A planned role-based step where every decision from a non-validator awaits a validator. Distinct from a tentative review, which is a reviewer's own choice on one hit.
_Avoid_: Tentative review (for this meaning)

## Case workflow

**Escalation**:
Moving a case, unassigned, into the escalation inbox of its current inbox.
_Avoid_: Transfer, reassignment

**Escalation inbox**:
The inbox an inbox's cases go to when escalated. An inbox without one cannot escalate.
