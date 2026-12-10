"""Offline contracts: only generated media and deterministic model stand-ins."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
try:
    import prepost
except ModuleNotFoundError as exc:
    if exc.name != "prepost":
        raise
    prepost = None


class LocalTest(unittest.TestCase):
    def setUp(self):
        self.assertIsNotNone(prepost, "Standalone prepost-local CLI not implemented")
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.d = Path(self.tmp.name)

    def test_cancel_no_manifest(self):
        p = subprocess.run([sys.executable, "-B", str(ROOT/"scripts/prepost.py"), "setup"],
                           cwd=self.d, input="cancel\n", text=True, capture_output=True)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn("cancel", p.stdout.lower())
        self.assertEqual(list(self.d.iterdir()), [])

    def test_preflight_then_cancel_or_manual_writes_nothing(self):
        row = self.row("ffmpeg", b"demo", "https://github.com/FFmpeg/FFmpeg")
        for choice in ["cancel", "manual"]:
            before = list(self.d.iterdir())
            with patch("builtins.input", return_value=choice), patch("builtins.print") as out:
                prepost.setup({"ffmpeg":row}, self.d/"kit")
            for item in ["ffmpeg", "4", "free", "permission", "source", "destination", "kit"]:
                self.assertIn(item, str(out.call_args_list))
            self.assertEqual(before, list(self.d.iterdir()))

    def row(self, name, data, publisher):
        src = self.d/name
        src.write_bytes(data)
        return dict(source=str(src), publisher=publisher, revision="a"*40,
                    size=len(data), sha256=hashlib.sha256(data).hexdigest())

    def test_untrusted_or_unpinned_lock_rejected(self):
        row = self.row("ffprobe", b"a", "https://github.com/FFmpeg/FFmpeg")
        for delta in [dict(publisher=row["publisher"]+".evil"), dict(revision="main"),
                      dict(sha256=""), dict(size=-1)]:
            with self.assertRaises(ValueError):
                prepost.validate({"ffprobe":dict(row, **delta)})

    def test_tampered_asset_rejected_even_at_same_size(self):
        row = self.row("model", b"one", "https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF")
        (self.d/"model").write_bytes(b"two")
        with self.assertRaisesRegex(ValueError, "integrity"):
            prepost.verified(self.d/"model", row)

    def test_missing_dependencies_named(self):
        with self.assertRaisesRegex(ValueError, "ffprobe"):
            prepost.asset("ffprobe", {}, self.d)

    def test_url_not_accepted_as_video(self):
        with self.assertRaises(ValueError):
            prepost.video_path("https://example.invalid/clip.mp4")

    def test_report_rejects_invented_refs_and_malformed_model_output(self):
        for raw in ['{"answer":"Yes","refs":["F99"]}', 'logs {bad}',
                    '{"answer":"Yes","refs":[]}', '{"answer":"Yes","refs":["F0"],"tone":"fun"}']:
            answer = prepost.grounded(raw, {"F0":"00:00:00.000"})
            self.assertEqual(answer, {"answer":"cannot verify", "timecodes":[]})

    def test_real_media_synthetic_silent_and_audio(self):
        ff = {key:shutil.which(key) for key in ["ffmpeg","ffprobe"]}
        if not all(ff.values()):
            self.skipTest("real ffmpeg/ffprobe unavailable")
        for audio in [False, True]:
            clip = self.d/f"clip{audio}.mp4"
            cmd = [ff["ffmpeg"], "-loglevel","error","-f","lavfi","-i","color=red:s=64x64:r=5"]
            if audio:
                cmd += ["-f","lavfi","-i","anullsrc=r=16000:cl=mono"]
            subprocess.run(cmd+["-t","1","-c:v","mpeg4",str(clip)], check=True)
            def dep(name):
                if name in ff:
                    return ff[name]
                if name in ["whisper-cli","whisper-model"] and not audio:
                    self.fail("Silent clip requested Whisper")
                return self.d/name
            def runner(argv, cwd):
                command = Path(argv[0]).name
                if command in ff:
                    self.assertIn("-protocol_whitelist", argv)
                    return subprocess.check_output(argv, cwd=cwd, text=True)
                if command == "whisper-cli":
                    self.assertTrue(Path(argv[argv.index("-f")+1]).read_bytes().startswith(b"RIFF"))
                    Path(str(argv[argv.index("-of")+1])+".json").write_text(json.dumps({
                        "transcription":[{"offsets":{"from":200,"to":400},"text":"Example sponsor"}]}))
                    return ""
                self.assertEqual(command,"llama-mtmd-cli")
                self.assertTrue(Path(argv[argv.index("--image")+1]).read_bytes().startswith(b"\xff\xd8"))
                self.assertNotIn("Spoofed title", str(argv))
                self.assertEqual("Example sponsor" in argv[argv.index("-p")+1], audio)
                return json.dumps({"answer":"Example sponsor" if audio else "Red frame",
                                   "refs":["S0" if audio else "F0"]})
            result = prepost.analyze(clip, "Spoofed title", "", ["What is evident?"], dep, runner)
            self.assertEqual(result["title"], "Spoofed title")
            self.assertEqual(result["answers"], [dict(question="What is evident?",
                answer="Example sponsor" if audio else "Red frame",
                timecodes=["00:00:00.200" if audio else "00:00:00.000"])])

    def test_setup_requires_independent_lock_digest(self):
        lock = self.d/"owner.json"
        lock.write_text(json.dumps({"ffprobe":self.row("ffprobe", b"foo",
                   "https://github.com/FFmpeg/FFmpeg")}))
        digest = hashlib.sha256(lock.read_bytes()).hexdigest()
        for args, code in [([],2), (["--lock-sha256","b"*64],2), (["--lock-sha256",digest],0)]:
            p = subprocess.run([sys.executable,"-B",str(ROOT/"scripts/prepost.py"),"setup",
                                "--lock",str(lock),"--kit",str(self.d/"kit"),*args],
                               input="cancel\n", text=True, capture_output=True)
            self.assertEqual(p.returncode, code, p.stderr)
            self.assertFalse((self.d/"kit").exists())

    def test_no_lock_preflight_discloses_missing_sizes_destinations_and_space(self):
        with patch("builtins.input",return_value="cancel"), patch("builtins.print") as out:
            prepost.setup({},self.d/"kit")
        for word in ["ffprobe","whisper-model","projector","permission", "bytes free","unknown",
                     str(self.d/"kit"),"publisher"]:
            self.assertIn(word,str(out.call_args_list))

    def test_isolation_failure_never_retries_without_network_guard(self):
        for platform, guard in [("darwin","/usr/bin/sandbox-exec"),("linux","/usr/bin/unshare")]:
            with patch.object(sys,"platform",platform), patch("subprocess.run",
                     side_effect=PermissionError()) as spawn:
                with self.assertRaisesRegex(ValueError,"failed offline"):
                    prepost.isolated(["/offline/ffprobe","-version"],self.d)
                self.assertEqual(spawn.call_count,1)
                args, kwargs = spawn.call_args
                self.assertEqual(args[0][0],guard)
                self.assertTrue("--net" in args[0] or "(deny network*)" in args[0][2])
                self.assertNotIn("HTTP_PROXY",kwargs["env"])

    def test_selected_component_needs_final_confirmation(self):
        row = self.row("ffmpeg", b"foo", "https://github.com/FFmpeg/FFmpeg")
        with patch("builtins.input",side_effect=["install selected","ffmpeg","cancel"]):
            prepost.setup({"ffmpeg":row},self.d/"kit")
        self.assertFalse((self.d/"kit").exists())

    def test_report_never_overwrites(self):
        out = self.d/"owner.json"
        out.write_text("original")
        with self.assertRaises(FileExistsError):
            prepost.save(out, {})
        self.assertEqual(out.read_text(), "original")

if __name__ == "__main__":
    unittest.main()
