"""Modelo autoral da roda Proton GT3. Executar pelo MCP no Blender.

Eixo da roda: Y. Origem no centro. Dimensões em metros.
Não altera os arquivos-fonte do jogo nem a imagem de referência.
"""
import bpy
import math
import os
import bmesh
from mathutils import Vector, Matrix, Quaternion

PROJECT = r'D:\10 - PROJETOS WEB\05 - CODEX - GPT\JOGOS\proton_racing_gt3_v1'
OUT = os.path.join(PROJECT, 'assets', 'pneus', 'modelo-proton-gt3')
os.makedirs(OUT, exist_ok=True)
scene = bpy.data.scenes.new('PROTON GT3 • Aro dourado')
bpy.context.window.scene = scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
wheel = bpy.data.collections.new('RODA • Geometria exportável')
studio = bpy.data.collections.new('ESTÚDIO • Câmeras e iluminação')
scene.collection.children.link(wheel)
scene.collection.children.link(studio)
root = bpy.data.objects.new('Pneu Proton GT3 | Ø 704 × 284 mm', None)
wheel.objects.link(root)
root['referencia'] = 'Pneu Proton GT3 Aro Dourado - Topdown.png'
root['eixo_de_rotacao'] = 'Y'
root['diametro_m'] = 0.704
root['largura_m'] = 0.284
root['descricao'] = 'Aro dourado de 12 raios, seis janelas no cubo, pneu com sulcos e inscrições em relevo.'

def material(name, color, metallic=0.0, roughness=0.4, noise=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    m.diffuse_color = (*color, 1)
    if noise:
        ns = m.node_tree.nodes
        tex = ns.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = 820
        tex.inputs['Detail'].default_value = 2.5
        bump = ns.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.19
        bump.inputs['Distance'].default_value = 0.00018
        m.node_tree.links.new(tex.outputs['Fac'], bump.inputs['Height'])
        m.node_tree.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m

rubber = material('01 • Borracha grafite microtexturizada', (0.009, 0.011, 0.014), roughness=0.68, noise=True)
rubber_bsdf=next(n for n in rubber.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
rubber_bsdf.inputs['Specular IOR Level'].default_value=.19
gold = material('02 • Dourado acetinado forjado', (0.66, 0.335, 0.085), 0.82, 0.27)
gold_inner = material('03 • Interior do aro dourado', (0.34, 0.155, 0.035), 0.78, 0.34)
gold_edge = material('04 • Borda dourada polida', (0.83, 0.49, 0.16), 0.88, 0.21)
capmat = material('05 • Tampa central preta', (0.015, 0.019, 0.023), 0.25, 0.38, True)
metal = material('06 • Anéis de titânio escurecido', (0.13, 0.145, 0.16), 0.86, 0.25)
white = material('07 • Letras brancas vulcanizadas', (0.89, 0.91, 0.9), 0, 0.56)

def objmesh(name, verts, faces, mat, parent=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    wheel.objects.link(ob)
    if parent:
        ob.parent = root
    if mat:
        me.materials.append(mat)
    for f in me.polygons:
        f.use_smooth = True
    return ob

def lathe(name, profile, mat, segments=256, closed=True):
    verts, faces = [], []
    for i in range(segments):
        a = math.tau * i / segments
        for r, y in profile:
            verts.append((r * math.cos(a), y, r * math.sin(a)))
    n = len(profile)
    for i in range(segments):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n
            faces.append((i*n+j, ((i+1)%segments)*n+j, ((i+1)%segments)*n+k, i*n+k))
    return objmesh(name, verts, faces, mat)

def ring(name, r, y, tube, mat):
    profile = [(r + tube*math.cos(a*math.tau/12), y + tube*math.sin(a*math.tau/12)) for a in range(12)]
    return lathe(name, profile, mat)

# Carcaça fechada e arredondada, com sulcos realmente escavados na banda.
profile = [(.271,-.108),(.272,-.121),(.280,-.134),(.292,-.140),
           (.305,-.142),(.318,-.138),(.330,-.128),(.341,-.111),
           (.347,-.093),(.350,-.073),(.352,-.045),(.352,0),
           (.352,.045),(.350,.073),(.347,.093),(.341,.111),
           (.330,.128),(.318,.138),(.305,.142),(.292,.140),
           (.280,.134),(.272,.121),(.271,.108),(.269,.07),(.269,-.07)]
# Subdivisão linear de cada trecho do perfil para definir cortes finos.
fine = []
for i in range(len(profile)):
    a, b = profile[i], profile[(i+1)%len(profile)]
    for j in range(5):
        t = j/5
        fine.append((a[0]*(1-t)+b[0]*t, a[1]*(1-t)+b[1]*t))
verts, faces = [], []
N, P = 1536, len(fine)
for i in range(N):
    theta = math.tau*i/N
    for r,y in fine:
        depth = 0.0
        if r > .33:
            shoulder = min(1.0, max(0.0, (r-.33)/.014))
            phase = (theta/math.tau*48 + abs(y)*6.5) % 1
            dist = min(phase,1-phase)
            cut = max(0.0, 1.0-dist/.075)
            # Nervura central e diagonais da banda semi-slick.
            reach = min(1.0,max(0.0,(abs(y)-.018)/.022))
            depth = .0038*min(1.0,cut*2)*shoulder*reach
            for gy in (-.033,.033):
                depth = max(depth,.0018*max(0,1-abs(y-gy)/.0016))
        rr = r-depth
        verts.append((rr*math.cos(theta), y, rr*math.sin(theta)))
for i in range(N):
    for j in range(P):
        faces.append((i*P+j,((i+1)%N)*P+j,((i+1)%N)*P+(j+1)%P,i*P+(j+1)%P))
tire = objmesh('Pneu • Banda com 48 sulcos diagonais por ombro', verts, faces, rubber)

# Filetes moldados nas duas laterais.
for sign in (-1,1):
    for r,y,tube in ((.278,.132,.00065),(.285,.138,.00045),(.328,.132,.00055),(.332,.127,.00045)):
        ring('Borracha • Filete lateral',r,sign*y,tube,rubber)

lathe('Aro • Barril interno vazado',[(.263,-.111),(.269,-.119),(.275,-.114),(.273,-.095),(.263,.105),(.271,.117),(.269,.125),(.259,.119),(.255,.098),(.255,-.089)],gold_inner)
for s in (-1,1):
    lathe('Aro • Borda externa polida',[(.259,s*.111),(.261,s*.126),(.266,s*.131),(.273,s*.128),(.276,s*.121),(.275,s*.115),(.270,s*.119),(.267,s*.123),(.265,s*.119),(.265,s*.110)],gold_edge)
    ring('Aro • Filete de luz',.270,s*.128,.0013,gold_edge)
    ring('Aro • Degrau interno',.253,s*.110,.0028,gold)

def rounded(poly, fraction=.14, steps=6):
    pts = []
    for i,p in enumerate(poly):
        a,b=poly[i-1],poly[(i+1)%len(poly)]
        start=(p[0]+(a[0]-p[0])*fraction,p[1]+(a[1]-p[1])*fraction)
        end=(p[0]+(b[0]-p[0])*fraction,p[1]+(b[1]-p[1])*fraction)
        for j in range(steps+1):
            t=j/steps
            pts.append(((1-t)**2*start[0]+2*(1-t)*t*p[0]+t*t*end[0],(1-t)**2*start[1]+2*(1-t)*t*p[1]+t*t*end[1]))
    return pts

def polar(r,a):
    return (r*math.cos(a),r*math.sin(a))

def web_face(name, y, backside=False):
    cu=bpy.data.curves.new(name,'CURVE')
    cu.dimensions='2D'
    cu.resolution_u=12
    cu.fill_mode='BOTH'
    cu.extrude=.008
    cu.bevel_depth=.0018
    cu.bevel_resolution=3
    def loop(pts,reverse=False):
        if reverse:
            pts=list(reversed(pts))
        sp=cu.splines.new('POLY')
        sp.points.add(len(pts)-1)
        for v,p in zip(sp.points,pts):
            v.co=(*p,0,1)
        sp.use_cyclic_u=True
    loop([polar(.265,i*math.tau/256) for i in range(256)])
    loop([polar(.043,i*math.tau/96) for i in range(96)],True)
    # Doze aberturas externas com curvas suaves definem os doze raios.
    for i in range(12):
        a=math.pi/2+i*math.tau/12
        inner=.101 if i%2==0 else .120
        pts=[polar(inner,a-.065),polar(.147,a-.213),polar(.250,a-.244),
             polar(.256,a-.210),polar(.257,a),polar(.256,a+.210),
             polar(.250,a+.244),polar(.147,a+.213),polar(inner,a+.065)]
        loop(rounded(pts,.23,5),True)
    # Seis janelas triangulares junto ao cubo central.
    for i in range(6):
        a=i*math.tau/6
        pts=[polar(.064,a-.10),polar(.091,a-.25),polar(.097,a),polar(.091,a+.25),polar(.064,a+.10)]
        loop(rounded(pts,.32,6),True)
    ob=bpy.data.objects.new(name,cu)
    wheel.objects.link(ob)
    ob.parent=root
    ob.rotation_euler[0]=math.pi/2
    ob.location.y=y
    cu.materials.append(gold)
    return ob

web_face('Aro • Face forjada de 12 raios',-.111)

lathe('Cubo • Corpo central',[(.043,-.134),(.050,-.126),(.053,-.112),(.050,.109),(.042,.117),(.024,.117),(.024,-.128)],gold,128)
lathe('Cubo • Tampa preta convexa',[(0,-.140),(.015,-.140),(.033,-.139),(.040,-.136),(.041,-.132),(.039,-.128),(0,-.128)],capmat,128)
ring('Cubo • Anel metálico da tampa',.042,-.134,.0013,metal)
ring('Cubo • Filete interno preto',.0395,-.137,.00065,rubber)
lathe('Cubo • Verso preto',[(0,.123),(.039,.123),(.042,.117),(.042,.112),(0,.112)],capmat,128)

def cylinder_between(name, start, end, radius, mat, vertices=32):
    direction=Vector(end)-Vector(start)
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=direction.length,location=(Vector(start)+Vector(end))/2)
    ob=bpy.context.object
    ob.name=name
    for coll in list(ob.users_collection):
        coll.objects.unlink(ob)
    wheel.objects.link(ob)
    ob.parent=root
    ob.rotation_mode='QUATERNION'
    ob.rotation_quaternion=direction.to_track_quat('Z','Y')
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth=True
    bevel=ob.modifiers.new('Arestas suavizadas','BEVEL')
    bevel.width=.00065
    bevel.segments=3
    return ob

cylinder_between('Válvula • Base em borracha',(0,-.118,-.248),(0,-.133,-.248),.005,rubber)
cylinder_between('Válvula • Haste metálica',(0,-.129,-.248),(0,-.144,-.248),.0025,metal)
cylinder_between('Válvula • Tampa preta',(0,-.140,-.248),(0,-.150,-.248),.0034,capmat)

# Letras individuais dispostas no arco, sem decalques planos sobre os vazados.
font_path=r'C:\Windows\Fonts\arialbd.ttf'
font=bpy.data.fonts.load(font_path) if os.path.exists(font_path) else None
def lettering(label, center, side):
    radius=.295
    size=.049
    width=1.35
    advances=[]
    for c in label:
        advances.append((.33 if c==' ' else .76 if c in 'OM' else .69)*size*width)
    total=sum(advances)
    pos=-total/2
    for index,(ch,adv) in enumerate(zip(label,advances)):
        if ch!=' ':
            a=center-(pos+adv/2)/radius
            cu=bpy.data.curves.new('Letra '+ch,'FONT')
            cu.body=ch
            if font:
                cu.font=font
            cu.size=size
            cu.align_x='CENTER'
            cu.align_y='BOTTOM_BASELINE'
            cu.extrude=.00015
            cu.bevel_depth=.000035
            cu.bevel_resolution=1
            ob=bpy.data.objects.new('Inscrição • '+label+' • '+str(index)+' • '+str(side),cu)
            wheel.objects.link(ob)
            ob.parent=root
            ob.location=(radius*math.cos(a),side*.1434,radius*math.sin(a))
            # Eixo X tangente, Y radial; normal exterior -Y ou +Y.
            tangent=Vector((math.sin(a),0,-math.cos(a)))
            radial=Vector((math.cos(a),0,math.sin(a)))
            normal=tangent.cross(radial)
            if side>0:
                tangent=-tangent
                normal=-normal
            ob.rotation_euler=Matrix((tangent,radial,normal)).transposed().to_euler()
            ob.scale.x=width
            cu.materials.append(white)
        pos+=adv
for side in (-1,1):
    lettering('PROTON GT3',math.pi/2,side)
    lettering('PROTON GT3',-math.pi/2,side)

# Curvar o texto sobre a lateral e converter curvas em malhas exportáveis.
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
for ob in list(wheel.objects):
    if ob.type in {'CURVE','FONT'}:
        source=ob
        me=bpy.data.meshes.new_from_object(ob.evaluated_get(deps))
        name=source.name
        transform=source.matrix_world.copy()
        bpy.data.objects.remove(source,do_unlink=True)
        ob=bpy.data.objects.new(name,me)
        wheel.objects.link(ob)
        ob.parent=root
        ob.matrix_world=transform
        if ob.name.startswith('Inscrição'):
            bm=bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.triangulate(bm,faces=list(bm.faces))
            bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=2,use_grid_fill=True)
            bm.to_mesh(me)
            bm.free()
            transform=ob.matrix_world.copy()
            side=-1 if ob.location.y<0 else 1
            for v in me.vertices:
                p=transform@v.co
                r=math.hypot(p.x,p.z)
                lateral=profile[:12]
                ysurface=-.142
                for (r0,y0),(r1,y1) in zip(lateral,lateral[1:]):
                    if r0<=r<=r1 and r1>r0:
                        ysurface=y0+(y1-y0)*(r-r0)/(r1-r0)
                        break
                p.y=side*(abs(ysurface)+.0010)+p.y-side*.1434
                v.co=p
            ob.matrix_world=Matrix.Identity(4)
        for f in me.polygons:
            f.use_smooth=True

# Normais exteriores coerentes nas superfícies de revolução.
for ob in wheel.objects:
    if ob.type=='MESH':
        bm=bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.update()

# Referência empacotada somente no arquivo de trabalho, sem aparecer no render.
refpath=os.path.join(PROJECT,'assets','pneus','Pneu Proton GT3 Aro Dourado - Topdown.png')
if os.path.isfile(refpath):
    img=bpy.data.images.load(refpath,check_existing=True)
    img.pack()
    img.use_fake_user=True

stage_mat=material('Estúdio • Grafite',(.018,.024,.034),.12,.48)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.353))
floor=bpy.context.object
floor.name='Estúdio • Piso'
for c in list(floor.users_collection):
    c.objects.unlink(floor)
studio.objects.link(floor)
floor.data.materials.append(stage_mat)

def point_at(ob,target=(0,0,0)):
    ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()

def area(name, loc, power, color, size, size_y):
    ld=bpy.data.lights.new(name,'AREA')
    ld.energy=power*.55
    ld.color=color
    ld.shape='RECTANGLE'
    ld.size=size
    ld.size_y=size_y
    ob=bpy.data.objects.new(name,ld)
    studio.objects.link(ob)
    ob.location=loc
    point_at(ob)
    return ob

area('Luz • Softbox principal',(-.7,-1.0,1.3),110,(1,.89,.74),.65,1.3)
area('Luz • Recorte frio',(.65,.38,.85),150,(.72,.85,1),.35,1.2)
area('Luz • Faixa dourada',(.75,-.55,.25),65,(1,.78,.51),.19,.85)
area('Luz • Preenchimento frontal',(-.1,-1.5,.1),35,(.87,.92,1),1.2,.9)
world=bpy.data.worlds.new('Estúdio • Ambiente')
world.use_nodes=True
bg=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND')
bg.inputs['Color'].default_value=(.11,.13,.18,1)
bg.inputs['Strength'].default_value=.3
scene.world=world

def camera(name,loc,ortho):
    ca=bpy.data.cameras.new(name)
    ca.type='ORTHO'
    ca.ortho_scale=ortho
    ob=bpy.data.objects.new(name,ca)
    studio.objects.link(ob)
    ob.location=loc
    point_at(ob,(0,0,-.005))
    return ob
cam=camera('Câmera • Produto 3 quartos',(.63,-1.65,.48),.91)
front=camera('Câmera • Frontal referência',(0,-2,0),.80)
scene.camera=cam
scene.render.resolution_x=1400
scene.render.resolution_y=1400
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.film_transparent=False
scene.render.filepath=os.path.join(OUT,'proton-gt3-dourado-preview.png')

# Seleção visível e enquadrada ao abrir o .blend.
bpy.ops.object.select_all(action='DESELECT')
tire.select_set(True)
bpy.context.view_layer.objects.active=tire
for screen in bpy.data.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':
            ar.spaces.active.region_3d.view_distance=1.25
            ar.spaces.active.region_3d.view_location=(0,0,0)
            ar.spaces.active.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
            ar.spaces.active.shading.type='MATERIAL'
scene['Notas']='Modelo baseado na imagem fornecida. Roda independente; não integrada automaticamente ao jogo. Eixo Y, origem no centro.'
# Exportação e prévia final. Somente a roda entra no GLB.
bpy.ops.object.select_all(action='DESELECT')
for ob in wheel.objects:
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'proton-gt3-dourado.glb'),export_format='GLB',use_selection=True,use_active_scene=True,export_apply=True,export_cameras=False,export_lights=False)
bpy.ops.object.select_all(action='DESELECT')
tire.select_set(True)
bpy.context.view_layer.objects.active=tire
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'proton-gt3-dourado.blend'))
bpy.ops.render.render(write_still=True)
print('Modelo criado:',len(wheel.objects),'objetos. Salvo em:',OUT)
