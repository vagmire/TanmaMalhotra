"""Render the exported browser meshes with Blender Cycles.
blender -b -t 4 -P portraits.py -- actors.json 1 /tmp/aqua 900
"""
import bpy, sys, json, math
from mathutils import Vector
from math import sqrt
path,who,out,res=sys.argv[sys.argv.index('--')+1:]
species=int(who);water=species in (1,2);sign=1 if species in (1,3) else -1
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=26;scene.cycles.use_denoising=False;scene.cycles.max_bounces=3
scene.render.resolution_x=int(res);scene.render.resolution_y=int(res)
scene.render.film_transparent=True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.image_settings.color_mode='RGBA'
scene.world=bpy.data.worlds.new('Moonlight')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.24,.32,.59,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.54
def surface(label,eye):
 mat=bpy.data.materials.new(label)
 mat.use_nodes=True
 nodes=mat.node_tree.nodes; links=mat.node_tree.links
 p=nodes.get('Principled BSDF')
 c=nodes.new('ShaderNodeVertexColor');c.layer_name='Scales'
 links.new(c.outputs[0],p.inputs['Base Color'])
 p.inputs['Metallic'].default_value=.1 if not eye else .0
 p.inputs['Roughness'].default_value=.39 if not eye else .19
 p.inputs['Specular IOR Level'].default_value=.29 if not eye else .14
 links.new(c.outputs[0],p.inputs['Emission Color'])
 p.inputs['Emission Strength'].default_value=.07 if not eye else .6
 return mat
skin=surface('Chromatic scales',False)
iris=surface('Iris',True)
def eye(x,y):
 r=x*x+y*y
 if math.hypot(x+.31,y-.36)<.239 or math.hypot(x-.33,y-.106)<.104:return (2.5,2.5,2.5)
 if r>.71:return (.001,.002,.014)
 if ((x-.04)/(.555 if water else .31))**2+((y-.065)/.684)**2<1:return (.001,.003,.016) if y<.27 else (.012,.029,.083)
 k=max(0,min(1,(y+.75)/1.31))
 return (.008,.95-.91*k,.96-.7*k) if water else (1.15-.64*k,.58-.57*k,.005)
for j,m in enumerate(json.load(open(path))[species]):
 def triples(v):return list(zip(*(iter(v),)*3))
 pos=[(x,-z,y) for x,y,z in triples(m['position'])]
 me=bpy.data.meshes.new('Anatomy')
 me.from_pydata(pos,[],triples(m['index'] or range(len(pos))))
 me.update()
 ob=bpy.data.objects.new(('Vulkar','Aquoro','Voltra','Briar')[species]+' • '+str(j),me);scene.collection.objects.link(ob)
 ob.data.materials.append(iris if m['iris'] else skin)
 ca=me.color_attributes.new('Scales','FLOAT_COLOR','POINT')
 colors=[eye(x,y) for x,y,_ in triples(m['xy'])] if m['iris'] else triples(m['color']) if m['color'] else [m.get('mat',[1,1,1])]*len(pos)
 for el,col in zip(ca.data,colors):el.color=(*col,1.)
 for f in me.polygons:f.use_smooth=True
 me.normals_split_custom_set_from_vertices([(x,-z,y) for x,y,z in triples(m['normal'])])
 # Subdivide the iris and retain hard catchlight edges at portrait sizes.
 if m['iris']:
  mod=ob.modifiers.new('Lens','SUBSURF');mod.levels=mod.render_levels=2
def orient(o,at):
 o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
def area(n,position,strength,col,size):
 light=bpy.data.lights.new(n,'AREA');light.shape='DISK';light.energy=strength;light.size=size;light.color=col
 o=bpy.data.objects.new(n,light);scene.collection.objects.link(o);o.location=position;orient(o,(0,0,2.5))
area('Key',(-sign*2.6,-6,8),920,(1,.85,.69),4)
area('Face',(sign*5,-6,3.2),440,(.52,.74,1) if water else (1,.68,.42),3.5)
area('Rim',(sign*4.3,3.5,4.3),1700,(.28,.85,1) if water else (1,.21,.033),2.8)
area('Backlight',(-sign*4,3.2,6),1450,(.38,.75,1),2)
area('Bounce',(0,-2,-3),240,(.2,.63,1) if water else (1,.27,.09),3)
cam=bpy.data.cameras.new('Portrait');obj=bpy.data.objects.new('Portrait',cam);scene.collection.objects.link(obj);scene.camera=obj
cam.lens=(44,57,48,54)[species];obj.location=(sign*6.91,-7.7,3.68);orient(obj,(0,0,2.29) if species else (-.4,.3,2.29))
scene.render.filepath=out+'.png'
bpy.ops.wm.save_as_mainfile(filepath=out+'.blend')
bpy.ops.render.render(write_still=True)
