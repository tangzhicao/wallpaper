import json
import os
import subprocess
from PIL import Image
import imageio_ffmpeg

ROOT = r"d:\Antigravity\壁纸\桌面壁纸"
WP_DIR = os.path.join(ROOT, "Wallpapers")
GALLERY_DIR = os.path.join(ROOT, "WallpaperGallery")
MEDIA_DIR = os.path.join(GALLERY_DIR, "media")
DATA_JS = os.path.join(GALLERY_DIR, "wallpapers-data.js")

os.makedirs(MEDIA_DIR, exist_ok=True)
FF = imageio_ffmpeg.get_ffmpeg_exe()

# Category mapping for clean filter tabs in the gallery
def detect_category(folder_name: str, title: str) -> str:
    s = folder_name + " " + title
    if any(k in s for k in ("漫威", "钢铁侠", "格鲁特", "月光骑士")):
        return "漫威"
    if any(k in s for k in ("星际穿越", "黑洞", "宇宙")):
        return "科幻"
    if any(k in s for k in ("火影", "佩恩", "鼬", "我独自升级")):
        return "热血动漫"
    if any(k in s for k in ("古风", "绯雪", "仙逆", "王林", "暗黑幻想", "剑士")):
        return "古风仙侠"
    return "精选"


def transcode_preview(src_mp4: str, dst_mp4: str, max_sec: int = 12):
    # Try RTX NVENC first for speed; fallback to libx264
    cmd_nv = [
        FF, "-y", "-i", src_mp4, "-t", str(max_sec),
        "-vf", "scale=1280:800:flags=lanczos",
        "-r", "30",
        "-c:v", "h264_nvenc", "-rc", "vbr", "-cq", "26",
        "-maxrate", "3200k", "-bufsize", "6400k", "-preset", "p5",
        "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart",
        dst_mp4,
    ]
    res = subprocess.run(cmd_nv, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if res.returncode != 0:
        cmd_cpu = [
            FF, "-y", "-i", src_mp4, "-t", str(max_sec),
            "-vf", "scale=1280:800:flags=lanczos",
            "-r", "30",
            "-c:v", "libx264", "-crf", "24", "-maxrate", "3200k", "-bufsize", "6400k",
            "-preset", "fast", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart",
            dst_mp4,
        ]
        subprocess.check_call(cmd_cpu, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def make_cover_jpg(src_png: str, dst_jpg: str):
    im = Image.open(src_png).convert("RGB")
    im = im.resize((1280, 800), Image.Resampling.LANCZOS)
    im.save(dst_jpg, format="JPEG", quality=84, optimize=True)


def main():
    folders = sorted(
        d for d in os.listdir(WP_DIR)
        if os.path.isdir(os.path.join(WP_DIR, d))
    )
    items = []
    total_bytes = 0

    for folder in folders:
        src_dir = os.path.join(WP_DIR, folder)
        src_mp4 = os.path.join(src_dir, "wallpaper.mp4")
        src_cover = os.path.join(src_dir, "cover.png")
        meta_path = os.path.join(src_dir, "meta.json")
        if not os.path.exists(src_mp4):
            continue

        meta = {}
        if os.path.exists(meta_path):
            with open(meta_path, "r", encoding="utf-8") as f:
                meta = json.load(f)

        code = folder.split("_")[0]
        title = meta.get("title", folder)
        resolution = meta.get("resolution", "2560x1600")
        fps = meta.get("fps", 60)
        source = meta.get("source", "2.5D 高清动态")
        category = detect_category(folder, title)

        out_mp4_name = f"{code}_preview.mp4"
        out_jpg_name = f"{code}_cover.jpg"
        out_mp4 = os.path.join(MEDIA_DIR, out_mp4_name)
        out_jpg = os.path.join(MEDIA_DIR, out_jpg_name)

        if not os.path.exists(out_mp4):
            print(f"Encoding preview {code}: {title} ...", flush=True)
            transcode_preview(src_mp4, out_mp4, max_sec=12)
        if os.path.exists(src_cover) and not os.path.exists(out_jpg):
            make_cover_jpg(src_cover, out_jpg)

        sz_mb = round(os.path.getsize(out_mp4) / (1024 * 1024), 2)
        total_bytes += os.path.getsize(out_mp4)
        orig_mb = round(os.path.getsize(src_mp4) / (1024 * 1024), 1)
        items.append({
            "id": code,
            "folder": folder,
            "title": title,
            "category": category,
            "resolution": resolution,
            "fps": fps,
            "source": source,
            "previewVideo": f"media/{out_mp4_name}",
            "coverImage": f"media/{out_jpg_name}",
            "previewSizeMB": sz_mb,
            "originalSizeMB": orig_mb,
        })
        print(f"  -> {out_mp4_name} ({sz_mb} MB)", flush=True)

    with open(DATA_JS, "w", encoding="utf-8") as f:
        f.write("// 自动生成的壁纸库数据文件（可运行 build_gallery_assets.py 自动更新）\n")
        f.write("window.WALLPAPERS_DATA = ")
        json.dump(items, f, ensure_ascii=False, indent=2)
        f.write(";\n")

    print(f"DONE! {len(items)} wallpapers packaged. Total preview video size: {total_bytes / (1024*1024):.2f} MB")


if __name__ == "__main__":
    main()
