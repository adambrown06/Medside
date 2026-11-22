# Architecture

**AI finds evidence. Code verifies it and calculates the score. Faculty decide.**

```
consent -> voice -> note -> scoring -> faculty review -> feedback
                                             |
                                   consented export
```

| Module | Owns | Swap or extend by |
|---|---|---|
| `core` | Data contracts, settings, storage | Change `DATABASE_URL` |
| `cases` | Loading scenarios and rubrics | Adding YAML files |
| `voice` | Calls and transcripts | Implementing `VoiceProvider` |
| `scoring` | Evidence, verification, scores | Implementing `Scorer`, adding a rule |
| `encounters` | Lifecycle and state | |
| `review` | Faculty decisions | |
| `research` | Consent and export | |

## Rules the code enforces
1. Credited items need a real quote, spoken or written by the student, at the cited place.
2. Failed evidence is flagged and blocks release until faculty decide.
3. Only items marked `taught_in`, in an approved rubric, count toward a score.
4. Students see expectations first, and feedback only after release.
5. The voice vendor receives a `Persona`, which has no scoring key.
6. AI results are never overwritten; faculty edits sit beside them.
7. Human sessions and licensing export are off by default.
8. Export needs release, matching consent, and de-identification confirmed by faculty.

## Known limits
- One shared faculty code and no rate limiting: local demos only.
- A verified quote proves the words were said, not that the AI judged them correctly.
- Spoken names are not scrubbed automatically.
- Withdrawal blocks future exports; it cannot recall files already exported.
- Case, rubrics and templates are unreviewed drafts.
