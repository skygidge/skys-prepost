import importlib.util
import json
import os
import tempfile
import time
import unittest
import uuid
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/staging_video_retention.py'
FIVE_DAYS = 5 * 24 * 60 * 60


class StagingRetentionTest(unittest.TestCase):
    def setUp(self):
        self.assertTrue(SCRIPT.exists(), 'staging video cleanup must exist')
        spec = importlib.util.spec_from_file_location('retention', SCRIPT)
        self.module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.module)
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve() / 'server' / 'tmp'
        self.root.mkdir(parents=True)
        self.now = time.time()

    def copy(self):
        folder = self.root / str(uuid.uuid4())
        folder.mkdir()
        video = folder / 'video.mp4'
        video.write_bytes(b'fixture')
        return video

    def test_cutoff_and_only_local_copy_removed(self):
        video = self.copy()
        sibling = video.with_name('captions.vtt')
        sibling.touch()
        history = self.root.parents[1] / 'history.json'
        saved = json.dumps([{'id': video.parent.name, 'url':'https://youtu.be/abcdefghijk',
                             'answers':[{'timecodes':[0,134]}]}]).encode()
        history.write_bytes(saved)
        cutoff = max(self.module.latest(video.stat()), self.module.latest(video.parent.stat())) + FIVE_DAYS
        self.assertEqual(self.module.sweep(self.root, cutoff - 1, True)['eligible'], 0)
        self.assertEqual(self.module.sweep(self.root, cutoff, False)['eligible'], 1)
        self.assertTrue(video.exists())
        self.assertEqual(self.module.sweep(self.root, cutoff, True)['deleted'], 1)
        self.assertFalse(video.exists())
        self.assertTrue(sibling.exists())
        self.assertEqual(history.read_bytes(), saved)
        self.assertEqual(self.module.sweep(self.root, cutoff+1, True)['deleted'], 0)

    def test_recent_copies_and_non_owned_paths_are_untouched(self):
        keep = self.copy()
        future = self.now + 2 * FIVE_DAYS
        os.utime(keep, (future, future))
        other = self.root.parent / 'original.mov'
        other.write_bytes(b'original')
        (self.root / str(uuid.uuid4())).symlink_to(other.parent, target_is_directory=True)
        # Make the symlinked directory contain the exact candidate filename.
        (other.parent / 'video.mp4').touch()
        for kind in ['symlink','hardlink','directory','unknown-folder']:
            d = self.root / (kind if kind == 'unknown-folder' else str(uuid.uuid4()))
            d.mkdir()
            v = d / 'video.mp4'
            if kind == 'symlink': v.symlink_to(other)
            elif kind == 'hardlink': os.link(other,v)
            elif kind == 'directory': v.mkdir()
            else: v.touch()
        (self.root / 'partial.upload').touch()
        before = set(self.root.rglob('*'))
        self.assertEqual(self.module.sweep(self.root,future,True)['deleted'],0)
        self.assertEqual(before,set(self.root.rglob('*')))
        self.assertTrue((other.parent/'video.mp4').exists())

    def test_symlinked_root_refused(self):
        alias = self.root.parent / 'alias'
        alias.symlink_to(self.root, target_is_directory=True)
        with self.assertRaises((OSError, ValueError)):
            self.module.sweep(alias, self.now, True)


if __name__ == '__main__':
    unittest.main()
