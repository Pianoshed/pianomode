"""The 50 advanced gospel lessons: passing chords, key changes, voicings, harmony and feel."""

from music_theory.lessons import LEVELS, all_lessons, build_example, get_lesson

GOSPEL_ADVANCED = [x for x in all_lessons() if x.id.startswith("gospel-") and x.level in ("advanced", "expert")]
NEW_IDS = {
    "gospel-passing-dominants", "gospel-sharp-one-and-flat-three-diminished",
    "gospel-chromatic-bass-walkdown", "gospel-stepwise-bass-with-inversions",
    "gospel-tritone-passing-chords", "gospel-chromatic-planing-and-side-slipping",
    "gospel-3-6-2-5-turnaround", "gospel-augmented-passing-chords", "gospel-two-five-to-the-four",
    "gospel-secondary-dominants-over-inversions", "gospel-diatonic-climb-with-sevenths",
    "gospel-backdoor-passing-chords", "gospel-descending-diminished-chain",
    "gospel-suspended-passing-chords", "gospel-key-change-up-a-half-step",
    "gospel-key-change-up-a-whole-step", "gospel-modulation-by-diminished-pivot",
    "gospel-modulation-by-common-chord", "gospel-vamp-and-the-lift",
    "gospel-major-third-key-changes", "gospel-rootless-left-hand-voicings",
    "gospel-quartal-right-hand-stacks", "gospel-slash-chord-colours",
    "gospel-six-nine-and-add-nine-chords", "gospel-seconds-and-sus2-clusters",
    "gospel-thirteenth-chord-voicings", "gospel-minor-eleventh-and-ninth-chords",
    "gospel-two-hand-block-voicings", "gospel-organ-style-chords-and-pedal-bass",
    "gospel-borrowed-flat-six-and-flat-seven", "gospel-deceptive-cadences",
    "gospel-plagal-amen-and-minor-four", "gospel-turnaround-endings", "gospel-tag-endings",
    "gospel-altered-dominants-sharp-nine-and-flat-nine", "gospel-minor-key-harmony",
    "gospel-vi-ii-v-and-the-three-seven-chord", "gospel-circle-of-fifths-chains",
    "gospel-line-cliches", "gospel-the-four-chord-family", "gospel-tonic-substitutions",
    "gospel-twelve-eight-ballad-feel", "gospel-six-eight-hymn-feel",
    "gospel-shuffle-and-praise-break", "gospel-shout-rhythms-and-anticipations",
    "gospel-left-hand-bounce-and-bass-patterns", "gospel-intros-and-building-a-vamp",
    "gospel-fills-and-call-and-response", "gospel-accompanying-a-vocalist",
    "gospel-reharmonizing-a-hymn",
}


def test_all_fifty_lessons_are_in_the_catalogue():
    ids = {x.id for x in all_lessons()}
    assert len(NEW_IDS) == 50
    assert NEW_IDS <= ids


def test_they_are_advanced_or_expert_and_have_something_to_hear_and_practise():
    for lid in NEW_IDS:
        lesson = get_lesson(lid)
        assert lesson.level in ("advanced", "expert"), lid
        assert any(s.examples for s in lesson.sections), lid
        assert lesson.practice and lesson.objectives, lid
        assert "gospel" in lesson.tags, lid


def test_prerequisites_exist_come_earlier_and_are_not_harder():
    ids = [x.id for x in all_lessons()]
    for lid in NEW_IDS:
        for pid in get_lesson(lid).prerequisites:
            assert ids.index(pid) < ids.index(lid), (lid, pid)
            assert LEVELS.index(get_lesson(pid).level) <= LEVELS.index(get_lesson(lid).level), (lid, pid)


def test_every_example_builds():
    for lid in NEW_IDS:
        for s in get_lesson(lid).sections:
            for e in s.examples:
                assert build_example(e).items, (lid, e.caption)
