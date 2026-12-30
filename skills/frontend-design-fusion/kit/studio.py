"""Lightweight product workshop for a disposable Blender 4.5 background process.
Units are metres. Importing it creates nothing. supply a mesh and your art direction.
Start with --background --factory-startup --python-exit-code 1 --python ... .
"""
import bpy as b
from math import pi,sin,cos,radians
from mathutils import Vector,Quaternion
from bpy_extras.object_utils import world_to_camera_view
from pathlib import Path
import time,json,sys

def begin(samples=32, *, fast=True, view='AgX', look='AgX - Medium High Contrast', seed=1121, fresh=True):
    if not b.app.background:
        raise RuntimeError("Use an isolated Blender background process.")
    if fresh:
        if b.data.filepath or '--factory-startup' not in sys.argv[:sys.argv.index('--') if '--' in sys.argv else len(sys.argv)]:
            raise RuntimeError("Refusing to reset without factory startup or after loading a file. Use --factory-startup.")
        b.ops.wm.read_factory_settings(use_empty=True)
    s=b.context.scene
    s.render.engine='CYCLES'
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_depth='8'
    s.render.image_settings.color_mode='RGB'
    s.render.film_transparent=False
    s.cycles.samples=samples
    s.cycles.seed=seed
    s.cycles.sample_clamp_indirect=7
    s.cycles.max_bounces=7
    s.cycles.diffuse_bounces=4
    s.cycles.transmission_bounces=6
    s.cycles.use_adaptive_sampling=True
    s.cycles.adaptive_threshold=.019 if samples<48 else .011
    s.cycles.use_denoising=True
    s.view_settings.view_transform=view
    if look:s.view_settings.look=look
    if not s.world:s.world=b.data.worlds.new('Studio')
    s.world.use_nodes=True
    if fast:
        try:
            pref=b.context.preferences.addons['cycles'].preferences
            options={k[0] for k in pref.get_device_types(b.context)}
            for key in ('OPTIX','METAL','CUDA','HIP','ONEAPI'):
                if key not in options:continue
                pref.compute_device_type=key
                pref.refresh_devices()
                if not any(d.type==key for d in pref.devices):continue
                for d in pref.devices:d.use=(d.type==key)
                s.cycles.device='GPU'
                break
        except Exception as exc:
            print('Using CPU',exc)
    return s

def rgb(color):
    if isinstance(color,str):
        val=bytes.fromhex(color.lstrip('#'))
        if len(val)!=3:raise ValueError('Use six hex digits')
        return tuple((c/255/12.92 if c/255<=.04045 else ((c/255+.055)/1.055)**2.4) for c in val)
    return tuple(color)
def shader(mat):
    return next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
def node(mat,typ,**inputs):
    n=mat.node_tree.nodes.new('ShaderNode'+typ)
    for k,v in inputs.items():n.inputs[k.replace('_',' ')].default_value=v
    return n
def wire(m,a,out,t,inp):
    m.node_tree.links.new(a.outputs[out],t.inputs[inp])
    return t
def surface(name,color,rough=.42,metal=0,*,coat=0,coat_rough=.21,aniso=0,sheen=0):
    m=b.data.materials.new(name);m.use_nodes=True
    q=shader(m)
    for k,v in [('Base Color',(*rgb(color),1)),('Roughness',rough),('Metallic',metal),('Coat Weight',coat),('Coat Roughness',coat_rough),('Anisotropic IOR Level',aniso),('Sheen Weight',sheen)]:
        if k in q.inputs:q.inputs[k].default_value=v
    return m
def emit(m,color,power):
    q=shader(m);q.inputs['Emission Color'].default_value=(*rgb(color),1);q.inputs['Emission Strength'].default_value=power;return m
def ramp(m,driver,colors,port='Fac',connect='Base Color'):
    n=node(m,'ValToRGB')
    e=n.color_ramp.elements
    for i,(x,color) in enumerate(colors):
        ent=e[i] if i<2 else e.new(x)
        ent.position=x;ent.color=(*rgb(color),1)
    wire(m,driver,port,n,'Fac')
    if connect:wire(m,n,'Color',shader(m),connect)
    return n
def grain(m,period,*,stretch=(1,1,1),detail=3,roughness=.63,height=0,strength=.23,tones=None,rough=None,warp=0):
    # period and height in physical units on unscaled geometry. Stretch in spatial frequency.
    tex=node(m,'TexCoord');mul=node(m,'VectorMath');mul.operation='MULTIPLY'
    mul.inputs[1].default_value=stretch
    wire(m,tex,'Object',mul,0)
    n=node(m,'TexNoise',Scale=1/period,Detail=detail,Roughness=roughness,Distortion=warp)
    wire(m,mul,'Vector',n,'Vector')
    q=shader(m)
    if tones:ramp(m,n,tones)
    if rough is not None:
        f=node(m,'MapRange',From_Min=.20,From_Max=.8,To_Min=rough[0],To_Max=rough[1])
        wire(m,n,'Fac',f,'Value');wire(m,f,'Result',q,'Roughness')
    if height:
        r=node(m,'Bump',Distance=height,Strength=strength)
        if q.inputs['Normal'].links:
            before=q.inputs['Normal'].links[0].from_socket
            m.node_tree.links.new(before,r.inputs['Normal'])
        wire(m,n,'Fac',r,'Height');wire(m,r,'Normal',q,'Normal')
    return n
def assign(o,m):
    if m:o.data.materials.append(m)
    return o
def mesh(name,vs,fs,material=None,smooth=False):
    data=b.data.meshes.new(name);data.from_pydata(vs,[],fs);data.update()
    o=b.data.objects.new(name,data);b.context.collection.objects.link(o)
    if smooth:data.polygons.foreach_set('use_smooth',[True]*len(fs))
    return assign(o,material)
def ease(o,r,steps=4):
    if r>0:
        bevel=o.modifiers.new('Machined edge','BEVEL');bevel.width=r;bevel.segments=steps;bevel.harden_normals=True
        bevel.limit_method='ANGLE';bevel.angle_limit=radians(24)
        n=o.modifiers.new('Planar highlights','WEIGHTED_NORMAL');n.keep_sharp=True
    return o
def block(name,xyz,size,material,edge=0,*,rot=(0,0,0),steps=4):
    x,y,z=(v/2 for v in size)
    vs=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    q=mesh(name,vs,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],material)
    q.location=xyz;q.rotation_euler=rot
    return ease(q,edge,steps)
def drum(name,xyz,r,h,material,edge=0,*,rot=(0,0,0),sides=128):
    b.ops.mesh.primitive_cylinder_add(vertices=sides,radius=r,depth=h,location=xyz,rotation=rot)
    q=assign(b.context.object,material);q.name=name
    for p in q.data.polygons:p.use_smooth=len(p.vertices)==4
    return ease(q,edge)
def orb(name,xyz,r,material,scale=(1,1,1),sides=96):
    b.ops.mesh.primitive_uv_sphere_add(segments=sides,ring_count=max(24,sides//2),radius=r,location=xyz)
    q=assign(b.context.object,material);q.name=name;q.scale=scale
    for p in q.data.polygons:p.use_smooth=True
    return q
def revolve(name,profile,material,*,sides=176,origin=(0,0,0),rot=(0,0,0),relief=None,close=False):
    """Follow a closed solid's outline in (radius,z), travelling upwards on the outside."""
    pts=[];rings=[];faces=[]
    for i,(r,z) in enumerate(profile):
        if r<1e-9:
            rings.append([len(pts)]*sides);pts.append((0,0,z));continue
        row=[]
        for j in range(sides):
            a=j*2*pi/sides
            d=r+(relief(a,i,r,z) if relief else 0)
            row.append(len(pts));pts.append((d*cos(a),d*sin(a),z))
        rings.append(row)
    for i in range(len(rings)-(not close)):
        a,bv=rings[i],rings[(i+1)%len(rings)]
        for j in range(sides):
            k=(j+1)%sides
            v=list(dict.fromkeys((a[j],a[k],bv[k],bv[j])))
            if len(v)>2:faces.append(v)
    q=mesh(name,pts,faces,material,True)
    q.location=origin;q.rotation_euler=rot
    return q
def tube(name,coords,r,material,*,smooth=True,loop=False):
    d=b.data.curves.new(name,'CURVE');d.dimensions='3D';d.resolution_u=20;d.bevel_depth=r;d.bevel_resolution=4;d.use_fill_caps=True
    c=d.splines.new('BEZIER' if smooth else 'POLY')
    points=c.bezier_points if smooth else c.points
    points.add(len(coords)-1)
    for p,xyz in zip(points,coords):
        if smooth:p.co=xyz;p.handle_left_type=p.handle_right_type='AUTO'
        else:p.co=(*xyz,1)
    c.use_cyclic_u=loop
    q=b.data.objects.new(name,d);b.context.collection.objects.link(q)
    return assign(q,material)
def direct(o,target,roll=0):
    o.rotation_euler=((Vector(target)-o.location).to_track_quat('-Z','Y') @ Quaternion((0,0,1),roll)).to_euler()
    return o
def area(name,position,look_at,power,color,size,*,spread=180):
    d=b.data.lights.new(name,'AREA');d.energy=power;d.color=rgb(color);d.shape='RECTANGLE'
    d.size,d.size_y=size;d.spread=radians(spread)
    q=b.data.objects.new(name,d);b.context.collection.objects.link(q);q.location=position
    return direct(q,look_at)
def point(name,position,power,color,r):
    d=b.data.lights.new(name,'POINT');d.energy=power;d.color=rgb(color);d.shadow_soft_size=r
    q=b.data.objects.new(name,d);b.context.collection.objects.link(q);q.location=position;return q
def sky(color,strength):
    n=b.context.scene.world.node_tree.nodes.get('Background')
    n.inputs[0].default_value=(*rgb(color),1);n.inputs[1].default_value=strength
def camera(eye,target,lens=55,*,focus=None,fstop=5.6,roll=0,shift=(0,0),ortho=None):
    d=b.data.cameras.new('Camera');d.lens=lens;d.sensor_fit='HORIZONTAL';d.sensor_width=36
    q=b.data.objects.new('Camera',d);b.context.collection.objects.link(q)
    q.location=eye;direct(q,target,roll);b.context.scene.camera=q
    d.clip_start=.003;d.clip_end=200
    if focus is not None:
        d.dof.use_dof=True;d.dof.aperture_fstop=fstop
        d.dof.focus_distance=(Vector(focus)-Vector(eye)).dot((Vector(target)-Vector(eye)).normalized())
        d.dof.aperture_blades=9
    if ortho:
        d.type='ORTHO';d.ortho_scale=ortho
    d.shift_x,d.shift_y=shift
    return q
def project(s,xyz):
    u,v,z=world_to_camera_view(s,s.camera,Vector(xyz))
    return [round(u,5),round(1-v,5),round(z,5)]
def shoot(path,size,*,anchors=None,protect=(),guard=.01,overwrite=False):
    out=Path(path).resolve()
    if out.suffix.lower()!='.png':raise ValueError('Provide a PNG path')
    manifest=out.with_suffix('.shot.json')
    if (out.exists() or manifest.exists()) and not overwrite:raise FileExistsError(out)
    out.parent.mkdir(parents=True,exist_ok=True)
    s=b.context.scene;s.render.resolution_x,s.render.resolution_y=size
    s.render.filepath=str(out);b.context.view_layer.update()
    marks={k:project(s,v) for k,v in (anchors or {}).items()}
    excluded=[k for k,(u,v,z) in marks.items() if not (guard<=u<=1-guard and guard<=v<=1-guard and z>0)]
    if any(k not in marks or k in excluded for k in protect):raise ValueError('Reframe before rendering. '+str(marks))
    start=time.monotonic();b.ops.render.render(write_still=True)
    data=dict(size=size,anchors=marks,outside=excluded,lens=s.camera.data.lens,samples=s.cycles.samples,device=s.cycles.device,seconds=round(time.monotonic()-start,2))
    manifest.write_text(json.dumps(data,indent=2,ensure_ascii=False))
    print('FRAME',out.name,data,flush=True)
    return data

def footprint(objects, size, *, margin=0, protect=False):
    """Conservative screen envelope from actual mesh vertices in the active camera.
    Inputs are explicit subject meshes, not lights, cords, walls or instances.
    Returns normalized top-left coordinates, including points outside the frame.
    Viewport and render geometry must agree. No compositor or lens distortion here.
    """
    import numpy as np
    s=b.context.scene
    if not s.camera or s.camera.data.type not in {'ORTHO','PERSP'}:
        raise ValueError('Use a perspective or orthographic camera')
    if len(size)!=2 or not all(isinstance(v,int) and v>=4 for v in size) or not 0<=margin<.5:
        raise ValueError('Use integer pixel dimensions and normalized margin')
    s.render.resolution_x,s.render.resolution_y=size
    b.context.view_layer.update()
    graph=b.context.evaluated_depsgraph_get()
    cam=s.camera.evaluated_get(graph)
    pv=cam.calc_matrix_camera(graph,x=size[0],y=size[1],scale_x=s.render.pixel_aspect_x,scale_y=s.render.pixel_aspect_y) @ cam.matrix_world.normalized().inverted()
    flat=[];count=0
    for src in objects:
        if src.type!='MESH' or src.hide_render:
            raise ValueError('Provide only renderable meshes: '+src.name)
        item=src.evaluated_get(graph)
        mesh=item.to_mesh()
        try:
            n=len(mesh.vertices)
            if not n:continue
            count+=n
            xyz=np.empty(n*3,dtype=np.float32)
            mesh.vertices.foreach_get("co",xyz)
            a=np.asarray(pv @ item.matrix_world,dtype=np.float64)
            q=xyz.reshape(n,3) @ a[:,:3].T+a[:,3]
            if not np.isfinite(q).all() or (q[:,3]<=0).any() or (np.abs(q[:,2])>q[:,3]+1e-7).any():
                raise ValueError('Subject intersects camera clipping planes: '+src.name)
            uv=q[:,:2]/q[:,3,None]*[.5,-.5]+.5
            flat.append(uv)
        finally:
            item.to_mesh_clear()
    if not flat:raise ValueError('Provide a non-empty subject')
    allpts=np.concatenate(flat)
    # Round to a millionth of the frame for a portable, stable web representation.
    points=sorted(set(map(tuple,allpts.round(6).tolist())))
    def half(data):
        chain=[]
        for p in data:
            while len(chain)>1:
                a,z=chain[-2:]
                if (z[0]-a[0])*(p[1]-a[1])-(z[1]-a[1])*(p[0]-a[0])>0:break
                chain.pop()
            chain.append(p)
        return chain
    hull=half(points)[:-1]+half(reversed(points))[:-1]
    if len(hull)<3:raise ValueError('Subject is edge-on or degenerate')
    safe=bool(allpts.min()>=margin and allpts.max()<=1-margin)
    if protect and not safe:raise ValueError('Reframe before rendering. Subject extends beyond protected area.')
    return dict(hull=hull,vertices=count,size=list(size),inside=safe,
                bounds=[*allpts.min(axis=0).round(6).tolist(),*allpts.max(axis=0).round(6).tolist()])
