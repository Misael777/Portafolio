# Paso 2 de la conversión CAD: STL por pieza + ModeloFinal.xml -> un GLB con el ensamble.
#
#   "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" -b --factory-startup ^
#       -P scripts\cad\build_glb.py -- <ModeloFinal.xml> <carpeta stl> <salida.glb> [preview.png]
#
# ModeloFinal.xml lo generó Simscape Multibody Link desde el ensamble de Inventor. Trae cada
# instancia (48: 12 piezas, varias repetidas en las 5 patas) con su rotación y traslación absolutas.
# Las piezas repetidas comparten la malla, así que el GLB las guarda una sola vez.
#
# Cada nodo se llama "<Pieza>:<n>" y lleva en extras la categoría ("part"), que el visor usa para
# la vista explosionada y los hotspots.
import math
import os
import sys
import xml.etree.ElementTree as ET

import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1 :]
XML, STL_DIR, OUT = args[0], args[1], args[2]
PREVIEW = args[3] if len(args) > 3 else None
# Simscape Link guarda la matriz 3x3 por filas (verificado con renders: por columnas las piezas quedan sueltas).
ROW_MAJOR = os.environ.get("ROT_ORDER", "row") == "row"

NS = {"s": "urn:mathworks:SimscapeMultibody:import"}
root = ET.parse(XML).getroot()
length_unit = root.find("s:DataUnits", NS).get("length")
TO_MM = {"millimeter": 1.0, "centimeter": 10.0, "meter": 1000.0}[length_unit]

# Categorías para colores, hotspots y explosión. Son solo agrupaciones visuales de las piezas.
CATEGORY = {
    "Maniqui_sinBrazo": "body",
    "Brazo": "arm",
    "Plataforma_Movil": "platform",
    "Encaje_esferico": "joint",
    "Anclaje": "base",
    "BaseGiratora": "base",
    "Base_CilindroMedio": "actuator",
    "Base_Vastago": "actuator",
    "CilindroMedio": "actuator",
    "Cilindro Grande": "actuator",
    "Tapa_CilindroGrande": "actuator",
    "Vastago": "rod",
}
COLORS = {  # (base color, metallic, roughness, alpha)
    "body": ((0.2, 0.26, 0.36), 0.0, 0.9, 0.16),
    "arm": ((0.78, 0.8, 0.84), 0.6, 0.38, 1.0),
    "platform": ((0.13, 0.75, 0.95), 0.35, 0.35, 1.0),
    "joint": ((0.62, 0.42, 0.98), 0.5, 0.3, 1.0),
    "base": ((0.5, 0.53, 0.58), 0.7, 0.45, 1.0),
    "actuator": ((0.86, 0.87, 0.9), 0.85, 0.3, 1.0),
    "rod": ((0.95, 0.75, 0.3), 0.9, 0.25, 1.0),
}

# --- escena vacía ---
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

materials = {}
for cat, (rgb, metallic, rough, alpha) in COLORS.items():
    m = bpy.data.materials.new("mat-" + cat)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    m.diffuse_color = (*rgb, alpha)  # color de la vista previa (Workbench)
    materials[cat] = m

# --- una malla por pieza ---
meshes = {}
for part in root.find("s:Parts", NS):
    name = part.get("name").rsplit(".", 1)[0]
    stl = os.path.join(STL_DIR, name + ".stl")
    bpy.ops.wm.stl_import(filepath=stl)
    obj = bpy.context.selected_objects[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.001)  # STL no comparte vértices
    bpy.ops.object.mode_set(mode="OBJECT")
    if CATEGORY.get(name) == "body":
        dec = obj.modifiers.new("dec", "DECIMATE")
        dec.ratio = 0.4
        bpy.ops.object.modifier_apply(modifier=dec.name)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
    for mod in list(obj.modifiers):  # aplica el "Smooth by Angle" para que el GLB lleve las normales
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = obj.data
    mesh.name = name
    mesh.materials.clear()
    mesh.materials.append(materials[CATEGORY.get(name, "base")])
    meshes[part.get("uid")] = (name, mesh)
    bpy.data.objects.remove(obj)

# --- raíz: datos en mm con Y arriba -> Blender en m con Z arriba (el exportador lo devuelve a Y arriba) ---
rig = bpy.data.objects.new("Prosthesis", None)
scene.collection.objects.link(rig)
rig.matrix_world = Matrix.Rotation(math.radians(90), 4, "X") @ Matrix.Scale(0.001, 4)


def floats(text):
    return [float(v) for v in text.split()]


count = {}
for inst in root.find("s:RootAssembly/s:InstanceTree", NS):
    part_name, mesh = meshes[inst.get("entityUid")]
    r = floats(inst.find("s:Transform/s:Rotation", NS).text)
    t = Vector(floats(inst.find("s:Transform/s:Translation", NS).text)) * TO_MM
    rot = Matrix((r[0:3], r[3:6], r[6:9])) if ROW_MAJOR else Matrix((r[0::3], r[1::3], r[2::3]))
    local = Matrix.Translation(t) @ rot.to_4x4()
    obj = bpy.data.objects.new(inst.get("name"), mesh)
    obj["part"] = part_name
    obj["category"] = CATEGORY.get(part_name, "base")
    scene.collection.objects.link(obj)
    obj.parent = rig
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = local
    count[part_name] = count.get(part_name, 0) + 1

print("instancias:", sum(count.values()), count)

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_extras=True,
    export_apply=True,
    export_yup=True,
    export_normals=True,
    export_texcoords=False,
    export_materials="EXPORT",
    export_cameras=False,
    export_lights=False,
    export_animations=False,
)
print("glb:", OUT, os.path.getsize(OUT) // 1024, "KB")

if PREVIEW:
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in scene.objects if o.type == "MESH" and o["category"] != "body" for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center, size = (lo + hi) / 2, (hi - lo).length
    # Póster 16:10 (portada de la tarjeta y respaldo sin WebGL): EEVEE, fondo transparente.
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 50
    scene.collection.objects.link(cam)
    cam.location = center + Vector((size * 0.75, -size * 1.25, size * 0.35))
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    for rot, energy in (((0.9, 0.1, 0.7), 4.0), ((1.2, 0.0, -2.2), 1.5)):
        sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        sun.data.energy = energy
        sun.rotation_euler = rot
        scene.collection.objects.link(sun)
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.05, 0.07, 0.1, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.8
    scene.world = world
    engines = {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items}
    scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else "BLENDER_EEVEE_NEXT"
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
