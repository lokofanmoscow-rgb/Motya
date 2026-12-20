"""Motya • Blender 4.3. Units are decimetres. Sculpt in Y-up, +Z towards the lens."""
from pathlib import Path
from math import sin, cos, radians, pi
import struct
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.scale_length = .1
rng = np.random.default_rng(16)
sinus = np.sin
clip = lambda t: np.clip(t, 0, 1)


def smooth(a, b, d):
    return np.minimum(a,b) - .25*d*clip(1-abs(a-b)/d)**2


def oval(x,y,z, a,b,c):
    return (np.sqrt((x/a)**2 + (y/b)**2 + (z/c)**2)-1)*np.minimum(np.minimum(a,b),c)


def sweep(x,y,z, path, k=.035):
    field = 100.
    for (u,v,w,r),(i,j,h,s) in zip(path,path[1:]):
        a,b,c = i-u,j-v,h-w
        t = clip(((x-u)*a + (y-v)*b + (z-w)*c)/(a*a+b*b+c*c))
        d = np.sqrt((x-u-t*a)**2 + (y-v-t*b)**2 + (z-w-t*c)**2)-r-t*(s-r)
        field = smooth(field,d,k)
    return field


TAIL = [(0,.46,-1.27,.157),(.36,.29,-1.66,.156),(.88,.16,-1.74,.147),
        (1.36,.134,-1.59,.138),(1.78,.131,-1.28,.132),(2.03,.124,-.84,.129),
        (2.095,.126,-.395,.12),(2.03,.133,-.03,.116),(1.87,.16,.245,.111),
        (1.68,.22,.393,.097),(1.55,.29,.45,.078)]


def body(x,y,z):
    a = abs(x)
    # Rib cage, tucked flanks, shoulders and nape
    d = oval(x,y-1.17,z+.64-.29*(y-1.17),.83,1.19,.88)
    d = smooth(d,oval(x,y-.69,z+.75,.87,.685,.91),.17)
    d = smooth(d,oval(x,y-1.79,z+.12-.43*(y-1.79),.646,.982,.696),.28)
    d = smooth(d,oval(x,y-2.44,z-.231-.36*(y-2.44),.517,.78,.526),.24)
    if y.min()<2.3:
        # Folded haunches, hocks, rear feet
        d = smooth(d,oval(a-.643,y-.754,z+.493-.35*(y-.754),.401,.748,.746),.128)
        d = smooth(d,oval(a-.745,y-.27,z+.443,.265,.269,.585),.103)
        d = smooth(d,oval(a-.738,y-.138,z-.197,.199,.138,.428),.071)
        d = smooth(d,oval(a-.738,y-.126,z-.492,.199,.128,.213),.05)
        # Scapula, elbow, carpus. One paw a little forward.
        d = smooth(d,oval(a-.385,y-1.58,z-.197-.22*(y-1.58),.262,.695,.348),.165)
        arm = sweep(a,y,z,[(.377,1.55,.392,.218),(.322,1.084,.492,.19),
                           (.247,.424,.668,.143),(.244,.246,.694,.15)],.058)
        d = smooth(d,arm,.135)
        p = z - .047*np.sign(x)
        d = smooth(d,oval(a-.246,y-.147,p-.816,.202,.149,.259),.067)
        for i in range(4):
            q = i-1.5
            toe = oval(a-.246-q*.096,y-.097,p-1.016+.025*q*q,.067,.098,.128)
            d = smooth(d,toe,.017)
    if y.min()<.73:
        d = smooth(d,sweep(x,y,z,TAIL,.039),.069)
    return np.maximum(d,.009-y)


def head(x,y,z):
    a = abs(x)
    # Cranium, cheek pads, jaw
    d = oval(x,y-3.336,z-.461,.653,.525,.614)
    d = smooth(d,oval(a-.295,y-3.168,z-.557,.358,.356,.458),.151)
    d = smooth(d,oval(x,y-3.036,z-.69,.516,.395,.426),.159)
    d = smooth(d,oval(x,y-2.731,z-1.018,.231,.124,.213),.064)
    d = smooth(d,oval(a-.136,y-2.898,z-1.042,.193,.165,.22),.068)
    d = smooth(d,oval(x,y-3.106,z-1.155+.552*(y-3.106),.131,.234,.105),.078)
    d = smooth(d,oval(a-.312,y-3.459-.10*(a-.314),z-.851,.244,.143,.146),.066)
    # Outer pinnae with a rolled rim and a scooped concha
    h = y-3.59
    u = a-.42-.185*h
    w = z-.481+.20*h+.382*u
    r = .254-.177*h-.22*h*h
    ear = np.sqrt(u*u+(w*1.52)**2)-np.maximum(.024,r)
    ear = -smooth(-ear, -np.maximum(-h-.106,h-.633),.081)
    inner = oval(u+.007,h-.248,w-.128,.18-.128*clip(h),.355,.138)
    ear = -smooth(-ear,inner,.032)
    ear = smooth(ear,oval(u-.118,h-.112,w-.098,.071,.123,.066),.024)
    d = smooth(d,ear,.082)
    # Orbit, tapered tear ducts and lips
    dx = a-.268
    dy = y-3.277-.176*dx
    dz = z-.999+.32*dx
    d = smooth(d,oval(dx,dy,dz+.109,.236,.205,.135),.058)
    socket = oval(dx,dy,dz-.062,.144,.115,.184)
    socket = smooth(socket,oval(dx+.112,dy+.039,dz-.051,.047,.048,.12),.022)
    d = -smooth(-d,socket,.014)
    lip = oval(a-.105,y-2.79+.412*a-1.15*a*a,z-1.24+.268*a,.115,.012,.055)
    return -smooth(-d,lip,.011)


def nose(x,y,z):
    u = abs(x)
    h = y-2.971
    d = oval(u,h,z-1.291-.26*h,.089+.79*h,.079,.047)
    d = smooth(d,oval(u-.073,h-.02,z-1.274,.042,.037,.048),.011)
    hole = oval(u-.061,h-.012-.43*(u-.061),z-1.322+.46*(u-.061),.031,.017,.031)
    return -smooth(-d,hole,.006)


# Surface nets: average edge crossings per occupied voxel, then stitch adjacent cells.
def surface(field, lo, hi, step):
    axes = [np.arange(a,b,step,dtype='f') for a,b in zip(lo,hi)]
    x,y,z = axes
    grid = np.empty(tuple(map(len,axes)),dtype='f')
    for j in range(0,len(y),12):
        grid[:,j:j+12,:] = field(x[:,None,None],y[None,j:j+12,None],z[None,None,:])
    solid = grid<0
    stride = np.array(grid.strides)//grid.itemsize
    quads, points = [], []
    for i in range(3):
        flip = np.diff(solid,axis=i)
        edge = np.column_stack(np.where(flip))
        idx = edge @ stride
        s,t = grid.flat[idx],grid.flat[idx+stride[i]]
        p = edge.astype('f')
        p[:,i] += s/(s-t)
        b,c = stride[(i+1)%3],stride[(i+2)%3]
        q = idx[:,None] - [0,b,b+c,c]
        q[s>0] = q[s>0,::-1]
        quads.append(q)
        points.append(p)
    _,inv,counts = np.unique(np.concatenate(quads).ravel(),return_inverse=True,return_counts=True)
    verts = np.column_stack([np.bincount(inv,weights=v.repeat(4))/counts for v in np.concatenate(points).T])
    return verts*step+lo, inv.reshape(-1,4)


def shape(x,y,z):
    if y.min()>2.99:
        return head(x,y,z)
    if y.max()<2.32:
        return body(x,y,z)
    return smooth(body(x,y,z),head(x,y,z),.106)


def proportion(p, inverse=False):
    # Smaller adult skull, blended continuously into the nape.
    x,y,z = p.T
    t = clip((y-2.27)/.43)
    t = t*t*(3-2*t)
    scale = np.column_stack((1-.093*t,1-.054*t,1-.08*t))
    pivot = [0,3.54,.46]
    return (p-pivot)*(1/scale if inverse else scale)+pivot


def turn(p, inverse=False):
    if inverse:
        p = proportion(p,True)
    a = radians(23)*clip((p[:,1]-2.03)/.6)
    b = radians(-4)*clip((p[:,1]-2.1)/.563)
    x,y,z = (p-[0,3.223,.46]).T
    if inverse:
        x,z = x*np.cos(a)-z*sinus(a),z*np.cos(a)+x*sinus(a)
        x,y = x*np.cos(b)+y*sinus(b),y*np.cos(b)-x*sinus(b)
    else:
        x,y = x*np.cos(b)-y*sinus(b),y*np.cos(b)+x*sinus(b)
        x,z = x*np.cos(a)+z*sinus(a),z*np.cos(a)-x*sinus(a)
    q = np.column_stack([x,y,z])+[0,3.223,.46]
    return q if inverse else proportion(q)


def blender(p):
    return p[:,[0,2,1]]*[1,-1,1]


def mesh(name,verts,faces):
    data = bpy.data.meshes.new(name)
    data.from_pydata(blender(verts).tolist(),[],faces.tolist())
    data.update()
    obj = bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    data.polygons.foreach_set('use_smooth',np.ones(len(data.polygons),dtype=bool))
    return obj


def sculpt(name, geom, target):
    p,q = geom
    o = mesh(name,turn(p),q)
    bpy.context.view_layer.objects.active = o
    for mode in ('SMOOTH','DECIMATE','TRIANGULATE'):
        mod = o.modifiers.new(mode,mode)
        if mode=='SMOOTH':
            mod.iterations = 4
        if mode=='DECIMATE':
            mod.ratio = min(1,target/(2*len(q)))
        bpy.ops.object.modifier_apply(modifier=mode)
    v = o.data.vertices
    p,n = np.empty(len(v)*3,'f'),np.empty(len(v)*3,'f')
    v.foreach_get('co',p)
    v.foreach_get('normal',n)
    f = np.empty(len(o.data.polygons)*3,'i')
    o.data.polygons.foreach_get('vertices',f)
    print(name,len(v),len(f)//3,flush=True)
    return o, *[arr.reshape(-1,3)[:,[0,2,1]]*[1,1,-1] for arr in (p,n)],f.reshape(-1,3)


coat = sculpt('Мотя',surface(shape,[-1.21,-.08,-2.02],[2.39,4.4,1.53],.014),54000)
leather = sculpt('Нос',surface(nose,[-.14,2.871,1.15],[.14,3.103,1.37],.003),2600)


def unit(v):
    return v / np.maximum(1e-8,np.linalg.norm(v,axis=-1,keepdims=True))


def occlusion(p,n,f):
    tree = BVHTree.FromPolygons(p.tolist(),f.tolist(),all_triangles=True)
    dirs = [Vector(v) for v in unit(rng.normal(size=(28,3)))]
    ao = []
    for pos,norm in zip(p,n):
        normal = Vector(norm)
        origin = Vector(pos)+.003*normal
        shade = 0.
        for ray in dirs:
            dot = ray.dot(normal)
            hit = tree.ray_cast(origin,ray if dot>0 else -ray,.82)[3]
            if hit is not None:
                shade += abs(dot)*(1-hit/.82)**2
        ao.append(max(.08,1.-shade*2./len(dirs)))
    return np.array(ao)*(.38+.62*clip(p[:,1]/.19)**.5)


def groom(p,n):
    x,y,z = turn(p,True).T
    a = abs(x)
    face = clip((y-2.58)*7)
    ear = clip((y-3.68)*6)
    chin = clip((3.10-y)*3)
    snout = clip((z-.83)*5)*face
    length = .137-.072*face-.025*clip((1.28-y)*2)
    length *= 1-.64*snout-.46*ear
    length *= 1-.48*clip((.5-y)*3)
    length *= 1+.115*np.sin(x*34+y*17+2*np.sin(z*12))
    length += .018*face*clip((a-.36)*5)*clip((3.52-y)*5)
    # Part the fur around the nose and across both temples.
    flow = np.column_stack((x*1.72, (y-3.134)*2.8, -.76+.76*chin))
    base = turn(p,True)
    flow = turn(base+.001*flow)-turn(base)
    flow = unit(flow)*face[:,None]+(1-face[:,None])*[0,-1,-.38]
    pinna = np.column_stack((np.sign(x)*.27, np.ones_like(y),-.22*np.sign(x)))
    flow = flow*(1-ear[:,None])+pinna*ear[:,None]
    # Comb along the tail.
    dist = np.ones_like(y)*.26
    for v,w in zip(TAIL,TAIL[1:]):
        d = np.subtract(w[:3],v[:3])
        t = clip((p-v[:3])@d/(d@d))
        r = np.linalg.norm(p-v[:3]-t[:,None]*d,axis=1)
        use = r<dist
        flow[use] = unit(d)
        length[use] = .092
        dist[use] = r[use]
    flow += .13*np.sin(18*p+np.sin(14*p[:,[2,0,1]])) + .07*np.sin(53*p[:,[1,2,0]])
    tangent = unit(flow-(flow*n).sum(axis=1,keepdims=True)*n)
    groom = unit(tangent+n*(.45+.16*clip((.91-z)*6))[:,None])*length[:,None]
    # Ivory locket and warm, sparsely furred inner ear.
    bib = clip((1.05-((x+.16-.21*(y-2.28))/.088)**2-((y-2.28)/.161)**2
                +.16*sinus(x*114+y*16)+.086*sinus(x*161-y*59))*2)*clip((z-.59)*7)
    u = a-.426-.254*(y-3.59)
    pink = clip(1.33-(u/.134)**2-((y-3.86)/.325)**2)*clip((z-.31)*10)
    return groom,bib-pink


# Compact little-endian stream. All attributes use a shared fixed scale.
def pack(out, p,n,f,ao,flow,mark):
    out.write(struct.pack('<II',len(p),len(f)))
    out.write(np.rint(p*7000).astype('<i2').tobytes())
    attr = np.column_stack((flow*660,mark*127,ao*127))
    out.write(np.rint(attr).clip(-127,127).astype('i1').tobytes())
    out.write(f.astype('<u2').tobytes())


with open(ROOT/'docs'/'motya.bin','wb') as out:
    for obj,p,n,f in (coat,leather):
        ao = occlusion(p,n,f)
        flow,mark = groom(p,n) if obj==coat[0] else (p*0,ao*0)
        pack(out,p,n,f,ao,flow,mark)
        if obj==coat[0]:
            hair = p,n,f,ao,flow,mark


def whiskers():
    paths = []
    for side in (-1,1):
        for i in range(13):
            f = i/12
            x = .147+rng.uniform(0,.105)
            y = 2.938-f*.096+rng.uniform(-.029,.026)
            end = .98-.43*f+rng.uniform(-.142,.127)
            fall = .118+.631*f+rng.uniform(-.135,.098)
            paths.append([[side*x,y,1.179],
                          [side*(x+.248),y+.114-f*.178+rng.uniform(-.07,.04),1.348],
                          [side*end,y+.088-f*.35,1.28+rng.uniform(-.12,.14)],
                          [side*(end+.089),y-fall,1.088+rng.uniform(-.22,.19)]])
        for i in range(4):
            x = .16+.049*i+rng.uniform(-.02,.02)
            paths.append([[side*x,3.456,.928],[side*x,3.59,1.041],
                          [side*(x+.062),3.724,1.12],[side*(x+rng.uniform(.09,.24)),3.865-i*.038,rng.uniform(1.04,1.145)]])
    return np.array(paths)


curves = whiskers()
with open(ROOT/'docs'/'motya.bin','ab') as out:
    out.write(np.rint(turn(curves.reshape(-1,3))*7000).astype('<i2').tobytes())


def material(name,color,rough=.53):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color,1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = rough
    if rough > .4:
        shader.inputs['Specular IOR Level'].default_value = .18
    return mat


def assign_colors(obj, colors, mat):
    data = obj.data
    attr = data.attributes.new('Pigment','FLOAT_COLOR','POINT')
    rgba = np.column_stack((colors,np.ones(len(colors)))).astype('f')
    attr.data.foreach_set('color',rgba.ravel())
    node = mat.node_tree.nodes.new('ShaderNodeAttribute')
    node.attribute_name = attr.name
    node.location = (-400,200)
    mat.node_tree.links.new(node.outputs['Color'],mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    data.materials.append(mat)


def fibres(name, strands, radius):
    data = bpy.data.hair_curves.new(name)
    count,steps,_ = strands.shape
    data.add_curves([steps]*count)
    positions = blender(strands.reshape(-1,3)).astype('f')
    data.position_data.foreach_set('vector',positions.ravel())
    widths = data.attributes.new('radius','FLOAT','POINT')
    widths.data.foreach_set('value',np.broadcast_to(radius,(count,steps)).astype('f').flatten())
    obj = bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    return obj


def plant(p,n,f,ao,flow,mark):
    # Project the reference through head space; use pigment on both skin and fibres.
    img = bpy.data.images.load(str(ROOT/'docs'/'fur.webp'))
    pixels = np.empty(len(img.pixels),'f')
    img.pixels.foreach_get(pixels)
    pixels = pixels.reshape(img.size[1],img.size[0],4)[:,:,:3]
    def pigment(q,b):
        x,y,z = turn(q,True).T
        y -= 3.277
        u = ((638+x*748)/1254*img.size[0]).astype(int).clip(0,img.size[0]-1)
        v = ((591+y*654)/1254*img.size[1]).astype(int).clip(0,img.size[1]-1)
        sample = pixels[v,u].clip(.02,.245)**2.2
        t = clip((z-.32+.15*clip((y-.34)*6))*4)*clip((y+.73)*6)*clip((.655-abs(x))*9)
        t *= clip((np.hypot(abs(x)-.268,y)-.114)*42)
        col = (1-t[:,None])*[.007,.007,.009]+t[:,None]*sample
        col += clip(-b[:,None])*[.027,.009,.006]
        return col+clip(b[:,None])*[.64,.592,.51]

    assign_colors(coat[0],pigment(p,mark),material('Подшёрсток',(.007,.007,.009)))
    a,b,c = p[f].transpose(1,0,2)
    area = np.linalg.norm(np.cross(b-a,c-a),axis=1)
    count = 284000
    choice = f[rng.choice(len(f),count,p=area/area.sum())]
    weights = rng.dirichlet([1,1,1],size=count)
    def mix(arr):
        return np.einsum('ij,ijk->ik',weights,arr[choice])
    pos = mix(p)
    normal = mix(n)
    direction = mix(flow)
    length = np.linalg.norm(direction,axis=1,keepdims=True)
    direction *= rng.uniform(.64,1.26,(count,1))
    direction += length*rng.normal(0,.122,(count,3))
    roots = pos-.003*normal
    strands = np.stack((roots, pos+.46*direction+.065*length*normal, pos+direction),axis=1)
    radius = rng.uniform(.0013,.0023,(count,1))*[1,.76,.048]
    hairs = fibres('Шерсть',strands,radius)
    colors = pigment(pos,mix(mark[:,None]).ravel())*rng.uniform(.5,1.54,(count,1))
    assign_colors(hairs,np.repeat(colors,3,axis=0),material('Чёрный шёлк',(.006,.006,.008),.56))
    img.pack()
    img.use_fake_user = True


plant(*hair)
leather[0].data.materials.append(material('Графит',(.014,.011,.014),.36))
t = np.linspace(0,1,28)
basis = np.column_stack(((1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3))
paths = turn((basis@curves).reshape(-1,3)).reshape(len(curves),-1,3)
for i,color in enumerate([(.37,.354,.331),(.018,.017,.016)]):
    selected = paths[(((np.arange(len(paths))%17%4)==0)&((np.arange(len(paths))%17)<13))==(i==0)]
    whisk = fibres('Усы',selected,.00215*(1-.91*t))
    whisk.data.materials.append(material('Вибриссы',color,.32))


def eyes():
    iris = material('Хризолит',(.14,.215,.085),.19)
    for side in (-1,1):
        center = np.array([[.268*side,3.277,.934]])
        bpy.ops.mesh.primitive_uv_sphere_add(segments=256,ring_count=160,radius=.154)
        eye = bpy.context.object
        eye.name = 'Глаз'
        coords = np.array([v.co[:] for v in eye.data.vertices])[:,[0,2,1]]*[1,1,-1]
        x,y,z = coords.T/.154
        u = x-.072*side
        radius = np.hypot(u,y)
        angle = np.arctan2(y,u)
        noise = .135*np.sin(107*angle+radius*6)+.08*np.sin(226*angle)+.09*np.sin(angle*76-radius*9)
        ring = clip((radius-.506)*24)*clip((.811-radius)*12)*clip(z*9)
        iris_color = (.59+noise-.48*y)[:,None]*[.261,.317,.113]
        rgb = [.005,.007,.008]+iris_color*ring[:,None]
        new = blender(turn(coords+center))
        eye.data.vertices.foreach_set('co',new.astype('f').ravel())
        eye.data.polygons.foreach_set('use_smooth',np.ones(len(eye.data.polygons),bool))
        assign_colors(eye,rgb,iris.copy() if side==1 else iris)


eyes()
# A continuous sweep avoids a hard horizon behind the ear tips.
profile = [(14.,-.015),(-3.,-.015)]
profile.extend([(-3-3*sin(a),2.985-3*cos(a)) for a in np.linspace(.035,pi/2,36)])
profile.append((-6.,15.))
background = np.array([[x,y,z] for z,y in profile for x in (-30,30)])
quads = np.array([[i,i+1,i+3,i+2] for i in range(0,len(background)-2,2)])
studio = mesh('Студия',background,quads)
studio.data.materials.append(material('Песок',(.62,.52,.415),.86))
scene.world = bpy.data.worlds.new('Ателье')
scene.world.color = (.48,.49,.535)


def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()


for pos,size,energy,color in [((-2.2,-4.8,6.6),3.2,470,(1,.91,.816)),((3.5,2.4,5),3.8,650,(.75,.85,1)),
                              ((4.2,-3.5,5),1.85,98,(1,.95,.884))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    light = bpy.context.object
    light.data.energy = energy
    light.data.size = size
    light.data.color = color
    aim(light,(0,0,2))
bpy.ops.object.camera_add(location=(6.4,-12,4.06))
scene.camera = bpy.context.object
scene.camera.data.lens = 93
aim(scene.camera,(.21,-.08,2.095))
scene.render.engine = 'CYCLES'
scene.cycles.samples = 128
scene.cycles.sample_clamp_indirect = 2.5
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = 1500
scene.render.resolution_percentage = 100
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective = 'CAMERA'
        area.spaces.active.overlay.show_overlays = False
        area.spaces.active.shading.color_type = 'MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = coat[0]
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Motya.blend'),compress=True)
