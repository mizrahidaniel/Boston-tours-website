from __future__ import annotations

from pathlib import Path
from io import BytesIO
import requests
from PIL import Image, ImageOps

PROJECT_ROOT = Path("/home/ubuntu/boston-tours-es")
ASSET_DIR = Path("/home/ubuntu/webdev-static-assets/boston-tours-branding")
ASSET_DIR.mkdir(parents=True, exist_ok=True)

MARIA_SOURCE = Path("/home/ubuntu/upload/1E7D3366-DFDA-467C-BB28-F9BCCCA97A65.jpeg")
MARIA_OUTPUT = ASSET_DIR / "maria-olga-about.jpg"
LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310419663030344068/gymiWeVaJhvwAMKZVf3fG5/boston-urban-tours-logo_752554da.png"
LOGO_SOURCE = ASSET_DIR / "brand-logo-source.png"
FAVICON_PNG = ASSET_DIR / "favicon-512.png"
FAVICON_ICO = ASSET_DIR / "favicon.ico"
APPLE_TOUCH = ASSET_DIR / "apple-touch-icon.png"


def download_logo() -> None:
    response = requests.get(LOGO_URL, timeout=30)
    response.raise_for_status()
    LOGO_SOURCE.write_bytes(response.content)


def prepare_maria_photo() -> None:
    image = Image.open(MARIA_SOURCE).convert("RGB")
    image = ImageOps.exif_transpose(image)
    image.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
    image.save(MARIA_OUTPUT, format="JPEG", quality=88, optimize=True)


def prepare_favicon() -> None:
    image = Image.open(LOGO_SOURCE).convert("RGBA")
    width, height = image.size
    max_side = max(width, height)
    canvas = Image.new("RGBA", (max_side, max_side), (255, 255, 255, 0))
    offset = ((max_side - width) // 2, (max_side - height) // 2)
    canvas.paste(image, offset, image)

    favicon_png = canvas.resize((512, 512), Image.Resampling.LANCZOS)
    favicon_png.save(FAVICON_PNG, format="PNG", optimize=True)

    apple_icon = canvas.resize((180, 180), Image.Resampling.LANCZOS)
    apple_icon.save(APPLE_TOUCH, format="PNG", optimize=True)

    icon_sizes = [(16, 16), (32, 32), (48, 48), (64, 64)]
    canvas.save(FAVICON_ICO, format="ICO", sizes=icon_sizes)


def main() -> None:
    download_logo()
    prepare_maria_photo()
    prepare_favicon()
    print(MARIA_OUTPUT)
    print(FAVICON_ICO)
    print(FAVICON_PNG)
    print(APPLE_TOUCH)


if __name__ == "__main__":
    main()
