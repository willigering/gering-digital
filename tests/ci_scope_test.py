import importlib.util
import pathlib
import unittest

path = pathlib.Path(__file__).resolve().parents[1] / 'automation' / 'ci-scope.py'
spec = importlib.util.spec_from_file_location('ci_scope', path)
scope = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scope)

class RoutingTests(unittest.TestCase):
    def test_isolated_static_changes(self):
        self.assertEqual(scope.classify([('M', 'lastflight/game.js'), ('A', 'lastflight/music/new.mp3')]), 'lastflight')

    def test_zombies_static_changes(self):
        self.assertEqual(scope.classify([('M', 'zombies/index.html')]), 'zombies')
        self.assertEqual(scope.classify([('M', 'zombies/api.php')]), 'full')

    def test_shared_or_unknown_changes_are_full(self):
        for changes in ([], [('M', 'lib.php')], [('M', 'lastflight/api.php')],
                        [('M', 'lastflight/game.js'), ('M', 'zombies/index.html')],
                        [('D', 'lastflight/old.js')], [('T', 'lastflight/game.js')],
                        [('M', 'lastflight/data/private.json')], [('A', 'lastflight/.env')],
                        [('M', '.github/workflows/html-projects.yml')]):
            with self.subTest(changes=changes):
                self.assertEqual(scope.classify(changes), 'full')

if __name__ == '__main__':
    unittest.main()
