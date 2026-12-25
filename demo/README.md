# Video

[shelf.mp4](shelf.mp4) is a film of 46 seconds that follows one product through Shelf. It is built from Python scripts with [Blender](https://www.blender.org/) 5.3, without outside models or pictures.

The lunch box, its page, the merchant's answer and the choices of the customers come from [handmade/lunch-box.json](../handmade/lunch-box.json) and the recorded run in [results/loop.md](../results/loop.md). The merchant's answer is shortened in the speech bubble and complete on the page. The three gates show how every text is checked; which statement went how far was not recorded. The numbers at the end come from [results/recovery.md](../results/recovery.md) and [results/second-buyer.md](../results/second-buyer.md).

| File | What it has |
| --- | --- |
| `kit.py` | Shapes, text, robots, light and animation |
| `scene.py` | The story: what is where, when it moves, and the captions |
| `render.py` | Renders pictures and joins them |

Rendering uses an NVIDIA graphics card. Pictures go to `demo/out/`, and finished frames are not rendered again, so delete `demo/out/frames` after a change. The finished film is `demo/out/shelf.mp4`; copy it to `demo/` to publish it.

```bash
blender -b --python-exit-code 1 --python demo/render.py -- stills 3 22 45 --samples 16 --scale 50
blender -b --python-exit-code 1 --python demo/render.py -- frames
blender -b --python-exit-code 1 --python demo/render.py -- video
```
