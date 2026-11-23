import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createShaderMetal} from '../public/components/ui/shader-metal.js';

test('shader lifecycle pauses for reduced motion and offscreen, restores context, cleans up',()=>{
 const originals=new Map(),set=(k,v)=>{originals.set(k,globalThis[k]);globalThis[k]=v;};
 const frames=new Map(),events=new Map();let next=0,draws=0,deletes=0;const observers=[];
 const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,getUniformLocation:()=>({}),createShader:()=>({}),createProgram:()=>({}),createBuffer:()=>({}),drawArrays:()=>draws++,deleteProgram:()=>deletes++,getExtension:()=>null},{get:(o,k)=>o[k]||(()=>{})});
 class Observer{constructor(cb){this.cb=cb;observers.push(this);}observe(){}disconnect(){this.stopped=true;}}
 const mq={matches:false,addEventListener(){},removeEventListener(){}};
 const doc={visibilityState:'visible',addEventListener(){},removeEventListener(){},documentElement:{}};
 set('window',{devicePixelRatio:1,matchMedia:()=>mq,addEventListener(){},removeEventListener(){}});set('document',doc);set('ResizeObserver',Observer);set('IntersectionObserver',Observer);set('MutationObserver',Observer);set('requestAnimationFrame',f=>{frames.set(++next,f);return next;});set('cancelAnimationFrame',id=>frames.delete(id));
 const canvas={dataset:{},style:{},parentElement:{clientWidth:400,clientHeight:300},getContext:()=>gl,addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),isConnected:true};
 const step=()=>{const batch=[...frames.values()];frames.clear();batch.forEach(f=>f(performance.now()+16));};
 try{
  const instance=createShaderMetal(canvas,{theme:'dark',reducedMotion:true,interactive:false});assert.ok(instance);step();assert.equal(draws,1);assert.equal(frames.size,0);
  instance.setOptions({reducedMotion:false});step();assert.ok(frames.size>0);
  observers[1].cb([{isIntersecting:false}]);step();assert.equal(frames.size,0);
  instance.setOptions({speed:.2});assert.equal(frames.size,0);
  observers[1].cb([{isIntersecting:true}]);step();assert.ok(frames.size>0);
  let prevented=false;events.get('webglcontextlost')({preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.equal(frames.size,0);
  events.get('webglcontextrestored')();step();assert.ok(frames.size>0);
  instance.destroy();assert.equal(frames.size,0);assert.equal(deletes,1);assert.ok(observers.every(o=>o.stopped));assert.equal(events.size,0);
 }finally{for(const [k,v]of originals){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});
