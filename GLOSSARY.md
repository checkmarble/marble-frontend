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
A planned role-based step where every decision from a non-validator awaits a validator. Distinct from a tentative review, which is a reviewer's own choice on one hit. It applies to screening decisions and to filing a SAR.
_Avoid_: Tentative review (for this meaning), L2 review

## Case workflow

**Escalation**:
Moving a case, unassigned, into the escalation inbox of its current inbox.
_Avoid_: Transfer, reassignment

**Escalation inbox**:
The inbox an inbox's cases go to when escalated. An inbox without one cannot escalate.

## Suspicious activity reports

**SAR**:
A suspicious activity report that an analyst prepares from a case, in one format, to send to a financial intelligence unit. A case has at most one Pending or In review SAR.
_Avoid_: SAR report, declaration, report

**Pending**:
The state of a SAR being prepared, from its creation until it is sent for validation or filed.
_Avoid_: Draft (as a state), in progress, open

**In review**:
The state of a SAR waiting for a validator. The validator files it or sends it back to Pending.
_Avoid_: In validation, waiting

**Filed**:
The state of a SAR the regulator has received, recorded with the regulator's receipt reference, the filing date and its acknowledgment of receipt. A Filed SAR is frozen as the version that was sent.
_Avoid_: Sent, submitted, completed, done

**Cancelled**:
The state of a SAR dropped before filing. It stays in the case's history.
_Avoid_: Deleted, discarded, abandoned

**Complement**:
A SAR that adds to a Filed SAR of the same case and refers to it by its receipt reference.
_Avoid_: Amendment, correction, follow-up

**Legacy SAR report**:
The older, manual SAR feature, which SAR generation replaces. Organizations with the Case Agent see "Create SAR" in its place.
_Avoid_: SAR

**Format**:
The regulator's file specification that a SAR follows, identified by family, country and version (e.g. TRACFIN · ERMES 1.4.0).
_Avoid_: template, declaration format

**Format parameters**:
Values an organization sets once per format family, such as its regulator identifier and declarant, and that are copied into every SAR of that format.
_Avoid_: SAR settings, org settings

**Inputs**:
The first step of a SAR: the case material selected for the SAR, objects table by table, then documents. Inputs only select; missing values are filled in Draft & edit.
_Avoid_: mapping, related objects

**Pivot**:
The object a case is about, usually a customer or an account. The Inputs offer it as a candidate and label it.

**Context-only object**:
An object the Case Agent reads to write the draft but that is not reported in the SAR, such as an object linked to a selected one. The analyst can move it into the report or remove it.
_Avoid_: hidden object, background object

**Input text**:
The analyst's free-text account of what they saw and what the customer said, which today's Case Agent copies into the narrative. It is temporary: the Structured context replaces it.
_Avoid_: analysis, free-text context, comments

**Structured context**:
The SAR's narrative in two sections, Analysis (the facts and why they are suspicious) and Actions (what the institution did), the same for every format.
_Avoid_: narrative, exposé des faits, analyse

**Draft & edit**:
The second step of a SAR: the Case Agent writes the draft from the inputs, then the analyst reviews and corrects it.

**Review & file**:
The third step of a SAR: the analyst reads the generated file and its check against the format's schema, gives confidence ratings, and sends the SAR for validation or records that it was filed.
_Avoid_: Validate & file

**Draft**:
What the Case Agent writes in Draft & edit from the inputs: the SAR's facts and its narrative. Never a SAR state.

**Fact**:
One piece of information about the suspicion, such as a person's date of birth or role, named the same way whatever the format. Its allowed values can come from the format's code list.

**Code list**:
A format's list of allowed values for a fact, each with the code the regulator expects and the label it publishes, in the regulator's language. It can include an "unknown" code and "other" codes that need a free-text precision.
_Avoid_: enum, referential, options

**Field**:
One slot of a format, such as TRACFIN's `dateNaissance`, filled from a fact or typed in.

**AI confidence**:
How sure the Case Agent is of a value it wrote.

**Confidence rating**:
How sure a person is of one section of a SAR (High, Medium or Low), given at Review & file. A validator's rating sits next to the analyst's.
_Avoid_: Confidence index, AI confidence (for this meaning)

**Case Agent**:
Marble's AI assistant, which drafts the SAR and asks the analyst questions it cannot answer from the case.
_Avoid_: AI, agent, copilot

**Question**:
A request from the Case Agent for a decision or a value it could not settle, often with ready-made answers to pick from.

**Human value**:
A value in a SAR that a person typed or confirmed. The Case Agent never overwrites it.
_Avoid_: manual value

**Blocking issue**:
A problem in a SAR that prevents producing the file for the regulator, such as a missing required value or a value the format rejects.

**Warning**:
A problem in a SAR worth fixing that does not prevent filing.
