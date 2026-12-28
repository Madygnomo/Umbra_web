"""
Script Blender 5.1 Headless:
Importa ASSETS/3D-MODELS/Alien/alien_Final.fbx, asigna las texturas optimizadas,
centra el origen alrededor del ojo principal y exporta public/models/alien-opt.glb (< 3MB).
"""

import os
import math
import bpy
import mathutils

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJ_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
ROOT_DIR = os.path.abspath(os.path.join(PROJ_DIR, "..", ".."))

FBX_PATH = os.path.join(ROOT_DIR, "ASSETS", "3D-MODELS", "Alien", "alien_Final.fbx")
TMP_TEX_DIR = os.path.join(SCRIPT_DIR, "tmp_tex")
OUT_GLB = os.path.join(PROJ_DIR, "public", "models", "alien-opt.glb")


def load_image(path, non_color=False):
    img = bpy.data.images.load(path, check_existing=True)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def setup_material(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.55
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.45

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    albedo_path = os.path.join(TMP_TEX_DIR, f"{mat.name}_albedo.jpg")
    normal_path = os.path.join(TMP_TEX_DIR, f"{mat.name}_normal.jpg")

    if os.path.exists(albedo_path):
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = load_image(albedo_path, non_color=False)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

        # Emision purpura sutil para el ojo unico
        if mat.name == "Eye_MAT":
            if "Emission Color" in bsdf.inputs:
                nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
                bsdf.inputs["Emission Strength"].default_value = 2.4
            bsdf.inputs["Roughness"].default_value = 0.12

    if os.path.exists(normal_path):
        ntex = nt.nodes.new("ShaderNodeTexImage")
        ntex.image = load_image(normal_path, non_color=True)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.inputs["Strength"].default_value = 0.85
        nt.links.new(ntex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=FBX_PATH)

    # Configurar materiales en todas las partes
    for mat in bpy.data.materials:
        if mat.name in [
            "Body_MAT", "Details_MAT", "Back_Details_MAT",
            "Claws_MAT", "Eye_Exterior_MAT", "Eye_MAT", "Tentacles_MAT"
        ]:
            setup_material(mat)

    # Orientar al Alien de frente (+Z hacia la camara) y centrar en Eye_Low
    # En Blender FBX original: Y=-0.043..+0.022 (frontal -Y), Z=-0.12..+0.10 (alto Z).
    # Al exportar glTF (+Y arriba, +Z frente), Blender convierte Z-up -> Y-up automaticamente,
    # por lo que si en Blender el frente apunta a -Y, en glTF apuntara a +Z.
    eye_obj = bpy.data.objects.get("Eye_Low")
    eye_center = mathutils.Vector((0.0, 0.0, 0.0))
    if eye_obj:
        bbox = [eye_obj.matrix_world @ mathutils.Vector(c) for c in eye_obj.bound_box]
        eye_center = sum(bbox, mathutils.Vector()) / 8.0

    # Emparentar todos los meshes a un Empty centrado para escalar limpio x20
    root = bpy.data.objects.new("UmbraAlienRoot", None)
    bpy.context.collection.objects.link(root)

    for obj in list(bpy.data.objects):
        if obj.type == "MESH":
            obj.location -= eye_center
            obj.parent = root

    root.scale = (20.0, 20.0, 20.0)
    bpy.context.view_layer.update()

    # Aplicar transformaciones para exportacion limpia
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            obj.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Eliminar Empty auxiliar
    bpy.data.objects.remove(root, do_unlink=True)

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_image_format="JPEG",
        export_jpeg_quality=84,
        export_yup=True,
        export_apply=True,
        export_draco_mesh_compression_enable=False,
    )
    print("Exportado GLB optimizado en:", OUT_GLB)


if __name__ == "__main__":
    main()
