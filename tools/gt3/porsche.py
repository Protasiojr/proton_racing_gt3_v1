"""Constrói o GT3 RS de jogo em uma cena própria no Blender 5. Execute no editor de texto ou via MCP."""
import bpy, math, io, contextlib, runpy
from math import sin, cos, pi, sqrt, exp, tau
from mathutils import Vector as V
from pathlib import Path

HERE=Path(__file__).resolve().parent
OUT=HERE.parents[1]/"assets"/"carros"/"gt3-rs-amarelo"
NAME="Porsche 911 GT3 RS • Amarelo Escuro"
TAG="proton_gt3rs_v1"
def begin():
    global sc, col, stage, root, mats, pieces
    if any(s.get("builder")==TAG for s in bpy.data.scenes):
        raise RuntimeError("Execute em um novo arquivo para preservar as edições no modelo atual.")
    sc=bpy.data.scenes.new(NAME)
    bpy.context.window.scene=sc
    sc.name=NAME
    sc["builder"]=TAG
    sc.unit_settings.system="METRIC"
    col=bpy.data.collections.new("GT3 RS • Modelo")
    stage=bpy.data.collections.new("Estúdio • Fora do GLB")
    for c in (col,stage): sc.collection.children.link(c)
    root=bpy.data.objects.new("Porsche_911_GT3_RS",None)
    root.empty_display_size=.18
    col.objects.link(root)
    mats={}
    pieces={}

def mat(name,rgb,metal=0.,rough=.4,coat=0.,emit=0.):
    if name in mats: return mats[name]
    m=bpy.data.materials.new(name)
    m["builder"]=TAG
    m.use_nodes=True
    m.diffuse_color=(*rgb,1)
    m.metallic=metal
    m.roughness=rough
    bs=next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    for k,v in {"Base Color":(*rgb,1),"Metallic":metal,"Roughness":rough,"Coat Weight":coat,"Coat Roughness":.105}.items():
        bs.inputs[k].default_value=v
    if emit:
        bs.inputs["Emission Color"].default_value=(*rgb,1)
        bs.inputs["Emission Strength"].default_value=emit
    mats[name]=m
    return m

def palette():
    global paint,glass,carbon,black,trim,steel,led,ruby,red,lens,meshmat,ice
    paint=mat("Amarelo Escuro | verniz",(.96,.493,.007),.42,.238,.55)
    glass=mat("Cristal fumê",(.014,.029,.047),.55,.137,.4)
    black=mat("Recessos",(.0025,.003,.004),.05,.52)
    carbon=mat("Carbono acetinado",(.022,.024,.029),.59,.3,.23)
    trim=mat("Frisos | grafite",(.052,.059,.069),.73,.235)
    steel=mat("Alumínio",(.54,.577,.61),.88,.2)
    led=mat("Luz de condução",(.78,.9,1),.12,.17,.1,2.3)
    ruby=mat("Lanternas | rubi",(.365,.002,.006),.39,.188,.5,.18)
    red=mat("Lanternas | LED",(.98,.008,.004),.2,.16,.25,1.4)
    lens=mat("Ótica | obsidiana",(.009,.013,.022),.66,.12,.45)
    ice=mat("Ótica | projetor",(.112,.187,.273),.68,.109,.48)
    meshmat=mat("Tela de admissão",(.011,.013,.016),.36,.43)
    # Texturas pequenas e repetíveis dos materiais, incorporadas no GLB.
    for m,size,patt in [(carbon,64,"carbon"),(meshmat,64,"grid")]:
        img=bpy.data.images.get("GT3RS_"+patt)
        if not img:
            img=bpy.data.images.new("GT3RS_"+patt,width=size,height=size,alpha=False)
            rgb=[]
            for j in range(size):
                for i in range(size):
                    u,v=i/size,j/size
                    if patt=="carbon":
                        a,b=(u+v)*4,(u-v)*4
                        flip=(int(math.floor(a))+int(math.floor(b)))%4<2
                        strand=a if flip else b
                        shade=.104+(.073 if flip else .02)*sin(pi*(strand%1))**.55+.012*sin(tau*strand*3)
                    else:
                        x,y=u*sqrt(3),v
                        d=min(max(abs(a)*sqrt(3)/2+abs(b)*.5,abs(b)) for a,b in [(x,y),(x-sqrt(3),y),(x,y-1),(x-sqrt(3),y-1),(x-sqrt(3)/2,y-.5)])
                        shade=.027 if d<.397 else (.225 if d<.435 else .135)
                    rgb.extend((shade*.96,shade,shade*1.06,1.))
            img.pixels.foreach_set(rgb)
            img.update()
            img.pack()
        nodes=m.node_tree.nodes
        tex=nodes.new("ShaderNodeTexImage")
        tex.image=img
        tex.location=(-480,210)
        bs=next(n for n in nodes if n.type=="BSDF_PRINCIPLED")
        m.node_tree.links.new(tex.outputs["Color"],bs.inputs["Base Color"])

def mix(a,b,t): return a*(1-t)+b*t
def clamp(x): return min(1.,max(0.,x))
def smooth(x):
    x=clamp(x)
    return x*x*(3-2*x)
def series(a,b,n): return [mix(a,b,i/n) for i in range(n+1)]
def interp(seq,x):
    # Hermite com tangentes limitadas nos máximos e mínimos da carroceria.
    if x<=seq[0][0]: return seq[0][1]
    if x>=seq[-1][0]: return seq[-1][1]
    def slope(i):
        a,b=seq[i],seq[i+1]
        return (b[1]-a[1])/(b[0]-a[0])
    def tangent(i):
        if i==0: return slope(0)
        if i==len(seq)-1: return slope(i-1)
        a,b=slope(i-1),slope(i)
        return 2*a*b/(a+b) if a*b>0 else 0
    i=next(j for j in range(len(seq)-1) if seq[j+1][0]>=x)
    a,b=seq[i],seq[i+1]
    h=b[0]-a[0]
    t=(x-a[0])/h
    return mix(a[1],b[1],smooth(t))+h*t*(1-t)*((1-t)*tangent(i)-t*tangent(i+1))

def part(name):
    global current
    current=pieces.setdefault(name,([],[],[],[]))
def face(ids,m,hint=None,smooth=True):
    verts,fs,ms,ss=current
    if hint is not None:
        p,q,r=[V(verts[i]) for i in ids[:3]]
        if (q-p).cross(r-p).dot(V(hint))<0: ids=ids[::-1]
    fs.append(ids)
    ms.append(m)
    ss.append(smooth)
def grid(rows,m,hint=None,wrap=False,flat=False):
    vs=current[0]
    off=len(vs)
    n=len(rows[0])
    for row in rows: vs.extend(row)
    for i in range(len(rows)-1):
        for j in range(n if wrap else n-1):
            a=off+i*n+j
            b=off+i*n+(j+1)%n
            f=(a,b,b+n,a+n)
            norm=hint(rows[i][j]) if callable(hint) else hint
            face(f,m if not callable(m) else m(i,j),norm,not flat)
def patch(pts,m,hint=None):
    vs=current[0]
    i=len(vs)
    vs.extend(pts)
    face(tuple(range(i,len(vs))),m,hint,False)
def loop(pts,m,hint,center=None):
    vs=current[0]
    i=len(vs)
    vs.extend(pts)
    vs.append(center if center is not None else sum(map(V,pts),V())/len(pts))
    for j in range(len(pts)):
        face((i+j,i+(j+1)%len(pts),i+len(pts)),m,hint)
def tube(pts,r,m,n=5,close=False):
    pts=list(map(V,pts))
    if close: pts.append(pts[0])
    rows=[]
    b=None
    for j,p in enumerate(pts):
        d=(pts[(j+1)%(len(pts)-1)]-pts[j-1 if j else -2]) if close else pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]
        d.normalize()
        b=d.orthogonal().normalized() if b is None else (b-b.dot(d)*d).normalized()
        c=d.cross(b)
        rr=r[j] if type(r) in (tuple,list) else r
        rows.append([p+rr*(cos(tau*k/n)*b+sin(tau*k/n)*c) for k in range(n)])
    grid(rows,m,wrap=True)
    if not close:
        patch(rows[0][::-1],m)
        patch(rows[-1],m)
def ball(center,size,m,n=12,h=6):
    x,y,z=center
    sx,sy,sz=size
    grid([[(x+sx*cos(t)*cos(a),y+sy*cos(t)*sin(a),z+sz*sin(t)) for a in series(0,tau,n)[:-1]] for t in series(-1.54,1.54,h)],m,wrap=True)
def prism(pts,vec,m):
    pts=list(map(V,pts))
    other=[p+V(vec) for p in pts]
    if (pts[1]-pts[0]).cross(pts[2]-pts[1]).dot(V(vec))<0:
        pts.reverse()
        other.reverse()
    grid([pts,other],m,wrap=True,flat=True)
    patch(pts[::-1],m)
    patch(other,m)
def rounded(poly,k=.14,steps=3):
    out=[]
    for i,p in enumerate(poly):
        p=V(p)
        a,b=map(V,(poly[i-1],poly[(i+1)%len(poly)]))
        for t in series(0,1,steps):
            out.append(tuple(p+(a-p)*k*(1-t)**2+(b-p)*k*t*t))
    return out
def finish(destination=None):
    for name,(verts,faces,materials,shade) in pieces.items():
        if not faces: continue
        data=bpy.data.meshes.new(name)
        data.from_pydata(verts,[],faces)
        slots=list(dict.fromkeys(materials))
        for m in slots: data.materials.append(m)
        data.polygons.foreach_set("material_index",[slots.index(m) for m in materials])
        data.polygons.foreach_set("use_smooth",shade)
        data.update()
        if carbon in slots or meshmat in slots:
            uv=data.uv_layers.new(name="UV")
            for f in data.polygons:
                m=slots[f.material_index]
                if m not in (carbon,meshmat): continue
                axes=[(1,2),(0,2),(0,1)][max(range(3),key=lambda k:abs(f.normal[k]))]
                for i in f.loop_indices:
                    p=data.vertices[data.loops[i].vertex_index].co
                    uv.data[i].uv=(p[axes[0]]*(48 if m==meshmat else 17),p[axes[1]]*(83 if m==meshmat else 17))
        o=bpy.data.objects.new(name,data)
        (destination if destination is not None else col).objects.link(o)
        o.parent=root

FR=-2.295
RE=2.18
AX=[(-1.32,.347,.381),(1.14,.36,.397)]
W=[(FR,.922),(-1.96,.952),(-1.4,.972),(-.95,.95),(-.4,.918),(.12,.917),(.51,.954),(1.13,1.01),(1.58,.985),(1.92,.952),(RE,.916)]
H=[(FR,.441),(-2.245,.505),(-2.12,.563),(-1.9,.62),(-1.52,.692),(-1.13,.753),(-.6,.787),(.5,.813),(1.14,.835),(1.56,.843),(1.91,.838),(2.12,.827),(RE,.786)]
F=[(FR,.434),(-2.24,.506),(-2.1,.606),(-1.84,.76),(-1.48,.866),(-1.24,.878),(-.92,.855),(-.43,.829),(.1,.841),(.63,.893),(1.09,.946),(1.37,.944),(1.73,.907),(2.04,.865),(RE,.787)]
def width(y):return interp(W,y)
def nose(u,y):
    return y+.329*abs(u)**2.85*smooth((-y-1.735)/.56)-.255*abs(u)**3.05*smooth((y-1.576)/.604)
def top(u,y,d=0):
    # Ombros largos e a depressão característica entre os faróis.
    x=abs(u)
    h,f=interp(H,y),interp(F,y)
    taper=smooth((y-FR)/.46)*smooth((RE-y)/.5)
    lift=interp([(0,0),(.29,-.022),(.45,.02),(.545,.245),(.63,.61),(.727,.95),(.77,1),(.815,.968),(.89,.735),(.945,.39),(1,0)],x)
    z=h+(f-h)*lift-.011*x*x+.013*taper*exp(-((x-.425)/.042)**2)
    z-=smooth((x-.815)/.185)*(.062*taper+.059)
    # Nos arcos, manter folga vertical sobre o pneu.
    z+=smooth((x-.76)/.24)*(.172*exp(-((y+1.335)/.627)**2)+.118*exp(-((y-1.17)/.695)**2))
    z+=smooth((x-.88)/.12)*.031*taper
    return V((u*width(y),nose(u,y),z+d))
def arch(y):
    for c,r,a in AX:
        if abs(y-c)<a+.009:
            return max(.142,r+sqrt(max(0,a*a-(y-c)**2))-.207*clamp((abs(y-c)-a)/.008))
    return .142
def sidepoint(s,y,z):
    hi=top(1,y).z
    ar=max(exp(-((y+1.32)/.54)**4),exp(-((y-1.14)/.58)**4))
    t=clamp((hi-z)/max(.001,hi-.142))
    inset=interp([(0,0),(.09,-.006),(.26,.001),(.69,.045),(.92,.056),(1,.047)],t)*(1-.78*ar)
    return V((s*(width(y)-inset),nose(1,y),z))
def body():
    global ys, us
    part("01 | Monocoque")
    ys=[FR,-2.277,-2.25,-2.215,-2.16,-2.085,-2.0,-1.91,-1.82,-1.745,-.885,-.78,-.63,-.48,-.30,-.1,.1,.29,.43,.55,.645,.703,1.6,1.69,1.8,1.9,2.,2.075,2.13,2.16,RE]
    for c,r,a in AX:
        ys+=[c+a*sin(t) for t in series(-pi/2,pi/2,22)]
        ys+=[c+q*(a+e) for q in (-1,1) for e in (.004,.008,.024)]
    ys=sorted(ys)
    us=[0,.12,.237,.325,.377,.414,.436,.46,.498,.545,.592,.639,.683,.724,.764,.804,.844,.885,.92,.95,.975,.991,1.]
    us=[-u for u in us[:0:-1]]+us
    rows=[]
    for y in ys:
        hi=top(1,y).z
        lo=arch(y)
        sides=[sidepoint(1,y,mix(hi,lo,t)) for t in (.053,.19,.39,.61,.81,.96,1)]
        rows.append([V((-p.x,p.y,p.z)) for p in sides[::-1]]+[top(u,y) for u in us]+sides)
    grid(rows,paint)
    for s in (-1,1):
        for c,r,a in AX:
            sy=[y for y in ys if abs(y-c)<=a+.0081]
            lip=[sidepoint(s,y,arch(y)) for y in sy]
            grid([lip,[p+V((-s*.013,0,-.005)) for p in lip],[p+V((-s*.043,0,-.006)) for p in lip],[p+V((-s*.365,0,-.006)) for p in lip]],lambda i,j: carbon if i==0 else black,(s,0,-.25))
            inner=[V((s*.57,p.y,p.z)) for p in lip]
            patch(inner,black,(s,0,0))
            edge=[]
            for p in lip:
                v=V((0,p.y-c,max(0,p.z-r))).normalized()
                edge.append(p+V((s*.003,0,0))+v*.006)
            tube(edge,.0065,carbon,5)
        # Estribo, lâmina inferior e aleta dianteira da roda traseira.
        grid([[(s*x,y,z) for x,z in [(width(y)-.069,.208),(width(y)-.026,.16),(width(y)+.007,.135),(width(y)+.011,.095),(width(y)-.075,.09)]] for y in [-.928,-.87,-.66,-.32,.16,.48,.64,.73]],carbon,(s,0,.26))
        tube([(s*(width(y)+.009),y,.131) for y in [-.914,-.68,-.37,.1,.44,.64,.72]],.005,trim,4)
        prism([(s*.952,.715,.105),(s*.95,.721,.348),(s*.934,.661,.271),(s*.923,.47,.116)],(s*.014,0,0),carbon)
    patch([(x,y,.119) for x,y in [(-.54,-2.18),(.54,-2.18),(.65,-1.4),(.79,-.79),(.82,.65),(.57,1.21),(.56,2.04),(-.56,2.04),(-.57,1.21),(-.82,.65),(-.79,-.79),(-.65,-1.4)]],black,(0,0,-1))
    for end in (FR,RE):
        grid([[top(u,end) for u in us]]+[[bumper(u,end,t) for u in us] for t in (.06,.14,.27,.48,.71,.88,1)],paint,(0,1 if end==RE else -1,.1))
    def floor_row(y):
        floor=sidepoint(1,y,.142)
        if y in (FR,RE):return [bumper(u,y,1.) for u in us]
        return [(u*floor.x,nose(u,y),.142) for u in us]
    for seq in [[FR,-2.084,-1.872,-1.709],[-.931,-.32,.739],[1.548,1.91,RE]]:
        grid([floor_row(y) for y in seq],black,(0,0,-1))
def bumper(u,end,t):
    p=top(u,end)
    return V((mix(p.x,sidepoint(1 if u>=0 else -1,end,mix(p.z,.142,t)).x*abs(u),abs(u)), p.y+(1-abs(u)**3)*(.019 if end==RE else -.018)*sin(pi*t),mix(p.z,.142,t)))

def view(x=5,y=-7.4,z=3.45,scale=None,target=(0,-.03,.6),size=1100,ratio=.69):
    c=bpy.context.scene.camera
    c.location=(x,y,z)
    c.rotation_euler=(V(target)-c.location).to_track_quat('-Z','Y').to_euler()
    c.data.type="ORTHO" if scale else "PERSP"
    if scale:c.data.ortho_scale=scale
    else:c.data.lens=65
    s=bpy.context.scene
    s.render.resolution_x=size
    s.render.resolution_y=round(size*ratio)
    s.render.resolution_percentage=100
    bpy.context.view_layer.update()
def showroom():
    ca=bpy.data.cameras.new("Produto 65 mm")
    cam=bpy.data.objects.new("Câmera • GT3 RS",ca)
    stage.objects.link(cam)
    sc.camera=cam
    view(5.95,-7.4,3.01,ratio=.654)
    ground=bpy.data.meshes.new("Ciclorama")
    ground.from_pydata([(-160,-160,-.004),(160,-160,-.004),(160,160,-.004),(-160,160,-.004)],[],[(0,1,2,3)])
    ground.materials.append(mat("Estúdio • Chumbo",(.036,.046,.064),.12,.4))
    stage.objects.link(bpy.data.objects.new("Piso",ground))
    sc.world=bpy.data.worlds.new("Estúdio")
    sc.world.use_nodes=True
    bg=next(n for n in sc.world.node_tree.nodes if n.type=="BACKGROUND")
    bg.inputs["Color"].default_value=(.33,.375,.47,1)
    bg.inputs["Strength"].default_value=.48
    def light(name,pos,pow,w,h,col,aim=(0,0,.5)):
        d=bpy.data.lights.new(name,"AREA")
        d.energy=pow
        d.color=col
        d.shape="RECTANGLE"
        d.size=w
        d.size_y=h
        o=bpy.data.objects.new(name,d)
        stage.objects.link(o)
        o.location=pos
        o.rotation_euler=(V(aim)-V(pos)).to_track_quat('-Z','Y').to_euler()
    light("Caixa • Esquerda",(-3,-2,5),500,2.5,5.3,(1,.92,.81))
    light("Faixa • Teto",(.45,1.5,5.7),450,1.,5,(.88,.94,1))
    light("Recorte • Traseira",(-4.9,4.3,2.5),490,4,.83,(.64,.79,1))
    light("Faixa • Lateral",(4,1,1.45),365,4.8,1,(1,.95,.88))
    light("Caixa • Frente",(1,-5.2,2.),220,4,1.65,(.78,.87,1))
    try: sc.view_settings.view_transform="Khronos PBR Neutral"
    except TypeError: pass
    sc.view_settings.look="None"
    sc.view_settings.exposure=-.74
    try:
        sc.render.engine="CYCLES"
        sc.cycles.samples=32
        sc.cycles.max_bounces=4
        sc.cycles.use_denoising=True
    except TypeError: pass
    sc.render.image_settings.file_format="PNG"
    sc.render.filepath=str(OUT/"gt3-rs-amarelo.png")
def build():
    begin()
    palette()
    body()
    if "cabin" in globals(): cabin()
    if "optics" in globals(): optics()
    if "fascia" in globals(): fascia()
    if "flanks" in globals(): flanks()
    if "tail" in globals(): tail()
    if "wing" in globals(): wing()
    finish()
    runpy.run_path(str(HERE/"rodas.py"))["criar_rodas"](root,col,mat)
    showroom()
    bpy.context.view_layer.update()
    print("Triângulos",sum(len(o.data.loop_triangles) for o in col.objects if o.type=="MESH"))

# Arestas de referência do teto, do para-brisa e da janela lateral.
C=[(-.838,.78,.848),(-.742,.744,.911),(-.52,.68,1.062),(-.31,.622,1.183),(-.18,.583,1.23),(-.096,.566,1.249),(.13,.547,1.27),(.34,.539,1.269),(.574,.526,1.25),(.696,.52,1.224),(.866,.51,1.172),(1.1,.501,1.085),(1.32,.501,.988),(1.49,.51,.919),(1.644,.528,.841)]
def cabin_edge(y):
    x=interp([(p[0],p[1]) for p in C],y)
    z=interp([(p[0],p[2]) for p in C],y)
    return x,z
def windshield(u,y,d=0):
    x,z=cabin_edge(y)
    a=abs(u)
    q=smooth((y+.838)/.18)
    b=smooth((1.644-y)/.18)
    yy=y-(.249*(1-smooth((y+.838)/.815))+.026)*(1-a*a)+.089*(1-a*a)*smooth((y-.55)/.9)
    p=top(u*x/width(yy),yy)
    arch=.047*(1-a**2.85)
    zz=mix(p.z-.003,z+arch,q*b)
    if y<-.65: zz=max(zz,p.z+.008)
    if y>1.48: zz=max(zz,p.z+.001)
    return V((u*x,yy,zz+d))
def sill(y):
    x,z=cabin_edge(y)
    return mix(x,interp([(-.838,.78),(-.62,.789),(-.27,.78),(.35,.743),(.69,.708),(1.22,.642),(1.645,.528)],y),smooth((y+.838)/.055))
def sw(s,y,t,d=0):
    a=windshield(1,y)
    b=top(sill(y)/width(y),y,-.003)
    p=mix(a,b,t)
    p.x=s*(p.x+.019*sin(pi*t)*smooth((y+.838)/.29)*smooth((1.644-y)/.329)+d)
    return p
def cabin(simple=False):
    part("02 | Teto e vidros")
    cy=[-.838,-.82,-.789,-.759,-.715,-.648,-.553,-.43,-.327,-.25,-.185,-.146,-.13,-.108,-.071,.018,.15,.29,.425,.542,.616,.642,.66,.703,.757,.829,.9,.975,1.061,1.147,1.222,1.29,1.321,1.376,1.409,1.461,1.527,1.594,1.644]
    xx=[0,.22,.42,.61,.75,.86,.916,.945,.971,.989,1.]
    xx=[-x for x in xx[:0:-1]]+xx
    def roofmat(i,j):
        y=cy[i]
        x=abs((xx[j]+xx[j+1])*.5)
        if y<-.13:
            if x>.97: return paint
            return black if x>.945 or y<-.789 or y>=-.146 or (x>.916 and (y<-.759 or y>=-.185)) else glass
        if y>=.66 and y<1.409:
            return paint if x>.99 else black if x>.945 or y<.703 or y>=1.376 else glass
        return paint
    if simple:
        cy=[y for i,y in enumerate(cy) if i not in {1,5,7,9,14,16,17,20,24,26,28,31,35,37}]
        xx=[u for u in xx if abs(u) not in (.22,.61,.916,.989)]
    grid([[windshield(u,y) for u in xx] for y in cy],roofmat,(0,0,1))
    for s in [-1,1]:
        def columns(y):
            l=interp([(-.838,.85),(-.715,.295),(-.43,.132),(-.13,.075),(.43,.076),(.62,.13),(.8,.305),(.975,.55),(1.147,.777),(1.222,.868),(1.29,.875)],y)
            g=min(.045,(.925-l)*.37)
            return [0,l*.5,l,l+g,mix(l,.925,.30),mix(l,.925,.55),mix(l,.925,.78),.925-g,.925,.973,1.]
        def winmat(i,j):
            y=cy[i]
            if j<2 or j>=8 or y>=1.29 or y<-.789: return paint
            return glass if 3<=j<7 and not (.425<=y<.542) and y<1.222 else black
        ids=[0,2,3,5,7,8,10] if simple else list(range(11))
        grid([[sw(s,y,columns(y)[j]) for j in ids] for y in cy],lambda i,j:winmat(i,ids[j]),(s,0,.28))
        if simple: continue
        tube([sw(s,y,columns(y)[2],.003) for y in cy[2:32]],.006,black,5)
        for t in [.922]:
            tube([sw(s,y,t,.0015) for y in cy[2:31]],.01,black,5)
        # Friso do teto e guarnição.
        tube([windshield(.978*s,y,.001) for y in cy[12:23]],.004,black,5)
        tube([windshield(.974*s,y,.001) for y in cy[1:13]],.009,paint,6)
    if simple: return
    for s in (-1,1):
        tube([windshield(s*(.035+.825*t),-.815+.026*t+.031*sin(t*pi),.014) for t in series(0,1,11)],.009,trim)
        tube([windshield(s*u,y,.018) for u,y in [(.07,-.812),(.275,-.775),(.52,-.757)]],.006,trim)
    # Junção entre tampa do motor e vigia traseira.
    tube([windshield(u,1.398,.001) for u in xx],.01,carbon)

def optics():
    part("03 | Faróis e capô")
    for s in (-1,1):
        def l(a,b,d=0):
            u=.74+.143*a-.018*b
            return top(s*u,-1.855+.238*b,.015+.043*(1.-a*a-b*b)+d)
        def ellipse(a,b,w,h,d,nn=24):
            return [l(a+w*cos(t),b+h*sin(t),d) for t in series(0,tau,nn)[:-1]]
        norm=(s*.32,-.56,1.)
        # Farol oval com vedação, aro usinado e refletores independentes.
        grid([ellipse(0,0,r,r,h,36) for r,h in [(1.065,-.025),(1.045,-.002),(1.012,.003),(.956,.004),(.929,.006),(.864,.003),(.68,.001),(.45,.001),(.2,.001)]],
             lambda i,j:[paint,black,black,trim,carbon,lens,lens,lens][i],norm,True)
        loop(ellipse(0,0,.20,.20,.001),lens,norm,l(0,0,.001))
        for b,w,h in [(.17,.39,.308),(-.49,.346,.221)]:
            grid([ellipse(0,b,w*r,h*r,d,18) for r,d in [(1.14,.006),(1.,.011),(.89,.012),(.794,.010),(.59,.013),(.21,.022)]],
                 lambda i,j:[black,steel,trim,lens,ice][i],norm,True)
            loop(ellipse(0,b,w*.21,h*.21,.021,18),ice,norm,l(0,b,.022))
        for k in (-1,1):
            for b in (-.226,.508):
                a=k*(.50 if b<0 else .435)
                for r,d,m in [(1.25,.012,steel),(.96,.015,led)]:
                    loop([l(a+u*r,b+v*r,d) for u,v in rounded([(-.142,-.065),(.14,-.065),(.14,.065),(-.142,.065)],.30,2)],m,norm,l(a,b,d+.002))
            tube([l(k*.823*cos(t),.848*sin(t),.006) for t in series(-.45,.88,8)],.0035,steel,4)
        # Duas saídas de ar com tela e defletores longitudinais na tampa.
        def v(a,t,dh=0):
            y=-1.946+.376*t+.023*a
            return top(s*(.219+.146*a+.041*a*t),y,.011+dh)
        grid([[v(u,t) for u in series(0,1,5)] for t in series(0,1,7)],meshmat,(0,0,1))
        grid([[v(u,t,d) for t in series(0,1,8)] for u,d in [(-.081,-.012),(-.048,.026),(0,.039),(.048,.035),(.079,-.002)]],lambda i,j:paint if i<3 else carbon,(0,0,1))
        for t in [.207,.47,.746]:
            tube([v(x,t,.006+.004*x) for x in series(.069,.983,4)],.0055,trim,4)
        grid([[v(x,t,z) for x in series(0,1,6)] for t,z in [(0,-.003),(.039,.014),(.07,.012)]],paint,(0,0,1))
        tube([v(x,1,.002) for x in series(0,1,6)],.005,black)
        # Fendas sobre a caixa da roda e vincos do capô.
        for k in range(3):
            def slot(a,b):
                return top(s*(.797+.147*a),-1.505+k*.095+.08*b-.104*a,.008+.014*b)
            grid([[slot(x,t) for x in series(.0,1,7)] for t in [0,.5,1]],carbon,(s*.5,0,1))
            tube([slot(x,1) for x in series(0,1,7)],.005,trim,4)
        tube([top(s*u,y,.0028) for u,y in [(.0,-2.169),(.155,-2.169),(.30,-2.164),(.375,-2.153),(.405,-2.129),(.428,-2.04),(.464,-1.855),(.505,-1.64),(.548,-1.46),(.601,-1.28),(.668,-1.043),(.683,-.881)]],.0037,black,5)
    # Escudo dianteiro em relevo.
    def badge(x,y,z):return top(x,-2.066+y,z)
    for a,m,h in [(1.,steel,.007),(.93,black,.009),(.83,paint,.0105)]:
        loop([badge(x*a,y*a,h) for x,y in [(-.034,.039),(0,.044),(.034,.039),(.029,-.016),(.019,-.033),(0,-.046),(-.019,-.033),(-.029,-.016)]],m,(0,0,1))
    for i in (-1,1):
        for k in [0,1,2]:
            x=i*.014
            y=i*.012+.007*k
            patch([badge(x+a,y+b,.012) for a,b in [(-.008,-.0025),(.008,-.0025),(.008,.0025),(-.008,.0025)]],black if k%2 else ruby,(0,0,1))
    patch([badge(x,y,.014) for x,y in [(-.006,.014),(.006,.014),(.007,-.008),(0,-.016),(-.007,-.008)]],black,(0,0,1))

def endpt(u,z,dist=0,end=FR):
    p=top(u,end)
    t=clamp((p.z-z)/(p.z-.142))
    b=bumper(u,end,t)
    return V((b.x,b.y+dist*(-1 if end==FR else 1),z))
def vent(outline,end=FR,depth=.05):
    center=sum([V(p) for p in outline],V((0,0)))/len(outline)
    curve=rounded(outline,.146,3)
    def ring(k,dist):
        return [endpt(*mix(center,V(p),k),dist,end) for p in curve]
    h=(0,-1 if end==FR else 1,0)
    # Grade subdividida acompanhando a curvatura da máscara.
    rs=[(1.04,-.008),(1.015,depth*.46),(.973,depth*.90),(.926,depth),(.858,depth*.93),(.81,depth*.48),(.785,depth*.36)]
    grid([ring(k,d) for k,d in rs],lambda i,j:[carbon,carbon,trim,carbon,black,black][i],h,True)
    grid([ring(k,depth*.36) for k in [.785,.58,.36,.17]],meshmat,h,True)
    loop(ring(.17,depth*.36),meshmat,h,endpt(*center,depth*.36,end))
def fascia():
    part("04 | Para-choque dianteiro")
    # Splitter contínuo com borda fina e duas placas de mergulho.
    grid([[endpt(u,z,d,FR) for u in us] for z,d in [(.175,-.022),(.15,.047),(.126,.082),(.114,.105),(.087,.10),(.078,.05),(.079,-.123)]],lambda i,j:trim if i==3 else carbon,(0,-1,.12))
    vent([(-.51,.142),(-.486,.265),(-.397,.34),(.397,.34),(.486,.265),(.51,.142)],depth=.064)
    for s in (-1,1):
        vent([(s*u,z) for u,z in [(.466,.14),(.447,.299),(.535,.375),(.866,.365),(.968,.32),(.958,.15),(.838,.117)]],depth=.077)
        for z,d,m,r in [(.349,.079,black,.023),(.351,.098,led,.0074),(.325,.077,trim,.005)]:
            tube([endpt(s*u,z+.012*sin((u-.535)*pi/.335),d) for u in series(.535,.87,10)],r,m,6)
        for u in (.622,.796):
            tube([endpt(s*(u+(z-.168)*.13),z,.053) for z in [.16,.238,.306]],.007,carbon,4)
        prism([(s*.843,-2.177,.108),(s*.978,-2.055,.122),(s*.981,-1.811,.16),(s*.923,-1.757,.148),(s*.791,-1.917,.12)],(0,0,-.035),carbon)
        prism([(s*.973,-2.045,.113),(s*.978,-1.797,.139),(s*.972,-1.806,.302),(s*.97,-1.889,.223)],(-s*.014,0,0),carbon)
        for i in range(2):
            prism([(s*.845,-2.1,.231+i*.069),(s*.957,-2.025,.242+i*.083),(s*.976,-1.854,.3+i*.083),(s*.897,-1.817,.285+i*.083)],(0,0,-.014),carbon)
        tube([top(s*u,-2.149+.12*((u-.4)/.6)**3,.0038) for u in series(.4,.999,24)],.0034,black,4)
        # Encaixe lateral da lâmina na carroceria.
        prism([(s*.741,-2.206,.117),(s*.855,-2.166,.121),(s*.972,-2.046,.126),(s*.978,-1.81,.125),(s*.79,-1.81,.147)],(0.,0.,-.037),carbon)
    # Divisórias da entrada central.
    for u in [-.307,-.166,0,.166,.307]:
        tube([endpt(u,z,.041) for z in [.165,.238,.314]],.005,carbon,4)

def text_mesh(text,mid,horizontal,vertical,w,h,m,italic=False,curve=None):
    font=Path("C:/Windows/Fonts")/("arialbi.ttf" if italic else "arialbd.ttf")
    data=bpy.data.curves.new("Tipografia", "FONT")
    if font.is_file():
        data.font=bpy.data.fonts.load(str(font),check_existing=True)
    data.body=text
    data.resolution_u=3
    obj=bpy.data.objects.new("Temporário",data)
    col.objects.link(obj)
    bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    q=[v.co.copy() for v in me.vertices]
    x0,x1=min(v.x for v in q),max(v.x for v in q)
    y0,y1=min(v.y for v in q),max(v.y for v in q)
    start=len(current[0])
    for v in q:
        a,b=((v.x-x0)/(x1-x0)-.5)*w,((v.y-y0)/(y1-y0)-.5)*h
        p=V(mid)+a*V(horizontal)+b*V(vertical)
        current[0].append(curve(p) if curve else p)
    for tri in me.loop_triangles:
        face(tuple(i+start for i in tri.vertices),m,V(horizontal).cross(V(vertical)),False)
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(me)
    bpy.data.curves.remove(data)

def flanks():
    part("05 | Portas e espelhos")
    for s in (-1,1):
        def panel(y,z,offset=.003): return sidepoint(s,y,z)+V((s*offset,0,0))
        def border(y0,y1):
            return [top(s*u,mix(y0,y1,t),.0035) for t in series(0,1,9) for u in [mix(sill(y0)/width(y0),1,t)]]
        # Costuras da porta e maçaneta embutida.
        line=border(-.808,-.791)
        line+=[panel(y,z) for y,z in [(-.786,.642),(-.776,.563),(-.795,.46),(-.821,.354),(-.815,.273),(-.779,.238),(-.663,.222),(-.341,.216),(-.007,.216),(.176,.221),(.292,.244),(.35,.295),(.411,.464),(.446,.58),(.475,.674)]]
        line+=border(.478,.485)[::-1]
        tube(line,.0036,black,4)
        for a,d,m in [(1.,.006,black),(.834,.009,paint)]:
            loop([panel(.303+a*u,.627+a*v,d) for u,v in rounded([(-.085,-.019),(.087,-.018),(.092,.018),(-.083,.018)],.4,3)],m,(s,0,0))
        # Dutos de alívio do para-choque, atrás da caixa de roda.
        grid([[panel(1.584+.082*t+.083*u,.177+.347*t,.005) for u in (0,.33,.67,1)] for t in series(0,1,8)],black,(s,0,0))
        for t in [.18,.347,.514,.681,.848]:
            tube([panel(1.584+.082*t+.083*u,.177+.347*t,.008) for u in [0,.5,1]],.005,trim,4)
        # Tomada superior no ombro do para-lama traseiro.
        def duct(k,d):
            return [top(s*(.90+.043*k*sin(a)),.745+k*.19*cos(a),d) for a in series(0,tau,24)[:-1]]
        grid([duct(k,d) for k,d in [(1.2,-.004),(1.1,.009),(1,.011),(.86,.007),(.57,.006),(.284,.006)]],
             lambda i,j:[paint,carbon,black,black,black][i],(s*.42,0,1),True)
        loop(duct(.284,.006),black,(0,0,1))
        # Lâminas verticais e grafismo na soleira, alinhados à curvatura da porta.
        for i in range(3):
            y=-.88+.037*i
            grid([[panel(y+t*.053+u*.017,.365+t*.18,.009+.005*u) for u in (0,1)] for t in (0,.28,.77,1)],carbon,(s,0,0))
        text_mesh("GT3 RS",(0,-.134,.296),(0,s,0),(0,0,1),.614,.087,carbon,True,lambda p:panel(p.y,p.z,.0045))
        for l,r in [(-.741,-.475),(.21,.294)]:
            grid([[panel(y,z,.004) for y in series(l,r,4)] for z in [.275,.294]],carbon,(s,0,0))
        # Retrovisor em duas peças com haste bifurcada.
        tube([(s*.748,-.642,.836),(s*.823,-.619,.846),(s*.919,-.598,.942)],[.042,.03,.023],carbon,7)
        tube([(s*.803,-.573,.823),(s*.866,-.562,.91),(s*.94,-.568,.944)],[.026,.019,.016],paint,6)
        def mirror(k,y):
            return [(s*(.967+.139*cos(a)*k),y+.041*cos(a)*k,.975+.061*sin(a)*k+.017*cos(a)*k) for a in series(0,tau,20)[:-1]]
        rings=[mirror(k,y) for k,y in [(.07,-.704),(.51,-.69),(.87,-.659),(1,-.603),(.992,-.549),(.895,-.54),(.82,-.548)]]
        grid(rings,lambda i,j:carbon if i>=4 or j<10 else paint,lambda p:(p[0]-.967*s,p[1]+.597,(p[2]-.975)*2.7),True)
        loop(rings[0],carbon,(0,-1,0))
        loop(rings[-1],steel,(0,1,0))

def tail():
    part("06 | Traseira e difusor")
    def e(x,z,d): return endpt(x,z,d,RE)
    # Barra contínua de luz com lentes externas curvas e moldura central.
    def lightbar(u,t,d):
        f=smooth((abs(u)-.48)/.44)
        return e(u,.665+.024*f-.012*u*u+t*(.054+.032*f),d)
    grid([[lightbar(u,t,d) for u in us] for t,d in [(-1,-.012),(-.94,.014),(-.765,.028),(-.25,.031),(.14,.035),(.32,.04),(.613,.04),(.826,.033),(1,.008)]],
          lambda i,j:([black,carbon,lens,lens,ruby,red,ruby,black] if abs(us[j])<.65 else [black,carbon,ruby,ruby,lens,red,ruby,black])[i],(0,1,.01))
    text_mesh("P O R S C H E",(0,0,.643),(-1,0,0),(0,0,1),.605,.033,steel,False,lambda p:e(p.x/.91,p.z,.04))
    text_mesh("GT3 RS",(0,0,.534),(-1,0,0),(0,0,1),.262,.046,carbon,True,lambda p:e(p.x/.914,p.z,.012))
    # Lábio no extremo da tampa do motor.
    grid([[top(u,y,d) for u in us] for y,d in [(2.016,-.007),(2.095,.017),(2.164,.053),(RE,.07),(RE,.029),(RE,-.004)]],lambda i,j:paint if i<2 else carbon,(0,.83,.66))
    # Painel inferior, entradas laterais e difusor com aletas.
    grid([[e(u,z+.063*abs(u)**2,d) for u in us] for z,d in [(.294,-.014),(.276,.021),(.235,.046),(.151,.052),(.109,.068),(.088,.048),(.095,-.323)]],
        lambda i,j:trim if i==4 else carbon,(0,1,-.3))
    vent([(-.596,.297),(-.567,.377),(-.424,.422),(.424,.422),(.567,.377),(.596,.297)],RE,.049)
    for s in (-1,1):
        vent([(s*u,z) for u,z in [(.584,.298),(.65,.476),(.932,.481),(.974,.37),(.907,.284)]],RE,.058)
        tube([e(s*u,.499+.011*u,.017) for u in series(.68,.918,8)],.011,ruby,5)
        for i in range(3):
            x=s*(.29+.197*i)
            prism([(x,1.78,.087),(x,2.116,.188),(x,2.263-.115*i,.14),(x,2.254-.115*i,.063),(x,1.83,.065)],(s*.016,0,0),carbon)
        def pipe(y,r):
            return [(s*.091+r*cos(a),y,.205+r*sin(a)) for a in series(0,tau,22)[:-1]]
        grid([pipe(y,r) for y,r in [(2.198,.076),(2.284,.078),(2.302,.074),(2.303,.064),(2.292,.06),(2.251,.059)]],
             lambda i,j:[black,trim,steel,trim,black][i],(0,1,0),True)
        loop(pipe(2.25,.06),black,(0,1,0))
        # Grelha de refrigeração no topo do motor.
        def deck(a,b,d):
            y=1.396+b*.437+.067*(1-a*a)*(1-b)
            z=mix(.979,.858,smooth(b))-.009*a*a
            return (s*(.02+.482*a),y,z+d)
        grid([[deck(x,y,0) for x in series(0,1,8)] for y in series(0,1,9)],carbon,(0,0,1))
        for edge in [0,1]:
            grid([[deck(x,edge,d) for x in series(0,1,8)] for d in [0,-.092]],carbon,(0,edge*2-1,0))
        grid([[deck(x,y,d) for y in series(0,1,7)] for x,d in [(1,0),(1.039,-.046),(1.084,-.11)]],carbon,(s,0,1))
        for j in range(7):
            b=.092+.12*j
            grid([[deck(x,b+v,d) for x in series(.016,.74,5)] for v,d in [(0,.005),(.071,.005),(.088,.016),(.1,.002)]],lambda i,k:[black,trim,carbon][i],(0,0,1))
        tube([top(s*.532,y,.003) for y in [1.81,1.88,1.951,2.045,2.117]],.004,black,4)
    grid([[(x,1.463+b*.37,mix(.979,.858,smooth(b))+.003) for x in [-.028,.028]] for b in series(0,1,9)],carbon,(0,0,1))

def wing():
    part("07 | Aerofólio GT3 RS")
    def foil(x,t):
        return V((x,1.846+.408*t-.067*(x/.885)**2,1.268+.048*t**2+.021*(x/.885)**2))
    xs=series(-.88,.88,20)
    rows=[]
    for t,z in [(0,-.014),(.021,-.003),(.064,.001),(.2,0),(.4,0),(.6,0),(.84,0),(.975,0),(1,-.004),(.994,-.016),(.77,-.038),(.49,-.047),(.21,-.048),(.057,-.038),(0,-.014)]:
        rows.append([foil(x,t)+V((0,0,z)) for x in xs])
    grid(rows,lambda i,j:trim if i==7 else carbon)
    text_mesh("GT3 RS",(0,2.063,0),(1,0,0),(0,1,0),.982,.166,steel,True,lambda p:V((p.x,p.y,foil(p.x,(p.y-1.846+.067*(p.x/.885)**2)/.408).z+.005)))
    for s in [-1,1]:
        # Suportes de pescoço de cisne, bases e parafusos.
        x=.399*s
        path=[(1.52,.877),(1.583,1.002),(1.761,1.287),(1.824,1.331),(1.942,1.33),(1.997,1.306),(1.984,1.261),(1.931,1.262),(1.915,1.292),(1.835,1.29),(1.798,1.251),(1.70,.92),(1.733,.856)]
        prism([(x-.019,y,z) for y,z in path],(.038,0,0),carbon)
        prism([(x+a,1.632+b,.891-.29*b) for a,b in rounded([(-.064,-.14),(.064,-.14),(.064,.12),(-.064,.12)],.27,2)],(0.,0.,.024),trim)
        for y,z in [(1.573,.934),(1.696,.897),(1.877,1.33),(1.952,1.326)]:
            ball((x,y,z),(.009,.01,.005),steel,8,3)
        # Endplates com inclinação e friso de borda.
        outline=rounded([(1.737,1.214),(1.795,1.315),(1.975,1.36),(2.239,1.374),(2.217,1.276),(2.155,1.2),(1.947,1.172),(1.789,1.185)],.23,2)
        points=[(s*(.878+.04*(z-1.2)),y,z) for y,z in outline]
        prism(points,(s*.016,0,0),carbon)
        tube([V(p)+V((s*.016,0,0)) for p in points],.004,trim,4,True)
        text_mesh("RS",(.902*s,2.002,1.273),(0,s,0),(0,0,1),.168,.073,steel,True)

def pbr_palette(colors):
    # Índices UV no centro das células. Uma textura de cor e uma de rugosidade/metal.
    name="GT3 RS | Atlas de acabamentos"
    at=mat(name,(1,1,1))
    ns=at.node_tree.nodes
    links=at.node_tree.links
    bs=next(n for n in ns if n.type=="BSDF_PRINCIPLED")
    def srgb(v): return 12.92*v if v<.0031308 else 1.055*v**(1/2.4)-.055
    for orm in (False, True):
        key="GT3RS_RM" if orm else "GT3RS_Cores"
        im=bpy.data.images.get(key)
        if not im: im=bpy.data.images.new(key,width=128,height=128,alpha=False)
        if orm: im.colorspace_settings.name="Non-Color"
        pixels=[]
        for y in range(128):
            line=[]
            for x in range(8):
                m=colors[min(x+8*(y//32),len(colors)-1)]
                rgba=(1,m.roughness,m.metallic,1) if orm else (*(srgb(a) for a in m.diffuse_color[:3]),1)
                line.extend(rgba*16)
            pixels.extend(line)
        im.pixels.foreach_set(pixels)
        im.update()
        im.pack()
        tex=ns.new("ShaderNodeTexImage")
        tex.image=im
        if orm:
            split=ns.new("ShaderNodeSeparateColor")
            links.new(tex.outputs[0],split.inputs[0])
            links.new(split.outputs[1],bs.inputs["Roughness"])
            links.new(split.outputs[2],bs.inputs["Metallic"])
        else: links.new(tex.outputs[0],bs.inputs["Base Color"])
    return at
def recolor(me,colors,atlas,keep):
    old=list(me.materials)
    new=list(dict.fromkeys(m if m in keep else atlas for m in old))
    uv=me.uv_layers.active or me.uv_layers.new(name="UV")
    uv.name="UV"
    indices=[]
    for f in me.polygons:
        m=old[f.material_index]
        if m not in keep:
            k=colors.index(m)
            for j in f.loop_indices: uv.data[j].uv=((k%8+.5)/8,(k//8+.5)/4)
            m=atlas
        indices.append(new.index(m))
    me.materials.clear()
    for m in new: me.materials.append(m)
    me.polygons.foreach_set("material_index",indices)
    me.update()
def export_game():
    global pieces
    OUT.mkdir(parents=True,exist_ok=True)
    objects=[o for o in col.objects if o.type=="MESH"]
    colors=list(dict.fromkeys(m for o in objects for m in o.data.materials))
    assert len(colors)<=32
    atlas=pbr_palette(colors)
    # Os originais mantêm os componentes e os materiais separados para edição.
    for low in [False,True]:
        keep={paint,glass,led,red} if low else {paint,glass,led,red,carbon,meshmat,lens}
        tmp=bpy.data.collections.new("Exportação")
        sc.collection.children.link(tmp)
        parent=bpy.data.objects.new("GT3_RS_Amarelo",None)
        tmp.objects.link(parent)
        parent["lod"]=int(low)
        wheels={}
        static=[]
        rename=[]
        reduced={}
        cleanup=[]
        try:
            if low:
                old_pieces=pieces
                pieces={}
                cabin(simple=True)
                finish(tmp)
                pieces=old_pieces
                reduced_cabin=next(o for o in tmp.objects if o.type=="MESH")
                cleanup.append(reduced_cabin.data)
                recolor(reduced_cabin.data,colors,atlas,keep)
                reduced_cabin.parent=parent
                static.append(reduced_cabin)
            for src in objects:
                if low and src.name.startswith("02"):continue
                wheel=src.name.startswith("Roda_")
                ob=bpy.data.objects.new("Componente",src.data)
                tmp.objects.link(ob)
                ob.parent=parent
                ob.matrix_world=src.matrix_world.copy()
                if src.data not in reduced:
                    ratio={"01":.185,"03":.53,"04":.40,"05":.55,"06":.45,"07":.72,"Ro":.31}.get(src.name[:2],1.)
                    if low and ratio<1:
                        mod=ob.modifiers.new("LOD","DECIMATE")
                        mod.ratio=ratio
                        bpy.context.view_layer.update()
                        me=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
                        ob.modifiers.clear()
                    else: me=src.data.copy()
                    cleanup.append(me)
                    recolor(me,colors,atlas,keep)
                    if wheel: reduced[src.data]=me
                else: me=reduced[src.data]
                ob.data=me
                if wheel:
                    key=src.name
                    rename.append((src,key))
                    src.name="Fonte_"+key
                    ob.name=key
                    wheels[key]=ob
                else: static.append(ob)
            bpy.ops.object.select_all(action="DESELECT")
            for o in static: o.select_set(True)
            chassis=static[0]
            bpy.context.view_layer.objects.active=chassis
            bpy.ops.object.join()
            chassis.name="Carroceria"
            for o in tmp.objects: o.select_set(True)
            file=OUT/("gt3-rs-amarelo-grid.glb" if low else "gt3-rs-amarelo.glb")
            with contextlib.redirect_stdout(io.StringIO()):
                status=bpy.ops.export_scene.gltf(filepath=str(file),export_format="GLB",use_active_scene=True,use_selection=True,
                    export_cameras=False,export_lights=False,export_yup=True,export_apply=False,export_extras=True,
                    export_animations=False,export_texcoords=True,export_normals=True,export_shared_accessors=True)
            print(file.name,status,file.stat().st_size)
        finally:
            for o in list(tmp.objects):bpy.data.objects.remove(o,do_unlink=True)
            for src,name in rename:src.name=name
            bpy.data.collections.remove(tmp)
            bpy.data.batch_remove(ids={d for d in cleanup if not d.users})
    bpy.context.view_layer.objects.active=root
    root.select_set(True)

def save_model():
    view(5.95,-7.53,3.19,target=(0,-.215,.604),size=1620,ratio=2/3)
    sc.cycles.samples=32
    sc.render.filepath="//gt3-rs-amarelo.png"
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active=root
    stage.hide_select=True
    for ob in stage.objects: ob.hide_set(True)
    sc["Escala"]="Metros • origem no solo • frente -Y no Blender, +Z no glTF"
    sc["Rodas"]="Pivôs independentes • eixo X • E em X negativo, D em X positivo"
    OUT.mkdir(parents=True,exist_ok=True)
    dest=OUT/"gt3-rs-amarelo.blend"
    bpy.data.libraries.write(str(dest),{sc},fake_user=True,compress=True)
    print(dest.name,dest.stat().st_size)

if __name__=="__main__":
    build()
    export_game()
    save_model()
