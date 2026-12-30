import unittest

from annotate import annotate, marks_wanted, score
from build import hard_ranges, live_story, marks_of, moods_of, retimed, spoken, word_steps, words_said
from carry import fault
from pauses import additions, moved


def alignment(text):
    """Every character lasts a tenth of a second."""
    return [{
        'characters': list(text),
        'character_start_times_seconds': [index / 10 for index in range(len(text))],
        'character_end_times_seconds': [(index + 1) / 10 for index in range(len(text))],
    }]


class MoodsTest(unittest.TestCase):
    def test_counts_the_words_before_each_direction(self):
        names = ['calm']
        pages = ['[calm] Jonas dort.{sleep} [excited] « {hey}Debout ! »', '[sad] Il pleure.']
        self.assertEqual(moods_of(pages, names), [[0, 0, 2, 1], [0, 2]])
        self.assertEqual(names, ['calm', 'excited', 'sad'])


class AnnotateTest(unittest.TestCase):
    page = 'Jonas dort. « Debout\u00a0! » crie-t-il. Jonas n’entend rien.'

    def test_places_directions_before_and_marks_on_either_side(self):
        made = annotate(self.page, ['[calm]', 'dort.{sleep}', '[excited]« Debout', "[softly]Jonas n'{hears}entend"])
        self.assertEqual(made, '[calm] Jonas dort.{sleep} [excited] « Debout\u00a0! » crie-t-il. [softly] Jonas n’{hears}entend rien.')
        self.assertEqual(spoken(made), self.page)

    def test_keeps_the_order_of_what_falls_in_the_same_place(self):
        self.assertEqual(annotate('Une heure !', ['[amazed]{hour}Une']), '[amazed] {hour}Une heure !')

    def test_refuses_words_out_of_order(self):
        with self.assertRaises(ValueError):
            annotate(self.page, ['rien.{end-word}', '[calm]Jonas dort'])

    def test_leaves_the_tags_of_the_app_out_of_what_is_read(self):
        self.assertEqual(annotate('Il part. <sensible>Il tombe.</sensible>', ['[calm]Il tombe']), 'Il part. [calm] Il tombe.')

    def test_reads_a_score(self):
        made = score(['m: m-a start sleep -2', 'n: e-b sleep 1.2 3; - hears 2'])
        self.assertEqual(made['music'], [{'sound': 'm-a', 'from': 'start', 'to': 'sleep', 'db': -2.0}])
        self.assertEqual(made['noises'], [{'sound': 'e-b', 'at': 'sleep', 'wait': 1.2, 'db': 3.0}, {'at': 'hears', 'wait': 2.0}])
        self.assertEqual(marks_wanted(made), {'sleep', 'hears'})


class TimesTest(unittest.TestCase):
    def test_a_mark_falls_on_its_word_or_in_the_silence_after(self):
        page = '[calm] {on}Un mot.{after} Fin.'
        words = words_said([page], alignment('[calm] Un mot. Fin.'))
        self.assertEqual([word for word, _, _ in words[0]], ['Un', 'mot.', 'Fin.'])
        levels = [-20] * 135 + [-60] * 10 + [-20] * 60
        self.assertEqual(marks_of([page], words, levels), {'on': 0.7, 'after': 1.39})

    def test_a_pause_never_cuts_a_word(self):
        """« ! » and « » » are not words, and a pause set before a word waits in the calm that comes first."""
        page = '« Il est né{born} ! » Elle {ring}rit.'
        words = [[['«', 0, 0.1], ['Il', 0.1, 0.3], ['est', 0.4, 0.6], ['né', 0.7, 0.9], ['!', 0.9, 1], ['»', 1, 1.1], ['Elle', 1.5, 1.8], ['rit.', 1.9, 2.2]]]
        levels = [-20] * 100 + [-60] * 45 + [-20] * 37 + [-40] * 6 + [-20] * 40
        marks = marks_of([page], words, levels, {'born', 'ring'})
        self.assertEqual(marks, {'born': 1.04, 'ring': 1.85})

    def test_puts_the_words_back_where_they_are_heard(self):
        """ElevenLabs keeps the pace, then jumps ahead of its own voice by a second."""
        words = [[[word, index / 2, index / 2 + 0.4] for index, word in enumerate('Anne pria longtemps puis un petit garçon arriva enfin !'.split())]]
        heard = [['▁' + word.lower(), index / 2 + 0.13 + (index > 3)] for index, (word, _, _) in enumerate(words[0][:-1])]
        moved = retimed(words, heard)[0]
        self.assertEqual([round(start, 2) for _, start, _ in moved], [0, 0.5, 1, 1.5, 3, 3.5, 4, 4.5, 5, 5.5])

    def test_counts_each_word_from_the_one_before(self):
        """The roundings never add up, and a page goes on from the last one."""
        words = [[['Il', 0.52, 0.6], ['dort.', 0.87, 1.2]], [['Fin.', 2.33, 2.8]]]
        self.assertEqual(word_steps(words), [[10, 7], [30]])

    def test_a_word_waits_for_the_end_of_the_silence_it_falls_in(self):
        words = [[['Oui.', 0.1, 0.5], ['Un', 0.8, 1.2], ['jour,', 1.1, 1.6], ['Élie', 1.8, 2.2]]]
        levels = [-20] * 60 + [-60] * 60 + [-20] * 140
        self.assertEqual(word_steps(words, levels), [[2, 22, 6, 6]])

    def test_words_that_wait_stay_before_the_next_silence(self):
        words = [[['Il', 0.75, 0.8], ['est', 0.8, 0.9], ['là.', 0.9, 1.4], ['Oui.', 2.6, 3]]]
        levels = [-20] * 60 + [-60] * 40 + [-20] * 60 + [-60] * 80 + [-20] * 60
        self.assertEqual(word_steps(words, levels), [[20, 4, 4, 24]])

    def test_a_word_on_the_last_breath_of_the_one_before_waits_too(self):
        words = [[['Oui.', 0.1, 0.5], ['Un', 0.57, 1.2]]]
        self.assertEqual(word_steps(words, [-20] * 60 + [-60] * 60 + [-20] * 100), [[2, 22]])

    def test_a_hard_passage_ends_where_the_next_words_begin(self):
        page = 'Il part. <sensible>Il tombe.</sensible> Puis rien.'
        words = words_said(['Il part. Il tombe. Puis rien.'], alignment('Il part. Il tombe. Puis rien.'))
        self.assertEqual(hard_ranges([page], words), [[0.9, 1.9]])

    def test_a_hard_passage_may_begin_or_end_against_a_sign(self):
        page = 'Il part<sensible>, il tombe</sensible>. Puis rien.'
        words = words_said(['Il part, il tombe. Puis rien.'], alignment('Il part, il tombe. Puis rien.'))
        self.assertEqual(hard_ranges([page], words), [[0.9, 1.9]])

    def test_a_story_made_on_demand_is_planned_with_its_marks_and_hard_words(self):
        pages = ['[calm] Er ruft.{croa} Und {rabe}dann?', '[sad] Er fällt. Stille.']
        app = ['Er ruft. Und dann?', '<sensible>Er fällt.</sensible> Stille.']
        script, voice = live_story(pages, app, {'croa', 'other'})
        self.assertEqual(script, {'pages': pages, 'waits': ['croa'], 'hard': [[], [[0, 2]]]})
        first, second = voice['planned']
        self.assertEqual(first['marks'], {'croa': 1.24, 'rabe': 1.64})
        self.assertEqual((first['said'], first['seconds']), ([0.6, 2.04], 2.74))
        self.assertEqual(second['hard'], [[0.6, 1.4]])

    def test_another_language_keeps_its_words_and_takes_the_marks(self):
        french = ['[calm] Il dort.{nuit} [sad] Fin.']
        shown = ['He <sensible>sleeps</sensible>. The end.']
        self.assertIsNone(fault(french, shown, ['[calm] He sleeps.{nuit} [sad] The end.']))
        self.assertIn('words', fault(french, shown, ['[calm] He slept.{nuit} [sad] The end.']))
        self.assertIn('marks', fault(french, shown, ['[calm] He sleeps. [sad] The end.']))
        self.assertIn('directions', fault(french, shown, ['[calm] He sleeps.{nuit} The end.']))


class PausesTest(unittest.TestCase):
    said = alignment('[calm] Il dort. Puis, rien.\n\n[sad] Fin')

    def test_adds_silence_after_the_signs_of_the_text_only(self):
        added = additions(self.said, [(0.9, 1.1), (1.4, 1.7), (2.0, 2.2)])
        self.assertEqual([(calm, round(more, 2)) for calm, more in added], [((1.4, 1.7), 0.5), ((2.0, 2.2), 0.22)])

    def test_a_page_waits_longer_than_a_sentence(self):
        self.assertEqual([round(more, 2) for _, more in additions(self.said, [(2.8, 3.3)])], [0.8])

    def test_the_letters_follow_the_silences(self):
        starts = moved(self.said, [(1.55, 0.5)])[0]['character_start_times_seconds']
        self.assertEqual((starts[15], starts[16]), (1.5, 2.1))


if __name__ == '__main__':
    unittest.main()
