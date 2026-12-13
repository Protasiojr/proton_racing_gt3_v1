"""Aplicação UV Red Bull no GLB fornecido. Executar na cena importada via MCP."""
import bpy, numpy as np, math, os, io, contextlib
from mathutils import Vector
ROOT=r'D:\10 - PROJETOS WEB\05 - CODEX - GPT\JOGOS\proton_racing_gt3_v1'
OUT=os.path.join(ROOT,'assets','carros','porsche-redbull-uv')
SOURCE=os.path.join(ROOT,'assets','carros','Porsche GT3 RS - Red Bull.png')
s=bpy.context.scene
img=bpy.data.images.load(SOURCE,check_existing=True)
w,h=img.size
buf=np.empty(w*h*4,dtype=np.float32)
img.pixels.foreach_get(buf)
a=buf.reshape(h,w,4)[::-1,:,:3]
Y,X=np.mgrid[0:h,0:w]
r,g,b=a[:,:,0],a[:,:,1],a[:,:,2]
red=(r>.23)&(r>g*1.65)&(r>b*1.35)
yellow=(r>.38)&(g>.21)&(b<g*.55)&(g>r*.45)
white=(np.minimum(np.minimum(r,g),b)>.53)
exterior=((Y>830)&((X<436)|(X>650)))|((Y>150)&(Y<830)&((X<340)|(X>745)))|((Y>1240)&(Y<1320))|((Y<132)&(Y>35))
near=np.zeros_like(red)
for dx,dy in [(i,j) for i in range(-5,6) for j in range(-5,6)]:
 near|=np.roll(np.roll(red,dx,1),dy,0)
mask=(red|yellow|(white&near))&exterior
regions=[(403,904,684,1048),(350,48,745,129),(294,271,340,452),(747,271,796,452)]
for x0,y0,x1,y1 in regions:
 mask[y0:y1,x0:x1]|=(red|yellow|white)[y0:y1,x0:x1]
atlas=np.ones((h,w,4),dtype=np.float32)
atlas[:,:,:3]=(.022,.043,.105)
atlas[:,:,:3][mask]=a[mask]
tex=bpy.data.images.new('Red Bull • Pintura UV',width=w,height=h,alpha=False)
tex.pixels.foreach_set(atlas[::-1].ravel())
tex.update()
tex.filepath_raw=os.path.join(OUT,'redbull-basecolor.png')
tex.file_format='PNG'
tex.save()
tex.pack()
def mat(name,texture=False,color=(.003,.006,.021,1)):
 m=bpy.data.materials.new(name)
 m.use_nodes=True
 bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 bs.inputs['Base Color'].default_value=color
 bs.inputs['Metallic'].default_value=.38
 bs.inputs['Roughness'].default_value=.27
 bs.inputs['Coat Weight'].default_value=.38
 if texture:
  t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=tex
  uv=m.node_tree.nodes.new('ShaderNodeUVMap');uv.uv_map='RedBull_UV'
  m.node_tree.links.new(uv.outputs['UV'],t.inputs['Vector'])
  m.node_tree.links.new(t.outputs['Color'],bs.inputs['Base Color'])
 return m
livery=mat('Red Bull • Verniz e textura UV',True)
navy=mat('Red Bull • Azul-marinho')
yellowmat=mat('Red Bull • Amarelo de destaque',color=(1,.62,.002,1))
painted=[]
anchors=[(-2.3,1315),(-2.09,1237),(-.735,887),(-.40,617),(.48,380),(1.62,245),(1.85,166),(2.26,138)]
def source_y(y):return float(np.interp(y,[p[0] for p in anchors],[p[1] for p in anchors]))
for o in list(s.objects):
 if o.type!='MESH' or not o.data.materials:continue
 old=o.data.materials[0].name.split('.')[0]
 if old!='EXT_Carpaint':continue
 o.data=o.data.copy()
 o.data.materials.clear();o.data.materials.append(livery)
 uv=o.data.uv_layers.new(name='RedBull_UV')
 uv.active_render=True
 o.data.uv_layers.active=uv
 world=[o.matrix_world@v.co for v in o.data.vertices]
 wing=o.name.startswith('Object_412')
 hood=o.name.startswith('Object_400')
 door=o.name.startswith(('Object_434','Object_450'))
 for face in o.data.polygons:
  for li in face.loop_indices:
   p=world[o.data.loops[li].vertex_index]
   if wing:
    x=543+p.x/.808*244;y=44+(p.y-1.805)/.393*88
   else:
    y=source_y(p.y)
    x=543+p.x*(304 if hood else 310)
    if door:
     # A faixa lateral da imagem é aberta em altura sobre cada porta.
     side=-1 if p.x<0 else 1
     x=543+side*(min(310,max(201,201+(1.0-p.z)*147)))
    elif p.z<.51 and abs(p.x)>.65:
     x=543+(1 if p.x>0 else -1)*(270+(p.z-.15)*70)
   uv.data[li].uv=(x/w,1-y/h)
 painted.append(o)
 o['pintura']='Red Bull • UV por painel'
 o['textura']='redbull-basecolor.png'
 # Espelhos e suportes de asa recebem o azul de base, sem pintar as grades.
for o in s.objects:
 if o.type=='MESH' and o.name.startswith(('Object_376','Object_432','Object_448')):
  o.data=o.data.copy();o.data.materials.clear();o.data.materials.append(navy)
s['referencia']=SOURCE
s['nota']='Pintura adaptada da imagem superior ao Porsche fornecido, com UV de capô, laterais e aerofólio. Modelo original preservado.'
print('Peças UV',[(o.name,len(o.data.polygons)) for o in painted])

stage=bpy.data.collections.new('Estúdio Red Bull')
s.collection.children.link(stage)
def aim(o,p=(0,0,.64)):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
c=bpy.data.cameras.new('Produto');cam=bpy.data.objects.new('Câmera Red Bull',c);stage.objects.link(cam)
cam.location=(5.6,-7.7,4.3);c.type='ORTHO';c.ortho_scale=5.85;aim(cam);s.camera=cam
for name,loc,power,size in [('Principal',(-3,-2,5),550,4),('Recorte',(3,2,4),650,3),('Frente',(1,-4,2),170,3)]:
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size
 o=bpy.data.objects.new(name,d);stage.objects.link(o);o.location=loc;aim(o)
s.world=bpy.data.worlds.new('Ambiente Red Bull');s.world.use_nodes=True
bg=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs['Color'].default_value=(.18,.22,.3,1);bg.inputs['Strength'].default_value=.5
s.render.resolution_x=1400;s.render.resolution_y=1000;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.render.filepath=os.path.join(OUT,'porsche-redbull-preview.png')
print('Pronto para conferência')
