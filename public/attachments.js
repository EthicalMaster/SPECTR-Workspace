// Originals remain on the user's device; only the prepared image is sent.
export async function prepareImage(file){
 if(file.size>25*1024*1024)throw Error('This image exceeds 25 MB. Export a smaller copy.');
 const bitmap=await createImageBitmap(file);try{
 const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const context=canvas.getContext('2d');if(!context)throw Error('Image preparation is unavailable in this browser.');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);
 let blob;for(const quality of [.85,.7,.5,.35]){blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=650000)break;}if(!blob||blob.size>650000)throw Error('Image is too detailed to prepare. Crop the relevant area and attach it again.');
 const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Could not read image.'));reader.readAsDataURL(blob);});return {name:file.name.slice(0,200),kind:'image',mime:'image/jpeg',base64,bytes:blob.size,prepared:true};
 }finally{bitmap.close();}
}
