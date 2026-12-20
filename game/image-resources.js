import {isHandheld} from './performance-profile.js';
const images=new Map(),loading=new Map();
// Cache references are bounded; currently displayed actors keep their own image.
export function loadImage(url){
 const key=String(url);if(images.has(key)){const hit=images.get(key);images.delete(key);images.set(key,hit);return hit;}if(loading.has(key))return loading.get(key);
 const pending=new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>Promise.resolve().then(()=>{loading.delete(key);images.set(key,pending);while(images.size>(isHandheld()?6:16))images.delete(images.keys().next().value);resolve(image);});image.onerror=()=>Promise.resolve().then(()=>{loading.delete(key);reject(Error('角色素材加载失败，请重试。'));});image.src=key;});loading.set(key,pending);return pending;
}
