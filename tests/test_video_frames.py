import io
import sys
import unittest
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'bridge'))
from video_frames import preview_rgb


class VideoFrameTests(unittest.TestCase):
    def test_white_opacity_ramp_has_every_brightness_level(self):
        raw = bytes(v for a in range(256) for v in (255, 255, 255, a))
        image = preview_rgb(raw, 256, 1, 1024, 'BGRA')
        self.assertEqual([image.getpixel((x, 0)) for x in range(256)], [(a, a, a) for a in range(256)])

    def test_color_and_partial_opacity(self):
        image = preview_rgb(bytes([50, 100, 200, 128]), 1, 1, 4, 'BGRA')
        self.assertEqual(image.getpixel((0, 0)), (100, 50, 25))

    def test_transparent_rgb_does_not_leak_after_resizing(self):
        image = preview_rgb(bytes([255, 255, 255, 0, 0, 0, 255, 255]), 2, 1, 8, 'BGRA')
        self.assertEqual(image.resize((1, 1), Image.Resampling.BOX).getpixel((0, 0)), (128, 0, 0))

    def test_bgrx_padding_byte_is_not_transparency(self):
        image = preview_rgb(bytes([50, 100, 200, 0]), 1, 1, 4, 'BGRX')
        self.assertEqual(image.getpixel((0, 0)), (200, 100, 50))

    def test_row_padding_and_bgra_channel_order(self):
        raw = bytes([0, 0, 255, 255, 99, 99, 99, 99, 255, 0, 0, 128, 88, 88, 88, 88])
        image = preview_rgb(raw, 1, 2, 8, 'BGRA')
        self.assertEqual([image.getpixel((0, y)) for y in range(2)], [(255, 0, 0), (0, 0, 128)])

    def test_half_opacity_survives_jpeg_transport(self):
        image = preview_rgb(bytes([255, 255, 255, 128]) * 64, 8, 8, 32, 'BGRA')
        encoded = io.BytesIO()
        image.save(encoded, 'JPEG', quality=82)
        decoded = Image.open(io.BytesIO(encoded.getvalue()))
        self.assertLessEqual(abs(decoded.getpixel((4, 4))[0] - 128), 2)


if __name__ == '__main__':
    unittest.main()
