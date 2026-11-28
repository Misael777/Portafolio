# Paso 1 de la conversión CAD: STEP -> STL teselado, una malla por pieza.
#
# Se ejecuta con el intérprete de FreeCAD (no necesita interfaz gráfica):
#   set CAD_SRC=C:\Users\linar\Documents\Trabajo\PROTESIS_SHOULDER\MATLAB
#   "C:\Program Files\FreeCAD 1.1\bin\freecadcmd.exe" scripts\cad\step_to_mesh.py
#
# Usa los STEP que exportó Simscape Multibody Link (*_ipt_*.STEP): están en el sistema de
# coordenadas local de cada pieza, que es justo el que usan las transformaciones de
# ModeloFinal.xml para armar el ensamble (paso 2, build_glb.py en Blender).
import glob
import os
import sys

import MeshPart
import Part

SRC = os.environ.get("CAD_SRC")
OUT = os.environ.get("CAD_OUT", os.path.join(os.path.dirname(os.path.abspath(__file__)), "out", "stl"))
if not SRC or not os.path.isdir(SRC):
    sys.exit("Define CAD_SRC con la carpeta que contiene los *_ipt_*.STEP")
os.makedirs(OUT, exist_ok=True)

# Desviación lineal en mm. Las piezas mecánicas son chicas (decenas de mm), así que 0.08 mm da
# cilindros redondos sin miles de triángulos. El maniquí solo es contexto: se tesela grueso.
DEFLECTION = {"Maniqui_sinBrazo": (1.5, 0.6)}
DEFAULT = (0.08, 0.35)

for path in sorted(glob.glob(os.path.join(SRC, "*_ipt_*.STEP"))):
    name = os.path.basename(path).split("_ipt_")[0]
    out = os.path.join(OUT, name + ".stl")
    if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(path):
        print("ok   " + name + " (sin cambios)")
        continue
    shape = Part.Shape()
    shape.read(path)
    lin, ang = DEFLECTION.get(name, DEFAULT)
    mesh = MeshPart.meshFromShape(Shape=shape, LinearDeflection=lin, AngularDeflection=ang, Relative=False)
    mesh.write(out)
    print("stl  %-20s %7d triángulos  bbox %s" % (name, mesh.CountFacets, shape.BoundBox))
