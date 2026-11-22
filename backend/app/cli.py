import argparse
from pathlib import Path

from app.cases.library import Library
from app.core.config import Settings
from app.fixtures import load, load_all
from app.scoring import engine
from app.scoring.fake import FakeScorer
from app.scoring.rules import RULES


def validate(settings: Settings) -> None:
    library = Library(settings.content_dir)
    for rubric in library.rubrics.values():
        for item in rubric.items:
            if item.rule and item.rule not in RULES:
                raise SystemExit(f"{rubric.id}/{item.id}: unknown rule {item.rule}")
            if item.rule and item.source != "transcript":
                raise SystemExit(f"{rubric.id}/{item.id}: rules only read transcripts")
    for case_id in load_all(settings.content_dir):
        library.case(case_id)
    print(f"OK: {len(library.cases)} case(s), {len(library.rubrics)} rubric(s)")


def score(settings: Settings, path: Path, scorer_name: str, repeat: int) -> None:
    fixture = load(path)
    library = Library(settings.content_dir)
    case = library.case(fixture.case_id)
    rubrics = library.rubrics_for(case)
    if scorer_name == "claude":
        from app.scoring.claude import ClaudeScorer

        scorer = ClaudeScorer(settings.scorer_model)
    else:
        scorer = FakeScorer(fixture.results)
    cards = [engine.run(scorer, case, rubrics, fixture.turns, fixture.note) for _ in range(repeat)]
    for r in cards[0].results:
        quote = f'  "{r.evidence[0].quote}"' if r.evidence else ""
        print(f"{r.status:10} {r.item_id}{quote}{'  ! ' + r.flag_reason if r.flag_reason else ''}")
    for d in cards[0].domains:
        value = f"{d.earned:g}/{d.possible}" if d.possible else "not scored (nothing approved)"
        print(f"{d.domain}: {value}")
    if repeat > 1:
        per_item = zip(*[[r.status for r in c.results] for c in cards], strict=True)
        stable = [len(set(s)) == 1 for s in per_item]
        print(f"identical across {repeat} runs: {sum(stable)}/{len(stable)} items")


def probe(settings: Settings, case_id: str | None) -> None:
    from app.voice.probe import audit_payload_isolation

    library = Library(settings.content_dir)
    case_ids = [case_id] if case_id else sorted(library.cases)
    failed = False
    for cid in case_ids:
        case = library.case(cid)
        report = audit_payload_isolation(case, library.rubrics_for(case))
        status = "PASS" if report.passed else "FAIL"
        print(f"{status} {report.case_id} ({len(report.findings)} findings)")
        for finding in report.findings:
            print(f"  - {finding}")
        if not report.passed:
            failed = True
    if failed:
        raise SystemExit(1)


def main() -> None:
    p = argparse.ArgumentParser(prog="crs")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("validate")
    pr = sub.add_parser("probe")
    pr.add_argument("case_id", nargs="?", default=None)
    s = sub.add_parser("score")
    s.add_argument("fixture", type=Path)
    s.add_argument("--scorer", choices=["fake", "claude"], default="fake")
    s.add_argument("--repeat", type=int, default=1)
    args = p.parse_args()
    settings = Settings()
    if args.cmd == "validate":
        validate(settings)
    elif args.cmd == "probe":
        probe(settings, args.case_id)
    else:
        if args.repeat < 1:
            p.error("--repeat must be at least 1")
        score(settings, args.fixture, args.scorer, args.repeat)


if __name__ == "__main__":
    main()
