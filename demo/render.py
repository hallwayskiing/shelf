"""Renders the video or single pictures with Blender 5.3. See README.md in this folder.

blender -b --python-exit-code 1 --python demo/render.py -- frames [--part 1/2] [--samples 48]
blender -b --python-exit-code 1 --python demo/render.py -- stills 3 9.5 [--samples 16] [--scale 50]
blender -b --python-exit-code 1 --python demo/render.py -- video
"""
import argparse
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).parent))
from kit import FPS, frame
from scene import SECONDS, build

OUT = Path(__file__).parent / 'out'


def use_gpu(scene, samples):
    scene.render.engine = 'CYCLES'
    settings = bpy.context.preferences.addons['cycles'].preferences
    settings.compute_device_type = 'CUDA'
    settings.get_devices()
    for device in settings.devices:
        device.use = device.type == 'CUDA'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.denoising_use_gpu = True
    scene.cycles.max_bounces = 4
    scene.render.use_persistent_data = True
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080


def render(number, scene, path):
    scene.frame_set(number)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def join():
    """Puts the finished pictures together as an MP4."""
    pictures = sorted((OUT / 'frames').glob('*.png'))
    assert len(pictures) == SECONDS * FPS, f'{len(pictures)} of {SECONDS * FPS} frames are there'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    strip = scene.sequence_editor_create().strips.new_image('frames', str(pictures[0]), 1, 1)
    for picture in pictures[1:]:
        strip.elements.append(picture.name)
    strip.frame_final_duration = len(pictures)
    scene.frame_start, scene.frame_end = 1, len(pictures)
    scene.view_settings.view_transform = 'Standard'
    output = scene.render
    output.fps, output.resolution_x, output.resolution_y = FPS, 1920, 1080
    output.image_settings.media_type = 'VIDEO'
    output.image_settings.file_format = 'FFMPEG'
    output.ffmpeg.format, output.ffmpeg.codec = 'MPEG4', 'H264'
    output.ffmpeg.constant_rate_factor, output.ffmpeg.audio_codec = 'HIGH', 'NONE'
    output.use_file_extension = False
    output.filepath = str(OUT / 'shelf.mp4')
    bpy.ops.render.render(animation=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('what', choices=['frames', 'stills', 'video'])
    parser.add_argument('seconds', nargs='*', type=float)
    parser.add_argument('--part', default='1/1')
    parser.add_argument('--samples', type=int, default=48)
    parser.add_argument('--scale', type=int, default=100)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if args.what == 'video':
        return join()

    scene = build()
    use_gpu(scene, args.samples)
    scene.render.resolution_percentage = args.scale
    if args.what == 'stills':
        for second in args.seconds:
            render(frame(second), scene, OUT / 'stills' / f'{second:04.1f}.png')
        return
    part, parts = map(int, args.part.split('/'))
    for number in range(part, SECONDS * FPS + 1, parts):
        path = OUT / 'frames' / f'{number:04}.png'
        if not path.exists():
            render(number, scene, path)


main()
