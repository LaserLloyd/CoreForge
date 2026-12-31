"""python -m forgeui between: what it makes of takes, and what it asks of a server. A plain mixture of two pictures stands in for the networks, so this needs
numpy, scipy and pillow but no torch; without them the tests are skipped."""

import base64
import email
import http.server
import io
import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
try:
    import numpy as np
    from PIL import Image, ImageDraw
    from forgeui.between import lay, strips
except ImportError:
    np = None

N = 320


def url(image):
    b = io.BytesIO()
    image.save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()


def face(mouth=0, lids=0.0, round_=False, cut=False):
    """A flat face with its mouth open that far."""
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0) if cut else (120, 170, 210, 255))
    d = ImageDraw.Draw(im)
    d.ellipse((80, 40, 240, 262 + mouth), fill=(240, 192, 156, 255))
    for x in (125, 195):
        d.ellipse((x - 16, 118, x + 16, 138), fill=(40, 40, 60, 255))
        if lids:
            d.rectangle((x - 17, 117, x + 17, 117 + 22 * lids), fill=(240, 192, 156, 255))
    w = 16 if round_ else 34
    d.ellipse((160 - w, 200 - mouth * .3, 160 + w, 203 + mouth), fill=(110, 30, 40, 255))
    return im


def take(image, box, **more):
    return {"image": image, "at": [box[0], box[1], box[2] - box[0], box[3] - box[1]], **more}


def character(cut=False, **mouths):
    low, eyes = (70, 150, 250, 310), (100, 105, 220, 150)
    images = {"picture": url(face(cut=cut)), "shut": url(face(lids=1, cut=cut).crop(eyes))}
    takes = {"mouth": {}, "eyes": {"shut": take("shut", eyes)}}
    for name, (far, small) in mouths.items():
        images[name] = url(face(far, round_=small, cut=cut).crop(low))
        takes["mouth"][name] = take(name, low, mouth={"top": [160, 200], "bottom": [160, 203 + far], "chin": [160, 262 + far]})
    eye = [{"from": [x - 16, 128], "to": [x + 16, 128], "up": [x, 118], "down": [x, 138]} for x in (125, 195)]
    f = {"head": {"x": 160, "y": 150, "w": 160, "h": 222}, "eyes": eye, "mouth": {"from": [126, 201], "to": [194, 201], "top": [160, 200], "bottom": [160, 203], "chin": [160, 262]}, "takes": takes}
    return {"format": "forge-rig", "version": 1, "size": [N, N], "images": images, "parts": [{"id": "face", "art": {"image": "picture", "at": [0, 0, N, N], "face": f}}]}


class Mixer:
    """What a network answers, as a mixture. `spoil(by, a, b)` puts a hole into its pictures."""

    ways = ("film", "rife")

    def __init__(self, spoil=lambda by, n: False):
        self.asked, self.spoil = [], spoil

    def between(self, a, b, by):
        self.asked.append(by)
        got = [a + (b - a) * k for k in (.25, .5, .75)]
        if self.spoil(by, len(self.asked)):
            h, w = a.shape[:2]
            got[1] = got[1].copy()
            got[1][int(h * .5):int(h * .7), int(w * .4):int(w * .6)] = 0
        return got

    def middle(self, a, b):
        return (a + b) / 2


@unittest.skipIf(np is None, "needs numpy, scipy and pillow")
class StripTests(unittest.TestCase):
    def test_a_character_with_takes_gets_strips(self):
        rig, notes = strips.make([character(ajar=(9, False), open=(26, False), round=(14, True))], Mixer())
        f = lay.face_of(rig)["face"]
        m, lids = f["strips"]["mouth"], f["strips"]["lids"]
        self.assertEqual(m["keys"]["shut"], 0)
        self.assertEqual(set(m["keys"]), {"shut", "ajar", "open", "round"})
        self.assertEqual({(a, b) for a, b, _ in m["ways"]}, {("shut", "ajar"), ("ajar", "open"), ("shut", "round"), ("open", "round"), ("ajar", "round")})
        for a, b, way in m["ways"]:
            self.assertEqual((way[0], way[-1], len(way)), (m["keys"][a], m["keys"][b], 5))
        self.assertTrue(all(0 <= i < j < m["count"] for i, j in m["links"]))
        sheet = lay.picture(rig["images"][m["sheet"]])
        across = sheet.width // m["cell"][0]
        self.assertEqual(sheet.width % m["cell"][0], 0)
        self.assertLessEqual(m["count"], across * (sheet.height // m["cell"][1]))
        self.assertEqual(lids["keys"]["up"], 0)
        self.assertNotIn("mouth", f["takes"])                          # what a strip replaces goes, with its pictures
        self.assertNotIn("open", rig["images"])
        self.assertTrue(any("frames" in n for n in notes))

    def cell(self, rig, name, i):
        s = lay.face_of(rig)["face"]["strips"][name]
        sheet, (w, h) = lay.picture(rig["images"][s["sheet"]]), s["cell"]
        across = sheet.width // w
        x, y = i % across * w, i // across * h
        return s, sheet.crop((x, y, x + w, y + h)).resize((s["at"][2], s["at"][3]))

    def test_frame_0_is_the_resting_picture_and_an_open_mouth_is_the_take(self):
        rig, _ = strips.make([character(open=(26, False))], Mixer(), quality=95)
        for i, want in ((0, face()), (lay.face_of(rig)["face"]["strips"]["mouth"]["keys"]["open"], face(26))):
            s, patch = self.cell(rig, "mouth", i)
            on = face()
            on.alpha_composite(patch, (s["at"][0], s["at"][1]))
            box = (120, 170, 200, 240)
            off = np.abs(np.asarray(on.crop(box).convert("RGB"), float) - np.asarray(want.crop(box).convert("RGB"), float)).mean()
            self.assertLess(off, 4, i)

    def test_no_cheek(self):
        layers = lay.Layers([character(open=(26, False))])
        mask = lay.mouth_mask(layers, [("mouth", "open")])
        self.assertGreater(mask[203, 160], .9)
        self.assertGreater(mask[262, 160], .5)
        self.assertLess(mask[190, 90], .02)

    def test_a_round_mouth_as_large_as_open_is_only_used_part_of_the_way(self):
        rig, notes = strips.make([character(ajar=(9, False), open=(26, False), soft=(12, True), round=(40, True))], Mixer())
        m = lay.face_of(rig)["face"]["strips"]["mouth"]
        way = next(w for a, b, w in m["ways"] if b == "round")
        self.assertEqual((len(way), way[-1]), (2, m["keys"]["round"]))                # 15, 22, 29 of at most 23.2: one step of four
        self.assertTrue([n for n in notes if "round opens" in n])

    def test_a_torn_way_goes_to_the_second_network(self):
        drawer = Mixer(lambda by, n: by == "film")
        rig, _ = strips.make([character(open=(26, False))], drawer)
        self.assertIn("rife", drawer.asked)
        self.assertIn("open", lay.face_of(rig)["face"]["strips"]["mouth"]["keys"])

    def test_torn_by_both_goes_there_in_one_step_and_says_so(self):
        rig, notes = strips.make([character(open=(26, False))], Mixer(lambda by, n: n <= 2))
        mouth = lay.face_of(rig)["face"]["strips"]["mouth"]
        self.assertEqual((mouth["count"], mouth["ways"]), (2, [["shut", "open", [0, 1]]]))
        self.assertTrue(any("in one step" in n for n in notes), notes)

    def test_a_torn_laugh_goes_over_a_small_mouth(self):
        one, two = character(small=(9, False)), character(happy=(26, False))
        f = lay.face_of(one)["face"]
        f["takes"]["looks"] = {"happy": lay.face_of(two)["face"]["takes"]["mouth"]["happy"]}
        one["images"]["happy"] = two["images"]["happy"]
        asked = []
        torn = lambda by, n: asked.append(n) or 3 <= n <= 4                      # after shut to ajar and the lids: the straight way to the laugh, by both networks
        rig, notes = strips.make([one], Mixer(torn))
        self.assertIn("ajar", lay.face_of(rig)["face"]["strips"]["happy"]["keys"], notes)

    def test_a_mouth_that_no_way_leads_to_is_reached_at_once(self):
        rig, notes = strips.make([character(open=(26, False), wide=(14, False))], Mixer(lambda by, n: n > 1))
        m = lay.face_of(rig)["face"]["strips"]["mouth"]
        self.assertEqual([len(w) for a, b, w in m["ways"] if a == "shut"], [2])
        self.assertTrue([n for n in notes if "at once" in n])

    def test_the_middle_of_a_lid_is_not_taken(self):
        drawer = Mixer()
        rig, _ = strips.make([character(open=(26, False))], drawer)
        lids = lay.face_of(rig)["face"]["strips"]["lids"]
        self.assertEqual((lids["count"], [len(w[2]) for w in lids["ways"]], drawer.asked[-1]), (4, [4], "rife"))

    def test_torn_lids_jump(self):
        rig, _ = strips.make([character(open=(26, False))], Mixer(lambda by, n: n > 1))
        self.assertEqual(lay.face_of(rig)["face"]["strips"]["lids"]["ways"], [["up", "down", [0, 1]]])

    def test_a_spot_that_is_kept_is_in_no_frame(self):
        rig = character(open=(26, False))
        lay.face_of(rig)["face"]["keeps"] = [[160, 230, 8]]
        out, _ = strips.make([rig], Mixer())
        s = lay.face_of(out)["face"]["strips"]["mouth"]
        sheet, (x, y, w, h), (cw, ch) = np.asarray(lay.picture(out["images"][s["sheet"]]).convert("RGBA")), s["at"], s["cell"]
        f = s["keys"]["open"]
        cell = sheet[f // (sheet.shape[1] // cw) * ch:, f % (sheet.shape[1] // cw) * cw:][:ch, :cw, 3]
        self.assertLess(cell[round((230 - y) * ch / h), round((160 - x) * cw / w)], 12)
        self.assertGreater(cell[round((230 - y) * ch / h), round((135 - x) * cw / w)], 200)

    def test_the_moods_of_every_build_come_along(self):
        first, later = character(open=(26, False)), character(ajar=(9, False))
        lay.face_of(first)["face"]["takes"]["looks"] = {"happy": take("open", (70, 150, 250, 310))}
        later["images"]["grin"] = later["images"]["ajar"]
        lay.face_of(later)["face"]["takes"]["looks"] = {"happy": take("grin", (70, 150, 250, 310)), "laugh": take("grin", (70, 150, 250, 310))}
        rig, _ = strips.make([first, later], Mixer(), moods=())
        looks = lay.face_of(rig)["face"]["takes"]["looks"]
        self.assertEqual(looks["happy"]["image"], "open")              # the first one that has it counts, and its picture stays though the mouth's take goes
        for got, want in ((rig["images"]["open"], first["images"]["open"]), (rig["images"][looks["laugh"]["image"]], later["images"]["grin"])):
            a, b = (np.asarray(lay.picture(x).convert("RGBA"), np.float32) for x in (got, want))
            self.assertEqual(a.shape, b.shape)
            self.assertLess(np.abs(a[..., :3] * a[..., 3:] - b[..., :3] * b[..., 3:]).mean() / 255, 4)

    def test_a_look_becomes_frames_and_its_pictures_go(self):
        first, later = character(open=(26, False)), character(open=(26, False))
        for rig, name in ((first, "happy"), (later, "laugh")):
            face = lay.face_of(rig)["face"]
            face["takes"]["looks"] = {name: {**face["takes"]["mouth"]["open"]}}
        rig, _ = strips.make([first, later], Mixer())
        face = lay.face_of(rig)["face"]
        self.assertEqual(sorted(face["strips"]["happy"]["keys"]), ["happy", "laugh", "rest"])
        self.assertFalse((face.get("takes") or {}).get("looks"))

    def test_later_keys_and_a_cut_out(self):
        later = character(cut=True, ajar=(9, False))
        alone = {"size": [N, N], "takes": lay.takes_of(later), "images": later["images"]}
        rig, _ = strips.make([character(cut=True, open=(26, False)), alone], Mixer())
        self.assertEqual(set(lay.face_of(rig)["face"]["strips"]["mouth"]["keys"]), {"shut", "ajar", "open"})
        _, patch = self.cell(rig, "mouth", 0)
        self.assertEqual(patch.getpixel((0, patch.height - 1))[3], 0)


class Sentences(unittest.TestCase):
    @unittest.skipIf(np is None, "needs numpy")
    def test_a_turned_head_is_a_strip_of_whole_pictures(self):
        from forgeui.between import turns
        rig = character(open=(26, False))
        with tempfile.TemporaryDirectory() as folder:
            files = {}
            for name, mouth in (("left18", 6), ("right18", 12)):
                files[name] = str(Path(folder) / f"{name}.png")
                face(mouth).convert("RGB").save(files[name])
            turns.turn(rig, files, Mixer(), lambda t: None)
        t = lay.face_of(rig)["face"]["strips"]["turn"]
        self.assertEqual([(a, b, len(w)) for a, b, w in t["ways"]], [("left18", "front", 9), ("front", "right18", 9)])
        self.assertEqual((t["count"], t["keys"]["front"], t["at"]), (17, 0, [0, 0, N, N]))
        self.assertRaises(ValueError, turns.place, "up")

    @unittest.skipIf(np is None, "needs numpy, scipy and pillow")
    def test_a_wide_turn_gets_twice_the_frames_and_loses_none_at_its_ends(self):
        from forgeui.between import turns
        rig = character(open=(26, False))
        with tempfile.TemporaryDirectory() as folder:
            file = str(Path(folder) / "left35.png")
            face(26).convert("RGB").save(file)
            turns.turn(rig, {"left35": file}, Mixer(), lambda t: None)
        t = lay.face_of(rig)["face"]["strips"]["turn"]
        self.assertEqual([len(w) for _, _, w in t["ways"]], [17])

    @unittest.skipIf(np is None, "needs numpy, scipy and pillow")
    def test_a_turn_without_its_background_loses_what_hangs_loose_beside_it(self):
        from forgeui.between import turns
        cover = np.zeros((40, 40), np.float32)
        cover[5:40, 15:30] = 255
        cover[20:40, 0:6] = 200
        left = turns.joined(cover, [20, 10])
        self.assertEqual((left[30, 20], left[30, 3]), (255, 0))

    @unittest.skipIf(np is None, "needs numpy, scipy and pillow")
    def test_a_cut_out_turn_goes_on_around_each_cell(self):
        from forgeui.between import turns
        rig = character(cut=True, open=(26, False))
        with tempfile.TemporaryDirectory() as folder:
            file = str(Path(folder) / "left18.png")
            face(26, cut=True).save(file)
            turns.turn(rig, {"left18": file}, Mixer(), lambda t: None)
            face(26).convert("RGB").save(file)
            with self.assertRaises(ValueError):
                turns.turn(rig, {"left18": file}, Mixer(), lambda t: None)
        self.assertEqual(lay.face_of(rig)["face"]["strips"]["turn"]["at"], [-12, -12, N + 24, N + 24])

    @unittest.skipIf(np is None, "needs numpy, scipy and pillow")
    def test_the_outline_of_a_cut_out_turn_is_what_the_network_drew(self):
        from forgeui.between import turns
        colour, cover = np.full((4, 4, 3), 200, np.float32), np.zeros((4, 4, 1), np.float32)
        cover[:, :2] = 1
        cover[:, 2] = .5
        grey, green = colour * cover + 128 * (1 - cover), colour * cover + turns.GREEN * (1 - cover)
        self.assertEqual(turns.cover_of(grey, green)[0, :, 0].round().tolist(), [255, 255, 128, 0])

    @unittest.skipIf(np is None, "needs numpy, scipy and pillow")
    def test_a_grin_is_reached_over_shut_teeth_though_the_teeth_part_in_one_step(self):
        import unittest.mock
        layers = lay.Layers([character(ajar=(8, False), teeth=(14, True))])
        for name, mouth in (("laugh", 20), ("happy", 34)):
            layers.flat["looks", name] = np.asarray(face(mouth, True).convert("RGBA"), np.float32)
            layers.cover["looks", name] = np.full((N, N), 255, np.float32)
        draw, whole = strips.Strip.draw, {("rest", "ajar"), ("rest", "teeth"), ("teeth", "laugh")}
        with unittest.mock.patch.object(strips.Strip, "draw", lambda s, a, b, *how: (a, b) in whole and draw(s, a, b, *how)):
            strip, _ = strips.mood(layers, "happy", Mixer(), lambda t: None, small=("ajar", "teeth"))
        self.assertEqual([(a, b, len(w)) for a, b, w in strip.ways], [("rest", "teeth", 5), ("teeth", "laugh", 5), ("laugh", "happy", 2)])

    def test_what_is_missing_is_one_sentence(self):
        import argparse, contextlib, unittest.mock
        from forgeui import between
        run = lambda *a: between.run(between.build_parser(argparse.ArgumentParser()).parse_args(list(a)))
        said = io.StringIO()
        with contextlib.redirect_stderr(said), unittest.mock.patch.object(between.importlib.util, "find_spec", lambda name: None if name == "torch" else object()):
            self.assertEqual(run("nobody.json"), 2)
        self.assertIn("between needs torch: pip install", said.getvalue())
        if np is not None:
            said = io.StringIO()
            with contextlib.redirect_stderr(said):
                self.assertEqual(run("nobody.json", "--server", "http://127.0.0.1:9"), 1)
            self.assertRegex(said.getvalue(), r"^between: .*could not be reached")
            self.assertEqual(said.getvalue().count("\n"), 1)


class Stub(http.server.BaseHTTPRequestHandler):
    """A ComfyUI server as far as this needs one. It mixes the two pictures."""

    def log_message(self, *args):
        pass

    def answer(self, body, kind="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        s, path = self.server, self.path
        if path.startswith("/object_info/"):
            return self.answer({"FrameInterpolationModelLoader": {"input": {"required": {"model_name": ["COMBO", {"options": s.files}]}}}} if s.files is not None else {})
        if path.startswith("/history/"):
            graph = s.runs[path.rsplit("/", 1)[1]]
            a, b = (np.asarray(Image.open(io.BytesIO(s.pictures[graph[n]["inputs"]["image"]])).convert("RGB"), float) for n in "12")
            steps, out = graph["5"]["inputs"]["multiplier"], []
            for i in range(steps + 1):
                buffer = io.BytesIO()
                Image.fromarray((a + (b - a) * i / steps).round().astype("u1")).save(buffer, "PNG")
                s.pictures[f"o{i}.png"] = buffer.getvalue()
                out.append({"filename": f"o{i}.png", "subfolder": "character", "type": "output"})
            return self.answer({path.rsplit("/", 1)[1]: {"outputs": {"6": {"images": out}}, "status": {"status_str": "success", "completed": True, "messages": []}}})
        name = path.split("filename=")[1].split("&")[0]
        return self.answer(s.pictures[name], "image/png")

    def do_POST(self):
        s, body = self.server, self.rfile.read(int(self.headers["Content-Length"]))
        if self.path == "/upload/image":
            part = email.message_from_bytes(b"Content-Type: " + self.headers["Content-Type"].encode() + b"\r\n\r\n" + body).get_payload()[0]
            s.pictures[part.get_filename()] = part.get_payload(decode=True)
            return self.answer({"name": part.get_filename(), "subfolder": "", "type": "input"})
        run = f"r{len(s.runs)}"
        s.runs[run] = json.loads(body)["prompt"]
        return self.answer({"prompt_id": run})


@unittest.skipIf(np is None, "needs numpy, scipy and pillow")
class ServerTests(unittest.TestCase):
    def setUp(self):
        self.stub = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Stub)
        self.stub.files, self.stub.runs, self.stub.pictures = ["nets/film_net_fp16.safetensors", "rife_v4.25.safetensors"], {}, {}
        threading.Thread(target=self.stub.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.stub.server_address[1]}"

    def tearDown(self):
        self.stub.shutdown()
        self.stub.server_close()

    def test_from_the_command_line(self):
        from forgeui.__main__ import main
        with tempfile.TemporaryDirectory() as t:
            source = Path(t) / "dot.json"
            source.write_text(json.dumps(character(ajar=(9, False), open=(26, False))))
            self.assertEqual(main(["between", str(source), "--server", self.base]), 0)
            rig = json.loads((Path(t) / "dot.strips.json").read_text())
        self.assertEqual(set(lay.face_of(rig)["face"]["strips"]["mouth"]["keys"]), {"shut", "ajar", "open"})
        graph = self.stub.runs["r0"]
        self.assertEqual((graph["4"]["inputs"]["model_name"], graph["5"]["inputs"]["multiplier"]), ("nets/film_net_fp16.safetensors", 4))
        self.assertNotIn("{{", json.dumps(graph))

    def test_what_is_missing_is_named(self):
        from forgeui.between.server import Server
        self.stub.files = []
        with self.assertRaisesRegex(RuntimeError, "film_net_fp16.safetensors"):
            Server(self.base)
        self.stub.files = None
        with self.assertRaisesRegex(RuntimeError, "0.20"):
            Server(self.base)


if __name__ == "__main__":
    unittest.main()
