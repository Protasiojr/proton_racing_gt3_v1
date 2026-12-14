"""Ajustes finais do UV da cena criada por redbull-uv.py."""
import bpy,numpy as np,os
s=bpy.context.scene
out=r'D:\10 - PROJETOS WEB\05 - CODEX - GPT\JOGOS\proton_racing_gt3_v1\assets\carros\porsche-redbull-uv'
img=next(i for i in bpy.data.images if i.name=='Red Bull • Pintura UV')
w,h=img.size
buf=np.empty(w*h*4,np.float32);img.pixels.foreach_get(buf);a=buf.reshape(h,w,4)[::-1]
door=np.ones((512,1024,4),np.float32);door[:,:,:3]=(.022,.043,.105)
crop=a[904:1048,403:684]
hh,ww=252,620
door[130:130+hh,202:202+ww]=crop[(np.arange(hh)*crop.shape[0]/hh).astype(int)[:,None],(np.arange(ww)*crop.shape[1]/ww).astype(int)[None,:]]
im=bpy.data.images.new('Red Bull • Portas UV',width=1024,height=512,alpha=False);im.pixels.foreach_set(door[::-1].ravel());im.update()
im.filepath_raw=os.path.join(out,'redbull-portas.png');im.file_format='PNG';im.save();im.pack()
main=next(m for m in bpy.data.materials if m.name=='Red Bull • Verniz e textura UV')
dm=main.copy();dm.name='Red Bull • Portas com UV lateral'
next(n for n in dm.node_tree.nodes if n.type=='TEX_IMAGE').image=im
for o in s.objects:
 if o.type!='MESH' or not o.get('pintura'):continue
 uv=o.data.uv_layers['RedBull_UV']
 hood=o.name.startswith('Object_400')
 door=o.name.startswith(('Object_434','Object_450'))
 if door:o.data.materials[0]=dm
 for li in o.data.loops:
  p=o.matrix_world@o.data.vertices[li.vertex_index].co
  if door:
   u=(p.y+.73)/1.30
   if p.x<0:u=1-u
   uv.data[li.index].uv=(u,(p.z-.258)/.72)
  elif hood:
   y=float(np.interp(p.y,[-2.09,-1.01],[1237,887]))
   uv.data[li.index].uv=((543+p.x*304)/w,1-y/h)
  elif o.name.startswith('Object_412'):
   uv.data[li.index].uv=((543+p.x/.808*244)/w,1-(132-(p.y-1.805)/.393*88)/h)
