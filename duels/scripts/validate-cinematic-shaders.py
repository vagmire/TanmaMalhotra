#!/usr/bin/env python3
# Native GLES shader syntax/link check. No browser.
import os, ctypes as C, re
from pathlib import Path
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
egl=C.CDLL('libEGL.so.1'); gl=C.CDLL('libGLESv2.so.2')
P=C.c_void_p; I=C.c_int; U=C.c_uint; S=C.c_char_p
def fn(lib,n,res,args):
 f=getattr(lib,n);f.restype=res;f.argtypes=args;return f
D=fn(egl,'eglGetDisplay',P,[P])(None)
init=fn(egl,'eglInitialize',U,[P,C.POINTER(I),C.POINTER(I)])
major=I();minor=I()
assert D and init(D,C.byref(major),C.byref(minor)),'EGL unavailable'
attrs=(I*13)(0x3033,1,0x3040,0x0004,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038)
cfg=P();count=I()
assert fn(egl,'eglChooseConfig',U,[P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I)])(D,attrs,C.byref(cfg),1,C.byref(count)) and count.value
assert fn(egl,'eglBindAPI',U,[U])(0x30A0)
ctxattrs=(I*3)(0x3098,3,0x3038)
ctx=fn(egl,'eglCreateContext',P,[P,P,P,C.POINTER(I)])(D,cfg,None,ctxattrs)
assert ctx,'GLES3 context unavailable'
surfattrs=(I*5)(0x3057,16,0x3056,16,0x3038)
surf=fn(egl,'eglCreatePbufferSurface',P,[P,P,C.POINTER(I)])(D,cfg,surfattrs)
assert surf and fn(egl,'eglMakeCurrent',U,[P,P,P,P])(D,surf,surf,ctx),'EGL make current failed'
create=fn(gl,'glCreateShader',U,[U])
source=fn(gl,'glShaderSource',None,[U,I,C.POINTER(S),C.POINTER(I)])
compile=fn(gl,'glCompileShader',None,[U])
get=fn(gl,'glGetShaderiv',None,[U,U,C.POINTER(I)])
log=fn(gl,'glGetShaderInfoLog',None,[U,I,C.POINTER(I),P])
def shader(kind,code):
 sid=create(kind);buf=code.encode();arr=(S*1)(buf);source(sid,1,arr,None);compile(sid);ok=I();get(sid,0x8B81,C.byref(ok))
 if not ok.value:
  info=C.create_string_buffer(4096);log(sid,4096,None,info);raise RuntimeError(info.value.decode())
 return sid
def link(v,f):
 pid=fn(gl,'glCreateProgram',U,[])()
 attach=fn(gl,'glAttachShader',None,[U,U]);attach(pid,shader(0x8B31,v));attach(pid,shader(0x8B30,f))
 fn(gl,'glLinkProgram',None,[U])(pid);ok=I();fn(gl,'glGetProgramiv',None,[U,U,C.POINTER(I)])(pid,0x8B82,C.byref(ok))
 if not ok.value:
  info=C.create_string_buffer(4096);fn(gl,'glGetProgramInfoLog',None,[U,I,C.POINTER(I),P])(pid,4096,None,info);raise RuntimeError(info.value.decode())
 return pid

if __name__=='__main__':
 source_text=(Path(__file__).resolve().parent.parent/'graphics.js').read_text()
 shaders=dict(re.findall(r'const (cinematic\w+)=`([\s\S]*?)`;',source_text))
 vertex='precision highp float;\nattribute vec3 position; attribute vec2 uv;\n'+shaders['cinematicVertex']
 for name in ['cinematicExtract','cinematicBlur','cinematicVolume','cinematicComposite']:
  # Three injects its own color-space chunk and attribute declarations.
  # This native GLES check validates the custom stages, not that integration.
  fragment=shaders[name].replace('${cinematicDepth}',shaders['cinematicDepth']).replace('#include <colorspace_fragment>','')
  link(vertex,'precision highp float;\n'+fragment)
  print('PASS native EGL GLES compile/link:',name)

 # Compile the two existing display-coded scene shaders with the scoped
 # transfer function (only enabled during the linear scene target pass).
 decode=re.search(r'const decodeDisplay=`([\s\S]*?)`;',source_text).group(1)
 for start,end in [('const sky = obj(', 'const basalt='),('const fieldMaterial=new T.ShaderMaterial(', 'fieldMaterial.userData.ground')]:
  block=source_text[source_text.index(start):source_text.index(end)]
  vertex_src=re.search(r"vertexShader:(?:'([^']*)'|`([\s\S]*?)`)",block)
  vertex_src=next(t for t in vertex_src.groups() if t is not None)
  fragment_src=re.search(r'fragmentShader:`([\s\S]*?)`',block).group(1).replace('${decodeDisplay}',decode)
  prefix='precision highp float;\nattribute vec3 position; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;\n'
  link(prefix+vertex_src,'precision highp float;\n'+fragment_src)
  print('PASS native EGL GLES compile/link:',start.split(' =')[0].split('=')[0])
