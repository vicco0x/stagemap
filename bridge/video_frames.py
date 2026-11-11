"""Convert NDI video to the opaque light emitted by an LED screen."""
from PIL import Image


def preview_rgb(raw: bytes, width: int, height: int, stride: int, fourcc: str) -> Image.Image:
    """Composite straight BGRA over black; BGRX has no meaningful alpha.

    NDI BGRA is not premultiplied. Dropping A before JPEG encoding turns
    opacity fades into full-brightness RGB followed by a sudden blackout.
    Composite before resizing so transparent RGB cannot bleed into edges.
    """
    if fourcc == 'BGRX':
        return Image.frombytes('RGB', (width, height), raw, 'raw', 'BGRX', stride)
    if fourcc != 'BGRA':
        raise ValueError('Formato NDI non convertibile: ' + fourcc)
    rgba = Image.frombytes('RGBA', (width, height), raw, 'raw', 'BGRA', stride)
    image = Image.new('RGB', rgba.size, (0, 0, 0))
    image.paste(rgba, (0, 0), rgba.getchannel('A'))
    return image
