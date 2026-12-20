export const DEFAULT_BINDINGS=Object.freeze([Object.freeze(['KeyZ',null,null,null]),Object.freeze(['KeyQ',null,null,null])]);
export function validBinding(code){return /^(Key[A-Z]|Digit[0-9]|Space|Arrow(Up|Down|Left|Right))$/.test(code);}
export function normalizeBindings(bindings,legacy=['KeyZ','KeyQ']){
 if(!Array.isArray(legacy)||legacy.length!==2||legacy[0]===legacy[1]||!legacy.every(validBinding))legacy=['KeyZ','KeyQ'];
 const out=[Array(4).fill(null),Array(4).fill(null)],used=new Set();
 if(Array.isArray(bindings)&&bindings.length===2&&bindings.every(Array.isArray)){
  for(let lane=0;lane<2;lane++)for(let slot=0;slot<4;slot++){const code=bindings[lane][slot];if(validBinding(code)&&!used.has(code)){out[lane][slot]=code;used.add(code);}}
  return out;
 }
 for(let lane=0;lane<2;lane++){
  const code=Array.isArray(bindings?.[lane])?bindings[lane][0]:legacy?.[lane];
  const primary=validBinding(code)&&!used.has(code)?code:DEFAULT_BINDINGS[lane][0];
  out[lane][0]=primary;used.add(primary);
 }
 // A malformed legacy pair can consume the other lane's default; repair without losing valid keys.
 if(out[0][0]===out[1][0]){out[1][0]=['KeyQ','KeyZ','KeyW','KeyX'].find(k=>k!==out[0][0]);used.add(out[1][0]);}
 for(let lane=0;lane<2;lane++)for(let slot=1;slot<4;slot++){
  const code=bindings?.[lane]?.[slot];if(validBinding(code)&&!used.has(code)){out[lane][slot]=code;used.add(code);}
 }
 return out;
}
export function laneForKey(settings,code){return validBinding(code)?(settings.keyBindings??settings.keys?.map(k=>[k])??[]).findIndex(keys=>keys.includes(code)):-1;}
export function setBinding(settings,lane,slot,code){
 if(![0,1].includes(lane)||!Number.isInteger(slot)||slot<0||slot>3)return '无效的按键槽位。';
 if(code!==null&&!validBinding(code))return '请选择字母、数字、方向键或空格。';
 const bindings=normalizeBindings(settings.keyBindings,settings.keys);
 if(code!==null)for(const keys of bindings)for(let s=0;s<4;s++)if(keys[s]===code)keys[s]=null;
 bindings[lane][slot]=code;settings.keyBindings=bindings;settings.keys=bindings.map(keys=>keys.find(Boolean)??null);return null;
}
