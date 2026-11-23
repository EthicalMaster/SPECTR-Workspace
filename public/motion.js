// Motion is an enhancement: no opacity gate is applied before an observer exists.
export function motion(root,reduced=false){
 if(!root)return()=>{};
 const mq=matchMedia('(prefers-reduced-motion: reduce)'),selector='.card,.panel,.home-panel,.career-editor,.career-preview-column,.career-assistant,.code-layout,.studio-steps,.sandbox-run';
 let observer,mutations,frame,animations=[];const observed=new Set();
 function clear(){observer?.disconnect();mutations?.disconnect();cancelAnimationFrame(frame);for(const el of observed)el.classList.remove('motion-pending','motion-in');observed.clear();animations.forEach(a=>a.cancel());animations=[];root.style.removeProperty('--scroll');}
 function discover(){if(!observer)return;for(const el of root.querySelectorAll(selector)){if(observed.has(el)||!el.getClientRects().length)continue;observed.add(el);el.style.setProperty('--delay',`${observed.size%3*45}ms`);el.classList.add('motion-pending');observer.observe(el);}}
 function scroll(){if(reduced||mq.matches)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>root.style.setProperty('--scroll',`${Math.min(window.scrollY*.12,64)}px`));}
 function setup(){clear();if(reduced||mq.matches)return;
 if(root.animate)animations.push(root.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.22,.8,.22,1)'}));
 if('IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.remove('motion-pending');e.target.classList.add('motion-in');observer.unobserve(e.target);}},{threshold:.04});discover();if('MutationObserver'in window){mutations=new MutationObserver(()=>discover());mutations.observe(root,{childList:true,subtree:true});}}
 scroll();}
 setup();mq.addEventListener('change',setup);window.addEventListener('scroll',scroll,{passive:true});return()=>{clear();mq.removeEventListener('change',setup);window.removeEventListener('scroll',scroll);};
}
