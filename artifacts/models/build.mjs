import * as T from '../../frontend/node_modules/three/build/three.module.js'
import {RoundedBoxGeometry} from '../../frontend/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {GLTFExporter} from '../../frontend/node_modules/three/examples/jsm/exporters/GLTFExporter.js'
import {GLTFLoader} from '../../frontend/node_modules/three/examples/jsm/loaders/GLTFLoader.js'
import {mergeGeometries,mergeVertices} from '../../frontend/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'
import fs from 'node:fs'
globalThis.FileReader=class {async readAsArrayBuffer(b){this.result=await b.arrayBuffer();this.onloadend()}}
const root=new T.Group();root.name='White glass display cabinet'
const mat=(name,color,metalness=.1,roughness=.37,opacity=1)=>new T.MeshStandardMaterial({name,color,metalness,roughness,opacity,transparent:opacity<1,side:opacity<1?T.DoubleSide:T.FrontSide,depthWrite:opacity===1})
const white=mat('Satin white aluminium',0xf4f3ef),chrome=mat('Brushed nickel',0xb9babb,.68,.25),black=mat('Black key grips',0x242326),rubber=mat('Gaskets',0x68696a),edge=mat('Polished glass edge',0x295c56,.05,.18,.73),glass=mat('Clear glass',0xb3d9dc,0,.14,.105),shelf=mat('Shelf glass',0xb8e0de,0,.16,.22)
let group=root
function add(g,m,x,y,z,rx=0,ry=0,rz=0){
 g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);g.scale(.001,.001,.001);g.deleteAttribute('uv')
 const obj=new T.Mesh(g,m);obj.name=m.name;group.add(obj)
}
function box(m,x,y,z,w,h,d,r=1){add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z)}
function disc(m,x,y,z,r,d){add(new T.CylinderGeometry(r,r,d,32),m,x,y,z,Math.PI/2)}
function pane(m,x,y,z,w,h,rx=0,ry=0){add(new T.PlaneGeometry(w,h),m,x,y,z,rx,ry)}
for(const i of [-1,1]){
 for(const j of [-1,1]){
 box(white,i*581,917,j*171,38,1826,38,1.6)
 box(rubber,i*581,2,j*171,35,4,35)
 }
 for(const y of [96,1810]){
 box(white,0,y,i*171,1124,40,38)
 box(white,i*581,y,0,38,40,304)
 }
 pane(glass,i*578,953,0,306,1674,0,Math.PI/2)
 for(const j of [-1,1]){
 box(white,i*573,953,j*147,11,1674,10)
 box(white,j*557,953,-171,10,1674,12)
 }
 box(white,0,953,i*171,1124,36,38)
}
box(white,0,107,0,1124,18,304)
pane(glass,0,953,-178,1124,1674)
pane(glass,0,1810,0,1124,304,-Math.PI/2)
for(const y of [526,976,1382]){
 pane(shelf,0,y,-6,1120,318,-Math.PI/2)
 for(const i of [-1,1]){
 box(edge,0,y,-6+i*159,1120,6,1.8,.6)
 box(edge,i*560,y,-6,1.8,6,318,.6)
 for(const j of [-1,1]){
 box(chrome,i*555,y-7,j*143,22,8,15)
 box(rubber,i*552,y-3.5,j*143,14,2,13,.4)
 }
 }
}
for(const [bottom,top,tier] of [[119,932,'Lower'],[974,1787,'Upper']]){
 for(const i of [-1,1]){
 group=new T.Group();root.add(group);group.name=tier+(i<0?' left door':' right door')
 group.position.set(i*.559,bottom/1000,.184)
 const h=top-bottom,x=-i*278.5
 pane(glass,x,h/2,0,557,h)
 for(const dx of [-557*i,0])box(edge,dx,h/2,0,1.7,h,5,.4)
 for(const y of [1,h-1]){
 box(edge,x,y,0,557,1.6,5,.4)
 for(const u of [0,1]){
 const cx=-i*(23+u*514),cy=y===1?11:h-11
 box(rubber,cx,cy,0,43,23,7)
 box(chrome,cx,cy,4,42,21,6,1.3)
 box(chrome,cx,cy,-5,42,21,5)
 }
 }
 if(i===-1){
 box(chrome,536,17,6,42,32,16,2)
 disc(rubber,540,18,15,12,3);disc(chrome,540,18,22,11,14);disc(rubber,540,18,29,7,1)
 box(chrome,540,18,36,3,6,14)
 disc(black,540,18,47,11,9)
 add(new T.TorusGeometry(9,1.2,8,32),chrome,540,4,48)
 box(black,540,-10,48,16,18,5,2)
 box(chrome,540,-34,48,5,31,2,.4)
 for(let n=0;n<3;n++)box(chrome,544,-47+n*5,48,4,3,2,.4)
 }
 }
}
for(const p of [root,...root.children.filter(c=>c.isGroup)]){
 for(const m of [white,chrome,black,rubber,edge]){
 const parts=p.children.filter(c=>c.material===m)
 if(!parts.length)continue
 const g=mergeVertices(mergeGeometries(parts.map(c=>c.geometry.index?c.geometry.toNonIndexed():c.geometry)),.000001)
 p.remove(...parts);const mesh=new T.Mesh(g,m);mesh.name=m.name;p.add(mesh)
 }
}
const data=await new GLTFExporter().parseAsync(root,{binary:true})
fs.writeFileSync('white-glass-cabinet.glb',Buffer.from(data))
const {scene}=await new GLTFLoader().parseAsync(data,'')
const bounds=new T.Box3().setFromObject(scene,true)
let triangles=0;scene.traverse(o=>{if(o.isMesh){const g=o.geometry;triangles+=(g.index?.count??g.attributes.position.count)/3;if(!g.attributes.position.array.every(Number.isFinite))throw Error('Invalid coordinates')}})
console.log(bounds,triangles,data.byteLength)
import sharp from '../../frontend/node_modules/sharp/lib/index.js'
const W=1500,H=2000,cam=new T.PerspectiveCamera(34,W/H,.01,20)
cam.position.set(-2.13,1.19,2.88);cam.lookAt(0,.915,0);cam.updateMatrixWorld()
const pixels=Buffer.alloc(W*H*3),depth=new Float32Array(W*H).fill(100)
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const v=212+22*i/W-12*j/H-56*Math.exp(-(((i-715)/505)**2+((j-1770)/112)**2))
 pixels.set([v,v+2,v+3],(j*W+i)*3)
}
let faces=[]
scene.traverse(o=>{
 if(!o.isMesh)return
 const g=o.geometry,m=o.material,pts=[]
 for(let i=0;i<g.attributes.position.count;i++){
 const p=new T.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrixWorld).project(cam)
 pts.push([(p.x+1)*W/2,(1-p.y)*H/2,p.z])
 }
 const idx=g.index?.array??pts.map((_,i)=>i)
 for(let i=0;i<idx.length;i+=3){
 const [a,b,c]=[pts[idx[i]],pts[idx[i+1]],pts[idx[i+2]]]
 const n=new T.Vector3().fromBufferAttribute(g.attributes.normal,idx[i])
 let light=.84+.14*n.z+.16*n.y-.06*n.x
 if(m.name==='Brushed nickel')light=.7+.35*Math.sin(n.y*9+n.x*3)
 const col=m.color.clone().convertLinearToSRGB().toArray().map(v=>Math.min(255,v*255*light))
 faces.push({a,b,c,col,t:m.opacity,z:a[2]+b[2]+c[2]})
 }
})
faces.sort((a,b)=>(b.t===1)-(a.t===1)||b.z-a.z)
for(const {a,b,c,col,t} of faces){
 const [x,y,z]=a,u=b[0]-x,v=b[1]-y,l=c[0]-x,k=c[1]-y,d=u*k-v*l
 if(Math.abs(d)<1e-7||t===1&&d>0)continue
 const maxX=Math.min(W,Math.max(x,b[0],c[0])),maxY=Math.min(H,Math.max(y,b[1],c[1]))
 for(let j=Math.max(0,Math.ceil(Math.min(y,b[1],c[1])));j<maxY;j++)for(let i=Math.max(0,Math.ceil(Math.min(x,b[0],c[0])));i<maxX;i++){
 const f=((i-x)*k-(j-y)*l)/d,h=((j-y)*u-(i-x)*v)/d
 if(f<0||h<0||f+h>1)continue
 const q=j*W+i,r=z+f*(b[2]-z)+h*(c[2]-z)
 if(r>depth[q])continue
 if(t===1)depth[q]=r
 for(let s=0;s<3;s++)pixels[q*3+s]=pixels[q*3+s]*(1-t)+t*col[s]
 }
}
await sharp(pixels,{raw:{width:W,height:H,channels:3}}).resize(750).png().toFile('cabinet-preview.png')
