"""Build the constraint machine's local, transparent WebP atlas from Goosnav models.

python3 scripts/build-machine-art.py [--library ../goosnav-3D-assets] [--blender blender]
Requires Blender, Python with Pillow, and a hydrated copy of the 3D library. The web app
does not load these tools, the original models or any external assets. Index order is stable.
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# ID, title, matching terms, source relative to goosnav-3D-assets, camera direction,
# and optional full-name expression to isolate a single prop from an authored set.
ART = []


def add(id, name, tags, file, camera=(0.73, -1.6, 0.7), only=None):
    ART.append((id, name, tags.split(), file, camera, only))


def cast(id, title, file, tags, camera=(0.70, -1.8, 0.37)):
    add(id, title, tags, f"exports/{file}.glb", camera)


def prop(id, title, file, tags, camera=(0.65, -1.55, 0.9)):
    add(id, title, tags, f"props/ps1/{file}.glb", camera)


def odd(id, title, tags, camera=(0.7, -1.9, 0.8)):
    add(id, title, tags, f"exports/odd-products/{id}.glb", camera)


def stage(id, title, tags, location, only, camera=(0.72, -1.7, 0.65)):
    add(id, title, tags, f"environments/{location}/scene.glb", camera, only)


add("klerf", "Klerf", "person space astronaut moon travel", "characters/klerf-sprite/spritesheet-extended.png")
prop("mystery-box", "Mystery Box", "Mystery-Box-PS1", "object prize gift surprise trade shop")
stage(
    "golden-sock",
    "Golden sock",
    "prize art fashion award stage",
    "theatre-tv-studio",
    r"BG_(GoldenSock.*|PrizePlinth)",
)
cast("little-billy", "Little Billy", "little_billy_v2", "person child school student friend")
odd("drone-shopping-cart", "Drone shopping cart", "machine object shopping market delivery flying")
prop(
    "book-two", "Book Two", "book2_goosnav_dilemma", "book art story reading writing poetry", (0.22, -0.65, 2.0)
)
cast("slug", "Homunculus slug", "homunculus_slug_v1", "creature pet nature garden slow")
prop("beach-ball", "Beach ball", "habitat_beach_ball", "object prize game sports beach summer")
cast("astronaut", "Astronaut", "ps1guy_astronaut_v1", "person space science moon future")
cast("robot-boyfriend", "Robot boyfriend", "robot_boyfriend", "person machine romance friend robot technology")
cast("librarian", "Littlest librarian", "littlest_librarian_v12", "person book reader poem library archive")
prop("standard-brick", "Standard Brick", "Shop-Study-PS1", "object art build stone construction sale")
odd("time-sharing-machine", "Time-sharing machine", "machine time clock future schedule")
odd("dream-catcher", "Dream catcher", "machine object dream sleep magic")
odd("fact-check-scanner", "Fact-check scanner", "machine code science truth evidence detective")
odd("science-generator", "Science generator", "machine science invention energy electricity")
cast("skeleton", "Skeleton", "ps1guy_skeleton_v1", "person creature ghost bones mystery")
cast("cowboy", "Cowboy", "ps1guy_v10_theatre_cowboy", "person western sheriff cowboy costume")
cast(
    "spectacles", "Goosnav guy with glasses", "ps1guy_v12_fat_glasses", "person glasses expert teacher business"
)
cast("gooby", "Gooby-hat guy", "gooby_hat_guy", "person fashion hat actor")
cast("antler-crawler", "Antler crawler", "antler_crawler", "creature animal forest antlers")
cast("glove-bot", "Glove Bot", "glove_bot", "machine creature hand glove robot")
cast("walker", "Two-legged walker", "two_legged_walker", "machine travel vehicle robot walk")
cast("shoe-hat", "Shoe-hat creature", "shoe_hat_creature", "creature fashion shoe costume")
cast("worm", "Homunculus worm", "homunculus_worm_v1", "creature nature pet earth")
cast("mass", "Homunculus mass", "homunculus_mass_v1", "creature life biology alien")
odd("sleep-bot", "Sleep bot", "machine creature bed night dream sleep")
cast("crooked-hat", "Crooked-hat guy", "ps1guy_v10_theatre_crooked", "person hat wizard magic actor")
cast(
    "folding-chair",
    "Folding chair",
    "chair-folding",
    "object furniture meeting folding seat",
    (0.8, -1.7, 0.85),
)
cast("wooden-stool", "Wooden stool", "chair-stool", "object furniture cafe stage kitchen", (0.8, -1.7, 0.95))
add(
    "reader-statue",
    "The Reader",
    "art book sculpture poetry reading library",
    "exports/print-atelier/reader_150mm.stl",
    (0.66, -1.7, 0.54),
)
prop("rubber-ball", "Rubber ball", "habitat_rubber_ball", "object toy bounce game sports")
prop("bug-fashion", "Bug Fashion", "Bug-Fashion-PS1", "art object brick sculpture ink clothing")
odd("appendage-lengthener", "Appendage lengthener", "machine object tool hand invention")
odd("indignation-device", "Indignation device", "machine object anger sound noise")
prop("zine", "Goosnav Zine 09", "goosnav_zine_09", "book art comic print magazine writing", (0.22, -0.76, 2.0))
prop(
    "booster-pack",
    "Goosklerf booster pack",
    "goosklerf_booster_pack",
    "prize art object card collectible game",
    (0.18, -0.83, 2.0),
)
stage(
    "black-pyramid",
    "Black pyramid",
    "place art desert ancient monument",
    "black-pyramids",
    "Near_monument_geometry",
)
stage(
    "ferry",
    "Tidal ferry",
    "place object boat ship ferry travel water",
    "tidal-interchange",
    "Tidal_ferry_geometry",
)
stage(
    "observatory",
    "Copper Observatory",
    "place science space observatory planet",
    "copper-observatory",
    "Copper_observatory_geometry",
)
stage(
    "television",
    "Basement television",
    "object machine film television show media",
    "theatre-basement",
    r"BG_(ObsoleteTV|DeadScreen|ScreenSpiral)",
)
stage(
    "coffee",
    "Impossible coffee",
    "object food cafe drink coffee kitchen",
    "theatre-diner",
    r"BG_(ImpossibleCup|Coffee|CupHandle|SolidSteam)(\.\d+)?",
)
stage(
    "clock",
    "Noon-ish",
    "object time clock deadline minute",
    "theatre-diner",
    r"BG_(Clock|ClockHand).*",
    (0.17, -2, 0.22),
)
stage(
    "island",
    "Floating island house",
    "place home island sky house",
    "island-house",
    r"(Floating_island|House_shell|House_rooms)_geometry",
)
add(
    "lantern",
    "Settlement lantern",
    "object light night lamp",
    "environments/copper-observatory/modules.glb",
    (0.6, -1.7, 0.48),
    r"Kit_Lantern_.*",
)
stage(
    "prize-button",
    "Prize button",
    "prize machine object game switch button",
    "theatre-tv-studio",
    r"BG_(PrizeButton|PrizePlinth\.001)",
)
stage(
    "moon",
    "Earth from the moon base",
    "place space earth planet globe",
    "theatre-moon-base",
    r"BG_(Earth|Continent).*",
    (0.1, -2, 0.1),
)
cast("sock-hat", "Sock-hat guy", "sock_hat_v12", "person hat clothes comedy disguise")


def render(library, temp):
    import bpy
    from mathutils import Vector

    for id, _name, _, file, direction, only in ART:
        if file.endswith(".png"):
            continue
        dest = temp / (id + ".png")
        if dest.exists():
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if file.endswith(".stl"):
            bpy.ops.wm.stl_import(filepath=str(library / file))
            clay = bpy.data.materials.new("Fired clay")
            clay.use_nodes = True
            clay.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.57, 0.21, 0.075, 1)
            bpy.context.object.data.materials.clear()
            bpy.context.object.data.materials.append(clay)
        else:
            bpy.ops.import_scene.gltf(filepath=str(library / file), import_pack_images=True)
        sc = bpy.context.scene
        # Use the importer's first pose consistently across figures and props.
        sc.frame_set(1)
        meshes = []
        for ob in sc.objects:
            if ob.type == "MESH":
                if only and not re.fullmatch(only, ob.name):
                    ob.hide_render = True
                else:
                    meshes.append(ob)
        assert meshes, (id, only)
        graph = bpy.context.evaluated_depsgraph_get()
        pts = []
        for ob in meshes:
            obj = ob.evaluated_get(graph)
            # Evaluated vertices account for skinning, rather than trusting unposed bounds.
            pts.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
        view = Vector(direction).normalized()
        rot = (-view).to_track_quat("-Z", "Y")
        axes = [rot @ Vector(a) for a in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]
        bounds = [tuple(fn(p.dot(axis) for p in pts) for fn in (min, max)) for axis in axes]
        center = sum((a * ((lo + hi) / 2) for a, (lo, hi) in zip(axes, bounds)), Vector())
        size = max(bounds[i][1] - bounds[i][0] for i in range(2))
        depth = max(size, bounds[2][1] - bounds[2][0])
        bpy.ops.object.camera_add(location=center + view * depth * 3)
        cam = bpy.context.object
        cam.rotation_euler = rot.to_euler()
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = size * 1.08
        cam.data.clip_start = depth * 0.001
        cam.data.clip_end = depth * 8
        sc.camera = cam
        world = bpy.data.worlds.new("Softbox")
        sc.world = world
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[0].default_value = (0.78, 0.84, 0.93, 1)
        world.node_tree.nodes["Background"].inputs[1].default_value = 0.30
        for vec, power, color, softness in [
            ((-3, -4, 6), 2.25, (1, 0.94, 0.86), 0.16),
            ((4, -2, 2), 0.46, (0.78, 0.85, 1), 0.3),
            ((0.7, 1.5, 2), 1.2, (1, 0.95, 0.8), 0.14),
        ]:
            bpy.ops.object.light_add(type="SUN")
            light = bpy.context.object
            light.rotation_euler = (-Vector(vec)).to_track_quat("-Z", "Y").to_euler()
            light.data.energy = power
            light.data.color = color
            light.data.angle = softness
        sc.render.engine = "CYCLES"
        sc.cycles.device = "CPU"
        sc.cycles.samples = 12
        sc.cycles.use_denoising = True
        sc.render.threads_mode = "FIXED"
        sc.render.threads = 4
        sc.render.resolution_x = sc.render.resolution_y = 360
        sc.render.resolution_percentage = 100
        sc.render.image_settings.file_format = "PNG"
        sc.render.image_settings.color_mode = "RGBA"
        sc.render.film_transparent = True
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Medium High Contrast"
        sc.render.filepath = str(dest)
        bpy.ops.render.render(write_still=True)
        print("Rendered:", id, flush=True)


def pack(library, temp, output):
    from PIL import Image

    atlas = Image.new("RGBA", (1024, 768))
    metadata = []
    for i, (id, name, tags, file, _, __) in enumerate(ART):
        if file.endswith(".png"):
            sprite = Image.open(library / file).convert("RGBA").crop((384, 624, 576, 832))
        else:
            sprite = Image.open(temp / (id + ".png")).convert("RGBA")
        alpha = sprite.getchannel("A")
        box = alpha.point(lambda x: 255 if x > 10 else 0).getbbox()
        assert box, id
        sprite = sprite.crop(box)
        # Full figures retain their shapes in the main drum. The thin cast gets portraits
        # so hats, eyes and noses still read in the smaller 44px review and phone views.
        portrait = {
            "klerf": 0.46,
            "spectacles": 0.49,
            "crooked-hat": 0.56,
            "cowboy": 0.48,
            "librarian": 0.63,
            "astronaut": 0.40,
            "sock-hat": 0.58,
            "skeleton": 0.42,
            "gooby": 0.56,
        }.get(id)
        if portrait:
            sprite = sprite.crop((0, 0, sprite.width, round(sprite.height * portrait)))
            sprite = sprite.crop(sprite.getchannel("A").getbbox())
        scale = 118 / max(sprite.size)
        sprite = sprite.resize(tuple(round(v * scale) for v in sprite.size), Image.Resampling.LANCZOS)
        x = i % 8 * 128 + (128 - sprite.width) // 2
        y = i // 8 * 128 + (128 - sprite.height) // 2
        atlas.paste(sprite, (x, y))
        metadata.append(dict(id=id, index=i, tags=tags, name=name))
    assert len(metadata) == 48 and len({r["id"] for r in metadata}) == 48
    output.mkdir(parents=True, exist_ok=True)
    atlas.save(output / "art.webp", "WEBP", quality=86, method=6, alpha_quality=100)
    rows = ",\n".join("  " + json.dumps(item, separators=(",", ":"), ensure_ascii=False) for item in metadata)
    (output / "art.js").write_text(
        "// Generated by scripts/build-machine-art.py from the Goosnav 3D library.\n"
        "export const artAtlas = { url: '/machine/art.webp', columns: 8, rows: 6, cell: 128 };\n"
        "export const machineArt = [\n" + rows + "\n];\n"
    )


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--library", default=str(ROOT.parent / "goosnav-3D-assets"), type=Path)
    p.add_argument(
        "--blender", default=shutil.which("blender") or "/Applications/Blender.app/Contents/MacOS/Blender"
    )
    p.add_argument(
        "--cache",
        type=Path,
        help="Optional PNG cache; use a fresh directory after changing source art or render settings",
    )
    args = p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        cache = (args.cache or Path(tmp)).resolve()
        cache.mkdir(exist_ok=True, parents=True)
        lib = args.library.resolve()
        subprocess.run(
            [
                args.blender,
                "-b",
                "--python-exit-code",
                "1",
                "--python",
                str(Path(__file__).resolve()),
                "--",
                str(lib),
                str(cache),
            ],
            check=True,
        )
        pack(lib, cache, ROOT / "public/machine")


if __name__ == "__main__":
    if "--" in sys.argv:
        lib, folder = sys.argv[sys.argv.index("--") + 1 :]
        render(Path(lib), Path(folder))
    else:
        main()
