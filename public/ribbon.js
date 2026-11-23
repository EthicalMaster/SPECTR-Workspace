import {createShaderMetal} from './components/ui/shader-metal.js';

// Preserve the app's mount/unmount contract while replacing the previous artwork.
export function ribbon(canvas,reduced=false){
 const host=canvas.parentElement;
 const options={theme:'dark',metal:'chrome',color:'#dedede',ribbons:3,speed:.24,iridescence:0,interactive:!reduced,reducedMotion:reduced};
 let instance;
 try{instance=createShaderMetal(canvas,options);}catch(error){console.warn('Metal shader unavailable; using a static silver fallback.',error);}
 if(instance){host?.classList.add('metal-ready');return()=>{instance.destroy();host?.classList.remove('metal-ready');};}
 // A still decorative fallback for browsers with WebGL disabled.
 const fallback=document.createElement('div');fallback.className='metal-fallback';fallback.setAttribute('aria-hidden','true');fallback.innerHTML='<img src="/assets/shader-metal-still.png" alt="" draggable="false">';host?.append(fallback);canvas.hidden=true;
 return()=>{fallback.remove();canvas.hidden=false;};
}
