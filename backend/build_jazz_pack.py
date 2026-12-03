"""Add 20 jazz and altered-chord progressions, and a lesson for each, to the built-in data.

Run from the backend folder:  python build_jazz_pack.py
Idempotent: the new progressions and lessons are replaced if they already exist.

Everything here is original teaching text and harmonic patterns (chord functions, not any
recording or arrangement). The chords in every example are *computed* from the roman numerals with
the engine's own spelling, in several keys, so the lesson text can never disagree with the notes.
After running it, publish the new progressions as movements:  python -m scripts.seed_movements
"""

from __future__ import annotations

import json
from pathlib import Path

from music_theory.keys import Key
from music_theory.lessons import parse_lessons
from music_theory.notes import parse_note_name
from music_theory.progressions import load_templates
from music_theory.roman import chord_from_roman

ROOT = Path(__file__).resolve().parent / "music_theory" / "data"
PROG_PATH = ROOT / "progressions.json"
LESSON_PATH = ROOT / "lessons.json"

MAJOR_KEYS = ["C", "F", "Bb", "G", "Eb", "D", "A", "Ab"]
MINOR_KEYS = ["A", "D", "G", "C", "E", "F", "B"]
AWKWARD = ("Cb", "Fb", "E#", "B#", "bb", "##")


def key_of(name: str, mode: str) -> Key:
    return Key(parse_note_name(name), mode)


# Each entry: one progression plus the lesson that teaches it.
# chords: (triads, sevenths, beats)
P: list[dict] = [
    dict(
        id="jazz_alt_ii_v7s9_i", name="ii7–V7#9–Imaj7", mode="major", level="advanced", category="cadence",
        styles=["jazz", "altered", "standards"], ts=[4, 4], tempo=84, vamp="laidback",
        chords=[("ii", "ii7", 4), ("V", "V7#9", 4), ("I", "Imaj7", 8)],
        explanation="A ii-V-I whose dominant carries a sharp nine. The sharp nine sits a half step above the major third, so the chord sounds bluesy and tense before it resolves.",
        practice="Play the V7#9 with the third and the seventh in the left hand and the sharp nine on top. Listen for the clash, then let the top note fall to the third of the tonic chord.",
        lesson=dict(
            id="jazz-alt-sharp-nine-ii-v-i", title="The sharp nine ii-V-I",
            summary="Turn a plain ii-V-I into a bluesy one by adding a sharp nine to the dominant, and learn where that note wants to go.",
            objectives=["Spell a dominant seventh with a sharp nine.", "Hear the clash between the major third and the sharp nine.", "Resolve the sharp nine to the third of the tonic chord."],
            prereqs=["altered-dominants", "jazz-standards-progressions"],
            tags=["jazz", "altered", "extensions"],
            sections=[
                ("What the sharp nine is", [
                    "A dominant seventh chord has a major third. Add the sharp nine and you have a note one half step above that third. Both notes sound together, which gives the chord its sharp, bluesy edge. The same pitch is a minor third above the root, so the chord seems to be major and minor at once.",
                    "Keep the chord short and let the top note do the talking. The third and the seventh carry the harmony; the sharp nine is the colour.",
                ], "chord_alt"),
                ("Playing it in the ii-V-I", [
                    "In a ii-V-I the sharp nine is a tension that you place on the top of the V chord. On the way to the tonic it usually falls a half step or a whole step, ending on the third of the new chord.",
                    "Hold the ii chord for a bar, the V7#9 for a bar, and give the tonic two bars to settle.",
                ], "home"),
                ("Other keys", [
                    "Play it in every key you can. Start with keys where the dominant has few black keys under your hand, then move to the harder ones.",
                ], "keys"),
            ],
            practice=[("extension_identify", 4), ("progression_build", 3), ("roman_numeral", 3)],
        ),
        cap_home="The sharp nine on the dominant, then home.", cap_chord="The dominant with a sharp nine.", cap_key="The same ii-V-I with a sharp nine in {k}.",
    ),
    dict(
        id="jazz_alt_ii9_v7b13_imaj9", name="ii9–V7b13–Imaj9", mode="major", level="advanced", category="cadence",
        styles=["jazz", "altered", "extended"], ts=[4, 4], tempo=80, vamp="laidback",
        chords=[("ii", "ii9", 4), ("V", "V7b13", 4), ("I", "Imaj9", 8)],
        explanation="A ii-V-I in full colour. The flat thirteen on the dominant sits a half step above its fifth, and the nine on the ii and the I lets the top line fall smoothly: nine, flat thirteen, nine.",
        practice="Keep the nine on top of the ii chord, move it to the flat thirteen on the V, and land on the nine of the tonic. Notice how few notes actually move.",
        lesson=dict(
            id="jazz-alt-flat-thirteen-ii-v-i", title="The flat thirteen ii-V-I",
            summary="Colour the dominant with a flat thirteen and surround it with ninth chords for a smooth, modern ii-V-I.",
            objectives=["Spell a dominant with a flat thirteen.", "Link ninth chords and a flat thirteen with small steps.", "Follow the top line from the nine of the ii, to the flat thirteen, to the nine of the tonic."],
            prereqs=["altered-dominants", "voice-leading"],
            tags=["jazz", "altered", "voicings"],
            sections=[
                ("The flat thirteen", [
                    "The thirteenth of a dominant chord is the sixth note above its root. Lower it by a half step and it sits right beside the chord's own fifth, a bit like a raised fifth. In a V7b13 it usually falls a half step onto the nine of a major tonic.",
                    "The chord usually leaves out the fifth, since the flat thirteen replaces it.",
                ], "chord_alt"),
                ("Smooth top line", [
                    "Think of the top voice. The nine of the ii chord can fall to the flat thirteen of the V chord, which then falls to the nine of the tonic. Three chords, almost one note.",
                    "Hold the chords for as long as you like at first. Then bring in a gentle swing.",
                ], "home"),
                ("Other keys", [
                    "Practise it in a few keys and notice that the top-line idea works everywhere, even when the chords look new.",
                ], "keys"),
            ],
            practice=[("extension_identify", 5), ("voice_leading_choice", 4), ("progression_build", 3)],
        ),
        cap_home="Ninth chords around a flat thirteen.", cap_chord="The dominant with a flat thirteen.", cap_key="A ii-V-I with a flat thirteen in {k}.",
    ),
    dict(
        id="jazz_alt_minor_iio_v7b9_i6", name="iiø7–V7b9–i add6", mode="minor", level="intermediate", category="cadence",
        styles=["jazz", "altered", "minor"], ts=[4, 4], tempo=76, vamp="laidback",
        chords=[("iiø", "iiø7", 4), ("V", "V7b9", 4), ("i", "iadd6", 8)],
        explanation="The classic minor ii-V-i with a flat nine on the dominant, ending on a minor chord with an added sixth, which sounds warm and settled.",
        practice="Play a half-diminished ii, a V7b9 and a tonic minor with the added sixth. Keep the three upper notes close and move each by the smallest step.",
        lesson=dict(
            id="jazz-alt-minor-ii-v-i-flat-nine", title="The minor ii-V-i with a flat nine",
            summary="Learn the minor ii-V-i with a flat nine on the dominant and a warm minor sixth tonic.",
            objectives=["Spell a half-diminished ii, a V7b9 and a minor chord with an added sixth.", "Hear the flat nine as the colour of a minor key dominant.", "Move between the three chords by the smallest steps."],
            prereqs=["minor-key-progressions", "seventh-chords"],
            tags=["jazz", "minor", "altered"],
            sections=[
                ("Three chords, one colour", [
                    "In a minor key the ii chord is half-diminished, the V chord is a dominant, and the tonic is minor. The flat nine on the V gives a darker pull than a plain V7, and it fits the minor mode well because the flat nine of the V is the flat six of the key.",
                    "End on a minor chord with an added sixth. It sounds rounder than a plain minor seventh and still feels like home.",
                ], "home"),
                ("The flat nine", [
                    "The flat nine is a half step above the root of the dominant. Play it softly and let it fall to the fifth of the tonic chord. Many players leave out the root and let the bass supply it.",
                ], "chord_alt"),
                ("Other keys", ["Take it through a few minor keys. Say each chord name aloud as you play it."], "keys"),
            ],
            practice=[("progression_build", 4), ("seventh_identify", 3), ("cadence_identify", 3)],
        ),
        cap_home="The minor ii-V-i with a flat nine.", cap_chord="The minor key dominant with a flat nine.", cap_key="A minor ii-V-i with a flat nine in {k} minor.",
    ),
    dict(
        id="jazz_alt_minor_iio_v7s9_i7_iv7", name="iiø7–V7#9–i7–iv7", mode="minor", level="advanced", category="loop",
        styles=["jazz", "altered", "minor", "blues"], ts=[4, 4], tempo=88, vamp="laidback",
        chords=[("iiø", "iiø7", 4), ("V", "V7#9", 4), ("i", "i7", 4), ("iv", "iv7", 4)],
        explanation="A minor ii-V-i that does not stop: after the tonic comes the iv7, so the loop keeps turning. The sharp nine gives the V a blues edge.",
        practice="Loop all four chords. Keep the sharp nine in the right hand's top voice and let it fall to the third of the tonic minor chord.",
        lesson=dict(
            id="jazz-alt-minor-loop-sharp-nine", title="A minor loop with a sharp nine",
            summary="Play a four-chord minor loop where a bluesy sharp nine on the dominant leads back to the tonic and on to the iv chord.",
            objectives=["Play a four-chord minor loop with a V7#9.", "Hear the sharp nine as a blues colour in a minor key.", "Move from the tonic minor seventh to the iv chord smoothly."],
            prereqs=["minor-key-progressions", "altered-dominants"],
            tags=["jazz", "minor", "altered", "vamps"],
            sections=[
                ("A loop with a blues edge", [
                    "The sharp nine is the same pitch as the minor third of the dominant, and it also belongs to the blues scale. In a minor key it feels at home, which is why it is such a common choice in minor jazz blues and ballads.",
                    "Let the loop run. When you reach the iv chord, the top voice can hold while the harmony shifts under it.",
                ], "home"),
                ("Shaping the loop", [
                    "Try changing only your touch: softer on the ii, firmer on the V, relaxed on the tonic. The harmony stays the same but the loop breathes.",
                ], "chord_alt"),
                ("Other keys", ["Move the loop to a new minor key every four times round."], "keys"),
            ],
            practice=[("progression_build", 4), ("extension_identify", 4), ("roman_numeral", 3)],
        ),
        cap_home="A four-chord minor loop with a sharp nine.", cap_chord="A dominant with a sharp nine in a minor key.", cap_key="The minor loop in {k} minor.",
    ),
    dict(
        id="jazz_alt_minor_iio_v7b13_imaj7_i6", name="iiø7–V7b13–i(maj7)–i add6", mode="minor", level="advanced", category="cadence",
        styles=["jazz", "altered", "minor", "line-cliche"], ts=[4, 4], tempo=72, vamp="laidback",
        chords=[("iiø", "iiø7", 4), ("V", "V7b13", 4), ("i", "i(maj7)", 4), ("i", "iadd6", 4)],
        explanation="A minor ii-V-i with a flat thirteen, ending on a tonic that moves from a minor-major seventh to an added sixth over two bars.",
        practice="On the tonic, keep the minor third and the fifth still and let the top note step from the major seventh down to the sixth.",
        lesson=dict(
            id="jazz-alt-minor-flat-thirteen-resolution", title="A minor resolution with a flat thirteen",
            summary="Resolve a flat thirteen dominant into a minor tonic that changes colour over two bars.",
            objectives=["Spell a V7b13 in a minor key.", "Play a minor-major seventh and an added sixth on the tonic.", "Keep the inner notes still while one voice moves."],
            prereqs=["minor-chord-extensions", "line-cliches-and-inner-voices"],
            tags=["jazz", "minor", "altered", "voicings"],
            sections=[
                ("A moving tonic", [
                    "When the tonic chord lasts for two bars you can make it move without leaving the harmony. The top note steps from the major seventh to the sixth, and the rest of the chord stays put.",
                    "The flat thirteen on the dominant before it is a note the tonic chord already has, its minor third, so the landing is smooth. Together they give a long, graceful landing.",
                ], "home"),
                ("The dominant", [
                    "Think of the V7b13 as a dominant with the sixth lowered. The lowered note sits between the fifth and the seventh, and the chord drops the fifth itself in most voicings.",
                ], "chord_alt"),
                ("Other keys", ["Play the whole cadence in a few minor keys, slowly, listening for the moving top note."], "keys"),
            ],
            practice=[("extension_identify", 5), ("voice_leading_choice", 4), ("progression_build", 3)],
        ),
        cap_home="A flat thirteen dominant and a tonic that changes colour.", cap_chord="The dominant with a flat thirteen in a minor key.", cap_key="The cadence in {k} minor.",
    ),
    dict(
        id="jazz_alt_turnaround_v7b13_of_ii", name="Imaj7–V7b13/ii–ii7–V7#9", mode="major", level="advanced", category="turnaround",
        styles=["jazz", "altered", "turnaround"], ts=[4, 4], tempo=90, vamp="laidback",
        chords=[("I", "Imaj7", 4), ("V/ii", "V7b13/ii", 4), ("ii", "ii7", 4), ("V", "V7#9", 4)],
        explanation="The turnaround I-VI-ii-V with altered dominants. The VI chord is a dominant that points to the ii, and it carries a flat thirteen. The V that follows carries a sharp nine.",
        practice="Play it as a loop. Keep the voices close so each altered note is only a step from the one before.",
        lesson=dict(
            id="jazz-alt-turnaround-with-altered-dominants", title="The turnaround with altered dominants",
            summary="Dress up the I-VI-ii-V turnaround with a flat thirteen on the VI and a sharp nine on the V.",
            objectives=["Play I-VI-ii-V as a loop.", "Alter the VI dominant with a flat thirteen.", "Alter the V dominant with a sharp nine."],
            prereqs=["secondary-dominants", "altered-dominants"],
            tags=["jazz", "turnaround", "altered"],
            sections=[
                ("A turnaround", [
                    "A turnaround leads the ear from the end of a section back to its start. The most common one is I, VI, ii, V. The VI chord is usually a dominant seventh, because it resolves a fifth down to the ii.",
                    "Both dominants can be altered. A flat thirteen on the VI and a sharp nine on the V are a pair that sit well together.",
                ], "home"),
                ("Listen to the line", [
                    "Follow the top voice through the loop. It should move in small steps, and each altered note should sound like a choice rather than an accident.",
                ], "chord_alt"),
                ("Other keys", ["Loop it in a few keys. A turnaround is only useful if you can play it anywhere."], "keys"),
            ],
            practice=[("secondary_dominant", 4), ("progression_build", 4), ("substitution", 3)],
        ),
        cap_home="The turnaround with two altered dominants.", cap_chord="A secondary dominant with a flat thirteen.", cap_key="The altered turnaround in {k}.",
    ),
    dict(
        id="jazz_alt_chain_iii_to_i", name="iii7–V7#9/vi–vi7–V7b13/ii–ii7–V7alt–Imaj7", mode="major", level="expert", category="loop",
        styles=["jazz", "altered", "standards"], ts=[4, 4], tempo=96, vamp="laidback",
        chords=[("iii", "iii7", 4), ("V/vi", "V7#9/vi", 4), ("vi", "vi7", 4), ("V/ii", "V7b13/ii", 4), ("ii", "ii7", 4), ("V", "V7alt", 4), ("I", "Imaj7", 8)],
        explanation="A chain down the cycle of fifths. Each minor seventh chord is followed by a dominant on its own root that resolves a fifth lower, and each dominant has a different alteration.",
        practice="Play it slowly. Name each dominant's alteration before you play it, then try the whole chain without stopping.",
        lesson=dict(
            id="jazz-alt-chain-of-altered-dominants", title="A chain of altered dominants",
            summary="Walk down the cycle of fifths with a different altered dominant at every step.",
            objectives=["Play a chain of secondary dominants down the cycle of fifths.", "Use a sharp nine, a flat thirteen and a full altered dominant in one chain.", "Name each chord's function as you play."],
            prereqs=["secondary-dominants", "altered-dominants", "substitution-chains"],
            tags=["jazz", "altered", "cycle"],
            sections=[
                ("The cycle of fifths", [
                    "In this chain each minor seventh chord is followed by a dominant on the same root, and that dominant resolves a fifth lower. The iii turns into a dominant that leads to the vi, the vi turns into one that leads to the ii, and the ii leads to the V, which leads home.",
                    "Because each dominant is only passing through, you can alter it freely. The next chord will sort things out.",
                ], "home"),
                ("Three alterations", [
                    "Here the first dominant has a sharp nine, the second has a flat thirteen, and the last is fully altered. Notice how the colour grows as the chain nears home.",
                ], "chord_alt"),
                ("Other keys", ["The chain is long, so try it in just a few keys and keep the tempo gentle."], "keys"),
            ],
            practice=[("secondary_dominant", 5), ("progression_build", 4), ("roman_numeral", 4)],
        ),
        cap_home="A chain of dominants, each with its own colour.", cap_chord="A fully altered dominant.", cap_key="The chain of altered dominants in {k}.",
    ),
    dict(
        id="jazz_alt_ii_v7sus4_v7s9_i", chord_idx=1, name="ii7–V7sus4–V7#9–Imaj7", mode="major", level="advanced", category="cadence",
        styles=["jazz", "altered", "suspension"], ts=[4, 4], tempo=82, vamp="laidback",
        chords=[("ii", "ii7", 4), ("V", "V7sus4", 2), ("V", "V7#9", 2), ("I", "Imaj7", 8)],
        explanation="The dominant arrives suspended, then resolves its suspension into a sharp nine before the tonic. Tension is built in two stages.",
        practice="Hold the suspended chord for two beats, then let the fourth fall to the third while the sharp nine appears on top.",
        lesson=dict(
            id="jazz-alt-suspended-then-sharp-nine", title="Suspended, then sharp nine",
            summary="Build a dominant in two stages: first suspended, then coloured with a sharp nine.",
            objectives=["Play a V7sus4 followed by a V7#9.", "Resolve the suspended fourth to the third.", "Time the two dominants within one bar."],
            prereqs=["suspended-chords-in-progressions", "altered-dominants"],
            tags=["jazz", "suspension", "altered"],
            sections=[
                ("Two stages", [
                    "A suspended dominant replaces the third with the fourth. It feels open and unresolved. When the fourth falls to the third the chord closes, and adding the sharp nine on top at the same moment makes that closing feel bright and edgy.",
                    "Give each stage two beats so the bar still adds up.",
                ], "home"),
                ("The motion", [
                    "Listen for the half step falling from the fourth to the third. That small step is the whole drama of the bar.",
                ], "chord_alt"),
                ("Other keys", ["Try the pair in a few keys, always starting with the suspended chord."], "keys"),
            ],
            practice=[("progression_build", 4), ("extension_identify", 4), ("cadence_identify", 3)],
        ),
        cap_home="A suspended dominant that resolves into a sharp nine.", cap_chord="A suspended dominant.", cap_key="The suspended and sharp nine cadence in {k}.",
    ),
    dict(
        id="jazz_alt_ii_valt_bii_i", chord_idx=2, name="ii7–V7alt–bII7#11–Imaj7", mode="major", level="expert", category="cadence",
        styles=["jazz", "altered", "tritone-sub"], ts=[4, 4], tempo=78, vamp="laidback",
        chords=[("ii", "ii7", 4), ("V", "V7alt", 2), ("bII", "bII7#11", 2), ("I", "Imaj7", 8)],
        explanation="An altered dominant followed by its tritone substitute with a sharp eleven, then home. The two dominants share the same two guide tones.",
        practice="Find the third and seventh of the V7alt. Notice that they are the seventh and the third of the bII7, and keep them in your hand as the chord changes.",
        lesson=dict(
            id="jazz-alt-dominant-then-its-tritone", title="An altered dominant and its tritone",
            summary="Play a dominant and its tritone substitute back to back, and hear how they share their two guide tones.",
            objectives=["Play V7alt followed by bII7#11 inside one bar.", "Find the shared guide tones.", "Resolve both into the tonic."],
            prereqs=["tritone-substitution-in-practice", "altered-dominants"],
            tags=["jazz", "tritone", "altered"],
            sections=[
                ("Shared guide tones", [
                    "A dominant seventh and the dominant seventh a tritone away have the same third and seventh, swapped. That is why one can stand in for the other. Playing them one after the other gives you two roots but almost no change in the middle of the chord.",
                    "The sharp eleven of the bII7 is the root of the V, so the original root is still ringing inside the substitute.",
                ], "home"),
                ("What moves", [
                    "Keep the middle of your hand still. The bass moves by a half step down to the tonic, and the shared notes ride on top.",
                ], "chord_alt"),
                ("Other keys", ["Try it in a few keys and say both roots aloud as you play."], "keys"),
            ],
            practice=[("substitution", 5), ("progression_build", 4), ("extension_identify", 3)],
        ),
        cap_home="A dominant and its tritone in one bar.", cap_chord="The tritone substitute with a sharp eleven.", cap_key="The altered dominant and its tritone in {k}.",
    ),
    dict(
        id="jazz_alt_iv_sharp_ivo_v_i", name="IVmaj7–#ivø7–V7b9–Imaj7", mode="major", level="advanced", category="loop",
        styles=["jazz", "altered", "standards"], ts=[4, 4], tempo=86, vamp="laidback",
        chords=[("IV", "IVmaj7", 4), ("#ivø", "#ivø7", 4), ("V", "V7b9", 4), ("I", "Imaj7", 4)],
        explanation="A rising bass line: IV, raised iv, V, I. The half-diminished chord on the raised fourth is the leading-tone chord of the V, so it leads upward into a dominant with a flat nine.",
        practice="Play the bass line alone first: a step, a step, a step. Then add the chords above it.",
        lesson=dict(
            id="jazz-alt-rising-line-to-the-dominant", title="A rising line to the dominant",
            summary="Use a half-diminished chord on the raised fourth to climb to the dominant, and keep the bass line smooth.",
            objectives=["Play a half-diminished chord on the raised fourth.", "Hear it as the leading-tone chord of the V.", "Keep the bass line rising by step."],
            prereqs=["passing-chords-and-chromatic-bass", "secondary-dominants"],
            tags=["jazz", "chromatic", "altered"],
            sections=[
                ("The raised fourth", [
                    "From the IV chord, the bass can climb a half step to the raised fourth and again to the V. The chord on the raised fourth is half-diminished. It is the leading-tone chord of the V, and its notes are the upper notes of a dominant ninth built on the second degree. The V7b9 that follows is the dominant of the whole key.",
                    "Because the bass moves by step, the harmony sounds inevitable even though the chords are not in the key.",
                ], "home"),
                ("The chord on the way", [
                    "Notice the dark colour of the half-diminished chord compared with the major seventh before it. It is a brief shadow before the dominant.",
                ], "chord_alt"),
                ("Other keys", ["Play it in a few keys. Start by finding the raised fourth, then the rest follows."], "keys"),
            ],
            practice=[("progression_build", 4), ("roman_numeral", 4), ("secondary_dominant", 3)],
        ),
        cap_home="A bass line rising by step into the dominant.", cap_chord="A half-diminished chord on the raised fourth.", cap_key="The rising line in {k}.",
    ),
    dict(
        id="jazz_alt_mediants_to_altered", name="Imaj7–bIIImaj7–bVImaj7–V7alt", mode="major", level="advanced", category="loop",
        styles=["jazz", "altered", "modern"], ts=[4, 4], tempo=84, vamp="laidback",
        chords=[("I", "Imaj7", 4), ("bIII", "bIIImaj7", 4), ("bVI", "bVImaj7", 4), ("V", "V7alt", 4)],
        explanation="Three major seventh chords on the tonic, the flat three and the flat six, then an altered dominant. The flat-three and flat-six chords share notes with their neighbours, so they glide away from home and the altered chord pulls you back.",
        practice="Play the three major seventh chords in close position and find the notes that stay. Then drop into the altered chord and let it resolve to the first chord.",
        lesson=dict(
            id="jazz-alt-mediants-into-an-altered-dominant", title="Mediants into an altered dominant",
            summary="Glide through major seventh chords on the tonic, the flat three and the flat six, then pull everything home with an altered dominant.",
            objectives=["Play major seventh chords on the tonic, the flat three and the flat six.", "Use an altered dominant to return to the tonic.", "Find the notes that two neighbouring chords share."],
            prereqs=["chromatic-mediants-in-film", "altered-dominants"],
            tags=["jazz", "mediants", "altered"],
            sections=[
                ("Chords that glide", [
                    "The chord on the flat three shares a note with the tonic chord, and the chord on the flat six shares two notes with each of them. Because notes stay in place the moves feel smooth, even though the harmony leaves the key.",
                    "The altered dominant at the end is the way back. Its many altered notes are all close to notes of the tonic chord.",
                ], "home"),
                ("One shape", [
                    "Play the three chords in close position and look at your hand. Notes that do not move are what hold the line together.",
                ], "chord_alt"),
                ("Other keys", ["Loop it in a few keys and let the final chord always resolve."], "keys"),
            ],
            practice=[("modal_interchange", 4), ("progression_build", 4), ("roman_numeral", 3)],
        ),
        cap_home="Gliding major seventh chords and an altered return.", cap_chord="A fully altered dominant.", cap_key="The mediant loop in {k}.",
    ),
    dict(
        id="jazz_alt_minor_iio_valt_i7_vii7", name="iiø7–V7alt–i7–VII7", mode="minor", level="advanced", category="turnaround",
        styles=["jazz", "altered", "minor", "backdoor"], ts=[4, 4], tempo=80, vamp="laidback",
        chords=[("iiø", "iiø7", 4), ("V", "V7alt", 4), ("i", "i7", 4), ("VII", "VII7", 4)],
        explanation="A minor ii-V-i, then a dominant on the flat seven that sets up the next trip round. The VII7 is a backdoor sound in a minor key.",
        practice="Play the loop and notice how the VII7 makes the return to the half-diminished chord feel like a fresh start.",
        lesson=dict(
            id="jazz-alt-minor-with-a-flat-seven-dominant", title="A minor loop with a flat seven dominant",
            summary="Extend a minor ii-V-i with a dominant built on the flat seven, and hear how it makes the loop turn.",
            objectives=["Play a minor ii-V-i with an altered dominant.", "Add a dominant seventh on the flat seven.", "Loop the four chords without a gap."],
            prereqs=["minor-key-progressions", "backdoor-ii-v"],
            tags=["jazz", "minor", "backdoor", "altered"],
            sections=[
                ("The flat seven dominant", [
                    "In a minor key a dominant seventh on the flat seven is the dominant of the relative major. Here it works as a backdoor sound: it can step down onto the tonic, and in a loop it leads on to the half-diminished chord.",
                    "Play it lightly. It is a passing shadow, not a destination.",
                ], "home"),
                ("The turn", [
                    "The dominant on the flat seven shares three notes with the half-diminished ii, which is why the turn back to the start is so smooth. The loop should feel continuous, with no pause.",
                ], "chord_alt"),
                ("Other keys", ["Take the loop through a few minor keys."], "keys"),
            ],
            practice=[("progression_build", 4), ("modal_interchange", 3), ("roman_numeral", 3)],
        ),
        cap_home="A minor loop that turns on a flat seven dominant.", cap_chord="An altered dominant in a minor key.", cap_key="The minor loop in {k} minor.",
    ),
    dict(
        id="jazz_alt_minor_i7_iv7_iio_v7b9", name="i7–iv7–iiø7–V7b9", mode="minor", level="intermediate", category="loop",
        styles=["jazz", "minor", "standards"], ts=[4, 4], tempo=84, vamp="laidback",
        chords=[("i", "i7", 4), ("iv", "iv7", 4), ("iiø", "iiø7", 4), ("V", "V7b9", 4)],
        explanation="A minor key walk through the tonic, the iv chord, the half-diminished ii and the dominant with a flat nine. It is the usual shape of the second half of a minor standard.",
        practice="Play the chords in close position and look for the common notes between neighbours. There are more than you expect.",
        lesson=dict(
            id="jazz-alt-minor-cycle-with-flat-nine", title="A minor cycle with a flat nine",
            summary="Play the four chords that often fill the second half of a minor jazz tune.",
            objectives=["Play i7, iv7, iiø7 and V7b9 in a loop.", "Find common notes between neighbouring chords.", "Hear the flat nine as the end of the loop."],
            prereqs=["minor-key-progressions", "seventh-chords"],
            tags=["jazz", "minor", "progressions"],
            sections=[
                ("Four minor key chords", [
                    "The tonic minor seventh is home. The iv minor seventh moves to the subdominant, and the half-diminished chord on the second degree turns toward the dominant. The V7b9 brings the loop back to the tonic.",
                    "Close position makes the common notes easy to see.",
                ], "home"),
                ("Common notes", [
                    "The iv chord and the half-diminished ii share three of their four notes. That is why moving between them feels so easy.",
                ], "chord_alt"),
                ("Other keys", ["Loop it in a few minor keys, and keep your hand shape the same."], "keys"),
            ],
            practice=[("progression_build", 4), ("seventh_identify", 3), ("roman_numeral", 3)],
        ),
        cap_home="The four chords of a minor jazz loop.", cap_chord="The dominant with a flat nine in a minor key.", cap_key="The minor cycle in {k} minor.",
    ),
    dict(
        id="jazz_alt_minor_imaj7_iv7_vi_valt", name="i(maj7)–iv7–VImaj7–V7alt", mode="minor", level="advanced", category="loop",
        styles=["jazz", "altered", "minor", "line-cliche"], ts=[4, 4], tempo=78, vamp="laidback",
        chords=[("i", "i(maj7)", 4), ("iv", "iv7", 4), ("VI", "VImaj7", 4), ("V", "V7alt", 4)],
        explanation="A minor loop with a bright major seventh chord on the sixth degree. The tonic starts with a minor-major seventh, and the altered dominant carries you home.",
        practice="Play the minor-major seventh tonic with the top note on the major seventh. Let that note fall by step as the loop moves on.",
        lesson=dict(
            id="jazz-alt-minor-with-a-major-seventh-sixth", title="A minor loop with a major seventh on the sixth",
            summary="Brighten a minor loop with a major seventh chord on the sixth degree and an altered dominant to close.",
            objectives=["Play a minor-major seventh tonic.", "Play a major seventh chord on the sixth degree of a minor key.", "Close the loop with an altered dominant."],
            prereqs=["minor-chord-extensions", "altered-dominants"],
            tags=["jazz", "minor", "altered"],
            sections=[
                ("A minor key with light in it", [
                    "The chord on the sixth degree of a minor key is a major seventh chord. After the dark iv chord, it feels like a window opening. The altered dominant that follows pulls the ear back to the tonic.",
                    "Start with the minor-major seventh on the tonic. Its top note and its bass note are a half step apart.",
                ], "home"),
                ("The altered chord", [
                    "Play the dominant with all its tensions altered. The ear hears the alterations as a stretched version of the tonic that it is about to reach.",
                ], "chord_alt"),
                ("Other keys", ["Try the loop in a few minor keys."], "keys"),
            ],
            practice=[("progression_build", 4), ("extension_identify", 4), ("roman_numeral", 3)],
        ),
        cap_home="A minor loop with a bright major seventh chord.", cap_chord="A fully altered dominant.", cap_key="The minor loop in {k} minor.",
    ),
    dict(
        id="jazz_alt_descending_dominants", chord_idx=1, name="Imaj7–bVII7#11–bVImaj7–V7alt", mode="major", level="expert", category="loop",
        styles=["jazz", "altered", "lydian-dominant", "modern"], ts=[4, 4], tempo=80, vamp="laidback",
        chords=[("I", "Imaj7", 4), ("bVII", "bVII7#11", 4), ("bVI", "bVImaj7", 4), ("V", "V7alt", 4)],
        explanation="A bass line that walks down by step: I, flat seven, flat six, V. The chord on the flat seven is a dominant with a sharp eleven, and the last chord is fully altered.",
        practice="Play the bass line first, then add the chords. The top voice should move as little as possible.",
        lesson=dict(
            id="jazz-alt-walking-down-to-an-altered-dominant", title="Walking down to an altered dominant",
            summary="Descend by step from the tonic to the dominant with a sharp eleven chord and a major seventh on the way.",
            objectives=["Play a bass line that descends by step to the dominant.", "Play a dominant with a sharp eleven on the flat seven.", "Resolve an altered dominant back to the tonic."],
            prereqs=["passing-chords-and-chromatic-bass", "altered-dominants"],
            tags=["jazz", "chromatic", "lydian dominant"],
            sections=[
                ("A descending bass", [
                    "The bass walks down: the tonic, the flat seven, the flat six, the fifth. Each step is a whole step or a half step, so the line sounds natural even though the chords belong to different keys.",
                    "The dominant on the flat seven has a sharp eleven. That note belongs to a scale with a raised fourth, a Lydian dominant sound that is bright but a little odd.",
                ], "home"),
                ("The last step", [
                    "The altered dominant at the end completes the descent and sets up the tonic. The line has gone all the way round.",
                ], "chord_alt"),
                ("Other keys", ["Walk it down in a few keys and always play the bass line alone first."], "keys"),
            ],
            practice=[("progression_build", 4), ("modal_interchange", 4), ("extension_identify", 3)],
        ),
        cap_home="A bass line walking down by step.", cap_chord="A dominant with a sharp eleven.", cap_key="The descending line in {k}.",
    ),
    dict(
        id="jazz_alt_iii_vi13_ii_v7s9", name="iii7–VI7b13–ii7–V7#9", mode="major", level="advanced", category="turnaround",
        styles=["jazz", "altered", "turnaround", "standards"], ts=[4, 4], tempo=92, vamp="laidback",
        chords=[("iii", "iii7", 4), ("VI", "VI7b13", 4), ("ii", "ii7", 4), ("V", "V7#9", 4)],
        explanation="The turnaround iii-VI-ii-V with a flat thirteen on the VI and a sharp nine on the V. It leads straight back to the tonic.",
        practice="Play the four chords in a loop with a quiet bass. The altered notes should sound like decorations, not changes.",
        lesson=dict(
            id="jazz-alt-iii-vi-ii-v-with-colour", title="iii-VI-ii-V with colour",
            summary="Colour the iii-VI-ii-V turnaround with two altered dominants and hear how it spins back to the tonic.",
            objectives=["Play iii-VI-ii-V as a loop.", "Add a flat thirteen to the VI and a sharp nine to the V.", "Connect the loop to a tonic chord."],
            prereqs=["secondary-dominants", "altered-dominants"],
            tags=["jazz", "turnaround", "altered"],
            sections=[
                ("A longer turnaround", [
                    "Starting on the iii instead of the I gives the turnaround a little more road. The iii chord shares notes with the I, so you can use it as a substitute for the tonic when you want to keep moving.",
                    "Each chord resolves down a fifth to the next, a smooth chain of four.",
                ], "home"),
                ("Two alterations", [
                    "The flat thirteen on the VI and the sharp nine on the V are the two spice notes. Everything else stays plain.",
                ], "chord_alt"),
                ("Other keys", ["Loop it in a few keys and stop on the tonic once you can hear it coming."], "keys"),
            ],
            practice=[("secondary_dominant", 4), ("progression_build", 4), ("roman_numeral", 3)],
        ),
        cap_home="A longer turnaround with two altered dominants.", cap_chord="A dominant with a flat thirteen.", cap_key="The turnaround in {k}.",
    ),
    dict(
        id="jazz_alt_lydian_dominant_vamp", chord_idx=1, name="IVmaj7–bVII7#11–Imaj7–bII7#11", mode="major", level="expert", category="vamp",
        styles=["jazz", "lydian-dominant", "modal", "vamp"], ts=[4, 4], tempo=96, vamp="bossa",
        chords=[("IV", "IVmaj7", 4), ("bVII", "bVII7#11", 4), ("I", "Imaj7", 4), ("bII", "bII7#11", 4)],
        explanation="A vamp that alternates major seventh chords with two dominants that carry a sharp eleven. The bright colour of the sharp eleven runs through the loop.",
        practice="Vamp on the loop with a steady bass. Let the sharp eleven on each dominant sing out above the chord.",
        lesson=dict(
            id="jazz-alt-sharp-eleven-vamp", title="A vamp built on the sharp eleven",
            summary="Vamp on a loop whose dominants carry a bright sharp eleven.",
            objectives=["Play dominants with a sharp eleven.", "Vamp on a four-chord loop in a bossa feel.", "Keep the sharp eleven on top."],
            prereqs=["modal-harmony", "vamping-basics"],
            tags=["jazz", "vamps", "lydian dominant"],
            sections=[
                ("The sharp eleven", [
                    "A dominant with a sharp eleven has a raised fourth above the root. That raised fourth gives the chord a floating, open quality. It is not a dominant that wants to resolve; it simply sounds good.",
                    "In this loop it appears twice, on the flat seven and on the flat two.",
                ], "home"),
                ("Feel", [
                    "A gentle bossa pulse keeps the loop moving without hurry. Let the right hand be light and the bass steady.",
                ], "chord_alt"),
                ("Other keys", ["Move the vamp to a new key after every eight bars."], "keys"),
            ],
            practice=[("extension_identify", 5), ("modal_interchange", 4), ("progression_build", 3)],
        ),
        cap_home="A bossa vamp with two sharp eleven dominants.", cap_chord="A dominant with a sharp eleven.", cap_key="The sharp eleven vamp in {k}.",
    ),
    dict(
        id="jazz_alt_bridge_of_altered_dominants", name="III7b13–VI7b13–II7#9–V7alt", mode="major", level="expert", category="form",
        styles=["jazz", "altered", "standards", "swing"], ts=[4, 4], tempo=120, vamp="laidback",
        chords=[("III", "III7b13", 8), ("VI", "VI7b13", 8), ("II", "II7#9", 8), ("V", "V7alt", 8)],
        explanation="A bridge built from a chain of dominants, each a fifth below the last, each with its own alteration. It is the shape of the middle section of many swing tunes.",
        practice="Play each dominant for two bars. Aim to move the top voice by the smallest step each time.",
        lesson=dict(
            id="jazz-alt-bridge-of-altered-dominants", title="A bridge of altered dominants",
            summary="Play a four-dominant bridge in which every chord is altered and each leads to the next.",
            objectives=["Play four dominants descending by fifths.", "Use a different alteration on each one.", "Hold each chord for two bars."],
            prereqs=["secondary-dominants", "altered-dominants", "substitution-chains"],
            tags=["jazz", "form", "altered"],
            sections=[
                ("The chain", [
                    "Dominant chords can follow one another around the cycle of fifths. Each one resolves into the next, so none of them has to rest. The four chords here are the III, the VI, the II and the V.",
                    "Because each chord is only passing through, you can alter it as you like.",
                ], "home"),
                ("Four colours", [
                    "Try a flat thirteen, a flat thirteen, a sharp nine and then a full altered chord. The last one is the strongest, because it leads home.",
                ], "chord_alt"),
                ("Other keys", ["Play the bridge in a few keys at a swing tempo."], "keys"),
            ],
            practice=[("secondary_dominant", 5), ("progression_build", 4), ("roman_numeral", 3)],
        ),
        cap_home="A bridge of four altered dominants.", cap_chord="A fully altered dominant.", cap_key="The bridge in {k}.",
    ),
    dict(
        id="jazz_alt_ii_v_flat_nine_chain", name="ii7–V7b9–iii7–VI7b9–ii7–V7b9–Imaj7", mode="major", level="advanced", category="loop",
        styles=["jazz", "altered", "standards"], ts=[4, 4], tempo=94, vamp="laidback",
        chords=[("ii", "ii7", 2), ("V", "V7b9", 2), ("iii", "iii7", 2), ("VI", "VI7b9", 2), ("ii", "ii7", 2), ("V", "V7b9", 2), ("I", "Imaj7", 4)],
        explanation="A string of dominants with a flat nine: the V, the VI and the V again. Each flat nine is a half step above its root and falls a half step onto a note of the next chord. The first V goes to the iii instead of the I, a mild surprise before the chain goes on.",
        practice="Play the chain with two beats on each chord. Pay attention to the flat nine, which should fall in the top line.",
        lesson=dict(
            id="jazz-alt-chain-of-flat-nine-dominants", title="A chain of flat nine dominants",
            summary="Link three dominants with a flat nine into one long, moving line.",
            objectives=["Play ii-V, iii-VI and ii-V in a row.", "Use a flat nine on every dominant.", "Follow the flat nine as a falling line."],
            prereqs=["secondary-dominants", "altered-dominants"],
            tags=["jazz", "altered", "cycle"],
            sections=[
                ("A flat nine on every dominant", [
                    "When every dominant carries a flat nine the sound becomes consistent: a dark, even colour with a clear pull. The flat nine is a half step above the root, so it often falls by a half step to the next chord's fifth.",
                    "Play each chord for two beats, so the chain moves quickly.",
                ], "home"),
                ("A falling line", [
                    "Follow the top voice. It should fall a little with each dominant, giving you a line to sing along with.",
                ], "chord_alt"),
                ("Other keys", ["Try the chain in a few keys at a moderate tempo."], "keys"),
            ],
            practice=[("progression_build", 5), ("secondary_dominant", 4), ("extension_identify", 3)],
        ),
        cap_home="A chain of dominants, all with a flat nine.", cap_chord="A dominant with a flat nine.", cap_key="The chain of flat nine dominants in {k}.",
    ),
    dict(
        id="jazz_alt_minor_i7_vi7_valt_i7", name="i7–VI7–V7alt–i7", mode="minor", level="advanced", category="turnaround",
        styles=["jazz", "altered", "minor", "chromatic"], ts=[4, 4], tempo=76, vamp="laidback",
        chords=[("i", "i7", 4), ("VI", "VI7", 4), ("V", "V7alt", 4), ("i", "i7", 4)],
        explanation="A minor turnaround where a dominant on the flat six slides down a half step to an altered dominant on the fifth, then home. The VI7 is the tritone substitute for the dominant of the V.",
        practice="Play the VI7 and then slide the same shape down a half step for the altered dominant. Hear how little the notes change.",
        lesson=dict(
            id="jazz-alt-minor-slide-from-the-flat-six", title="A minor turnaround that slides from the flat six",
            summary="Slide from a dominant on the flat six to an altered dominant on the fifth and hear why it works.",
            objectives=["Play a dominant on the flat six in a minor key.", "Slide it down a half step into an altered dominant.", "Explain the move as a tritone substitution."],
            prereqs=["tritone-substitution-in-practice", "minor-key-progressions"],
            tags=["jazz", "minor", "tritone", "altered"],
            sections=[
                ("A hidden dominant", [
                    "The dominant seventh on the flat six is a tritone away from the dominant of the V. If you substitute it for that chord, it resolves down a half step to the V instead of down a fifth.",
                    "The result is a bass that falls by half steps, which is very smooth.",
                ], "home"),
                ("Sliding a shape", [
                    "Many players use the same hand shape for both dominants and simply move it. The notes change very little, but the harmony changes a lot.",
                ], "chord_alt"),
                ("Other keys", ["Play it in a few minor keys, and listen for the half step slide each time."], "keys"),
            ],
            practice=[("substitution", 5), ("progression_build", 4), ("modal_interchange", 3)],
        ),
        cap_home="A dominant on the flat six sliding to an altered dominant.", cap_chord="An altered dominant in a minor key.", cap_key="The minor turnaround in {k} minor.",
    ),
]


def tidy(prog: dict, key_name: str) -> bool:
    k = key_of(key_name, prog["mode"])
    for c in prog["chords"]:
        root = str(chord_from_roman(c[1], k)).split("/")[0]
        head = root[:3] if len(root) > 1 and root[1] in "#b" else root[:1]
        if any(head.startswith(a) or a in head[:3] for a in AWKWARD):
            return False
    return True


def seq(prog: dict, key_name: str, caption: str, tempo_shift: int = 0, **kw) -> dict:
    mode = prog["mode"]
    k = key_of(key_name, mode)
    chords = [str(chord_from_roman(c[1], k)) for c in prog["chords"]]
    ex = {
        "type": "sequence",
        "chords": chords,
        "caption": caption,
        "octave": 4,
        "key": f"{key_name} {mode}",
        "time_signature": prog["ts"],
        "bars": [max(1, int(round(c[2] / prog["ts"][0]))) for c in prog["chords"]],
        "tempo": prog["tempo"] + tempo_shift,
        "lead": True,
    }
    ex.update(kw)
    return ex


def alt_chord_example(prog: dict, caption: str) -> dict:
    if "chord_idx" in prog:
        home = "C" if prog["mode"] == "major" else "A"
        sym = str(chord_from_roman(prog["chords"][prog["chord_idx"]][1], key_of(home, prog["mode"])))
        return {"type": "chord", "symbol": sym, "caption": caption, "octave": 3}
    """The most coloured chord of the progression, played as a block, in its home key."""
    mode = prog["mode"]
    home = "C" if mode == "major" else "A"
    k = key_of(home, mode)
    colourful = [c for c in prog["chords"] if any(t in c[1] for t in ("alt", "b9", "#9", "b13", "#11", "#ivø"))]
    pick = colourful[0] if colourful else prog["chords"][1]
    # prefer the most altered one
    for c in prog["chords"]:
        if "alt" in c[1]:
            pick = c
            break
    return {"type": "chord", "symbol": str(chord_from_roman(pick[1], k)), "caption": caption, "octave": 3}


def build() -> tuple[list[dict], list[dict]]:
    progs, lessons = [], []
    for i, p in enumerate(P):
        lesson_id = p["lesson"]["id"]
        progs.append({
            "id": p["id"],
            "name": p["name"],
            "mode": p["mode"],
            "difficulty": p["level"],
            "styles": p["styles"],
            "time_signature": p["ts"],
            "explanation": p["explanation"],
            "practice": p["practice"],
            "chords": [{"triads": t, "sevenths": s, "beats": b} for t, s, b in p["chords"]],
            "category": p["category"],
            "lesson": lesson_id,
        })
        keys = MAJOR_KEYS if p["mode"] == "major" else MINOR_KEYS
        home = keys[0]
        rot = i % 3  # a different second and third key for each lesson
        pool = [k for k in keys[1:] if tidy(p, k)]
        k2, k3, k4 = pool[rot % len(pool)], pool[(rot + 1) % len(pool)], pool[(rot + 3) % len(pool)]
        sections = []
        for heading, body, kind in p["lesson"]["sections"]:
            if kind == "home":
                exs = [seq(p, home, p["cap_home"], vamp=p["vamp"], loop=p["category"] in ("loop", "vamp", "turnaround"))]
            elif kind == "chord_alt":
                exs = [alt_chord_example(p, p["cap_chord"])]
            else:
                exs = [
                    seq(p, k2, p["cap_key"].format(k=k2)),
                    seq(p, k3, p["cap_key"].format(k=k3), tempo_shift=-6),
                    seq(p, k4, p["cap_key"].format(k=k4), tempo_shift=4),
                ]
            sections.append({"heading": heading, "body": body, "examples": exs})
        L = p["lesson"]
        lessons.append({
            "id": lesson_id,
            "title": L["title"],
            "level": p["level"],
            "summary": L["summary"],
            "objectives": L["objectives"],
            "prerequisites": L["prereqs"],
            "sections": sections,
            "practice": [{"kind": k, "difficulty": p["level"], "goal": g} for k, g in L["practice"]],
            "revision": 1,
            "tags": L["tags"],
            "movement_template": p["id"],
        })
    return progs, lessons


def main() -> None:
    progs, lessons = build()
    pdata = json.loads(PROG_PATH.read_text(encoding="utf-8"))
    ids = {x["id"] for x in progs}
    pdata["progressions"] = [x for x in pdata["progressions"] if x["id"] not in ids] + progs
    ldata = json.loads(LESSON_PATH.read_text(encoding="utf-8"))
    lids = {x["id"] for x in lessons}
    ldata["lessons"] = [x for x in ldata["lessons"] if x["id"] not in lids] + lessons

    # Validate with the engine itself before writing anything.
    load_templates(json.dumps(pdata))
    parse_lessons(ldata, check_templates=False)

    PROG_PATH.write_text(json.dumps(pdata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    LESSON_PATH.write_text(json.dumps(ldata, indent=2, ensure_ascii=False), encoding="utf-8")
    parse_lessons(json.loads(LESSON_PATH.read_text(encoding="utf-8")))  # now with template check
    print(f"{len(progs)} progressions and {len(lessons)} lessons added "
          f"({len(pdata['progressions'])} progressions, {len(ldata['lessons'])} lessons in total)")


if __name__ == "__main__":
    main()
