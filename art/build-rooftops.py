"""Build the three rooftop landmarks in Blender. Run with --background --factory-startup --python."""
from pathlib import Path
from math import cos, sin, pi
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parents[1] / 'assets' / 'models'
palette = [
    ('Soot brick', (.19,.095,.067), .03), ('Wet dressed stone',(.24,.23,.19),.15),
    ('Cast iron',(.058,.10,.11),.64), ('Aged copper',(.32,.18,.085),.65),
    ('Verdigris',(.12,.235,.206),.46), ('Blue glass',(.27,.36,.34),.32),
    ('Lit opaline glass',(.87,.55,.21),.18), ('Dark slate',(.095,.14,.16),.30),
    ('Worn limestone',(.46,.38,.26),.10), ('Umber brick',(.235,.122,.082),.03),
]
mats=[]
for name,col,metal in palette:
    m=bpy.data.materials.new(name); m.diffuse_color=(*col,1); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(*col,1)
    bs.inputs['Metallic'].default_value=metal; bs.inputs['Roughness'].default_value=.38 if metal>.3 else .78
    if name=='Lit opaline glass':
        bs.inputs['Emission Color'].default_value=(*col,1); bs.inputs['Emission Strength'].default_value=.43
    if name=='Blue glass':
        bs.inputs['Emission Color'].default_value=(.32,.28,.16,1);bs.inputs['Emission Strength'].default_value=.35
    mats.append(m)

class Casting:
    def __init__(self): self.vertices=[]; self.faces=[]; self.slots=[]
    def poly(self,vertices,faces,mat):
        base=len(self.vertices);self.vertices.extend(vertices)
        self.faces.extend(tuple(base+i for i in face) for face in faces);self.slots.extend([mat]*len(faces))
    def block(self,x,y,z,w,d,h,mat):
        pts=[(x+a*w/2,y+b*d/2,z+c*h/2) for c in [-1,1] for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        self.poly(pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)
    def beam(self,a,b,r,mat,n=8,tip=None):
        a,b=Vector(a),Vector(b); normal=(b-a).normalized()
        u=normal.cross(Vector((0,0,1)) if abs(normal.z)<.9 else Vector((1,0,0))).normalized()
        v=normal.cross(u); top=r if tip is None else tip
        pts=[pos+scale*(u*cos(2*pi*j/n)+v*sin(2*pi*j/n)) for pos,scale in [(a,r),(b,top)] for j in range(n)]
        self.poly(pts,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)],mat)
    def arc(self,x,y,z,r,thick,depth,a,b,mat,n):
        # Extruded annulus in elevation; daylight is visible through each arch.
        pts=[(x+rad*cos(t),y+dy,z+rad*sin(t)) for i in range(n+1)
             for t in [a+(b-a)*i/n] for dy,rad in [(-depth/2,r),(-depth/2,r+thick),(depth/2,r+thick),(depth/2,r)]]
        faces=[(0,1,2,3),(4*n+3,4*n+2,4*n+1,4*n)]
        for i in range(n):
            k=4*i;faces.extend((k+j,k+4+j,k+4+(j+1)%4,k+(j+1)%4) for j in range(4))
        self.poly(pts,faces,mat)
    def finish(self,name,origin=(0,0,0)):
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(self.vertices,[],self.faces);mesh.update()
        uv=mesh.uv_layers.new(name='Metre coursing')
        for face in mesh.polygons:
            ax=max(range(3),key=lambda k: abs(face.normal[k]))
            for idx in face.loop_indices:
                pos=mesh.vertices[mesh.loops[idx].vertex_index].co
                uv.data[idx].uv=(pos[1] if ax==0 else pos[0],pos[1] if ax==2 else pos[2])
        for m in mats: mesh.materials.append(m)
        for f,slot in zip(mesh.polygons,self.slots):f.material_index=slot
        obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj);obj.location=origin
        return obj

def viaduct(g):
    for x in [-6,-3,0,3,6]:
        g.block(x,0,-2.75,.67,2.45,5.5,0)
        for course in range(10):
            g.block(x,-1.24,-5.3+.49*course,.71,.11,.44,9 if course%3 else 0)
        for z in [-4.75,-2.9,-1.14]: g.block(x,0,z,.82,2.62,.13,8)
    for x in [-4.5,-1.5,1.5,4.5]:
        g.arc(x,0,-2.35,1.2,.38,2.35,0,pi,0,16)
        for j in range(13):
            g.arc(x,-1.18,-2.35,1.16,.34,.16,j*pi/13+.008,(j+1)*pi/13-.008,8 if j%2 else 1,2)
        g.block(x,0,-.66,3.02,2.42,.77,0)
    g.block(0,0,-.18,12.8,2.75,.25,1);g.block(0,0,-.025,12.95,2.88,.11,8)
    for x in [-5.85,-3.9,-1.95,0,1.95,3.9,5.85]:
        g.beam((x,-1.28,0),(x,-1.28,.80),.047,2);g.beam((x,-1.28,.80),(x,-1.28,.88),.082,3)
    for z in [.34,.74]:g.beam((-5.85,-1.28,z),(5.85,-1.28,z),.035,2)

def fernery(g):
    # Faceted palm glass with an onion lantern, radial ribs and a raised copper drum.
    def point(t,k,r,h): return (r*cos(t)*cos(k),.3+r*.8*sin(t)*cos(k),1.0+h*sin(k))
    n=24;r=3.65;h=3.2
    g.beam((0,.3,0),(0,.3,1),r,2,24)
    for j in range(n):
        a,b=2*pi*j/n,2*pi*(j+1)/n
        for i in range(7):
            lo,hi=i*pi/16,(i+1)*pi/16
            p,q,s,t=point(a,lo,r,h),point(b,lo,r,h),point(b,hi,r,h),point(a,hi,r,h)
            g.poly([p,q,s,t],[(0,1,2,3)],6 if j%8 in (2,3,4) and i<4 else 5)
            g.beam(p,t,.045,4,6);g.beam(p,q,.037,3,6)
        g.beam((2.85*cos(a),.3+2.85*sin(a),.12),(2.85*cos(a),.3+2.85*sin(a),1.15),.075,3)
    for z,r0,r1 in [(4.02,.78,.66),(4.19,.68,.45),(4.64,.49,.05)]:
        g.beam((0,.3,z),(0,.3,z+.25),r0,4,16,r1)
    g.beam((0,.3,4.42),(0,.3,4.66),.44,6,12);g.beam((0,.3,4.8),(0,.3,5.36),.09,3,8,.017)

def crane(g):
    for x in [-2.2,2.2]:
        for y in [-.88,.88]:g.beam((x*1.25,y,0),(x*.66,y*.69,3.5),.14,2)
    for y in [-.8,.8]:
        for i in range(9):
            x=-5+i*1.23;z=3.35+(x+5)*.18
            for up in [0,.75]:g.beam((x,y,z+up),(x+1.23,y,z+.22+up),.09,4)
            g.beam((x,y,z),(x+1.23,y,z+.97),.065,2);g.beam((x,y,z+.75),(x+1.23,y,z+.22),.044,3)
        g.beam((5.6,y,5.5),(5.6,y,1.84),.028,2)
    g.block(5.6,0,1.76,.66,1.76,.19,3)
    for i in range(4):g.block(-3.1,0,.34+i*.32,2.1,1.55,.29,1 if i%2 else 7)
    g.block(1.12,0,2.95,1.7,1.46,1.16,4);g.block(1.12,-.75,3.06,1.45,.06,.69,6)
    for x in [.64,1.14,1.61]:g.block(x,-.80,3.07,.055,.08,.7,2)
    g.block(1.12,0,3.57,1.86,1.66,.13,7)

def regulator(g):
    for x in [-2.6,2.6]:
        g.block(x,0,1.55,.89,2.15,3.12,0)
        for i in range(5):g.block(x,0,.26+i*.7,1.02,2.22,.12,1)
    g.arc(0,0,2.91,2.28,.68,1.72,0,pi,0,24)
    for j in range(19):g.arc(0,-.90,2.91,2.23,.51,.19,j*pi/19+.005,(j+1)*pi/19-.005,1 if j%2 else 8,2)
    g.arc(0,-.49,2.82,1.95,.16,.31,0,2*pi,4,48)
    for j in range(24):
        a=j*pi/12
        g.beam((1.87*cos(a),-.72,2.82+1.87*sin(a)),(2.03*cos(a),-.72,2.82+2.03*sin(a)),.036,3,6)
    for x in [-4.55,4.55]:
        g.beam((x,0,-.1),(x,0,3.2),.34,4,16)
        for z in [.4,1.15,1.9,2.7,3.1]:g.beam((x,0,z),(x,0,z+.10),.4,3,16)

for name,build in [('palm-fernery',fernery),('freight-derrick',crane),('tidal-regulator',regulator)]:
    for obj in list(bpy.data.objects):bpy.data.objects.remove(obj,do_unlink=True)
    g=Casting();viaduct(g);build(g);g.finish('Masonry_and_ironwork')
    rotor=Casting()
    r={'palm-fernery':.51,'freight-derrick':.77,'tidal-regulator':1.78}[name]
    rotor.arc(0,0,0,r*.91,r*.09,.14,0,2*pi,3,36)
    for j in range(8):
        a=j*pi/4
        rotor.beam((0,0,0),(r*.96*cos(a),0,r*.96*sin(a)),r*.045,4)
        if name=='tidal-regulator':
            rotor.poly([(r*.20*cos(a),.04,r*.20*sin(a)),(r*.90*cos(a+.04),.04,r*.90*sin(a+.04)),(r*.88*cos(a+.43),.18,r*.88*sin(a+.43))],[(0,1,2)],4)
    rotor.beam((0,-.18,0),(0,.16,0),r*.16,3,14)
    pivot={'palm-fernery':(0,-2.65,1.38),'freight-derrick':(-1.67,-.96,2.79),'tidal-regulator':(0,-.55,2.82)}[name]
    rotor.finish('Governor',pivot)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_yup=True,export_cameras=False,export_lights=False)
