// Six compact chibi poses, with a measured hand pivot in each atlas cell.
import {AIR_GRIP_CYCLE} from './animation-timing.js';
export const AIR_GRIP=Object.freeze({sourceWidth:512,sourceHeight:512,anchorX:419,anchorY:110,top:15,bottom:472,haloX:280,haloY:-10,contactX:-48,contactY:14,drawHeight:256});
export const GRIP_FRAMES=Object.freeze([
 {index:0,sx:0,sy:0,anchorX:419,anchorY:110,haloX:280,haloY:-10,bottom:472},
 {index:1,sx:512,sy:0,anchorX:419,anchorY:110,haloX:279,haloY:-10,bottom:461},
 {index:2,sx:1024,sy:0,anchorX:419,anchorY:110,haloX:278,haloY:-10,bottom:445},
 {index:3,sx:0,sy:512,anchorX:419,anchorY:110,haloX:280,haloY:-10,bottom:467},
 {index:4,sx:512,sy:512,anchorX:419,anchorY:110,haloX:279,haloY:-10,bottom:467},
 {index:5,sx:1024,sy:512,anchorX:419,anchorY:110,haloX:278,haloY:-10,bottom:469},
].map(Object.freeze));
const order=[0,1,2,3,4,5,4,3,2,1];
export function airGripFrameAt(time,animated=true){return GRIP_FRAMES[animated?order[Math.floor(Math.max(0,time)/(AIR_GRIP_CYCLE/order.length))%order.length]:0];}
export function airGripLean(time,animated=true){return .10+(animated?Math.sin(time*2.3)*.025+Math.sin(time*3.6)*.004:0);}
export function gripWindSegments(time){return Array.from({length:5},(_,i)=>{const p=((Math.max(0,time)*1.5+i*.173)%1),fromX=110-p*330;return{fromX,toX:fromX-34-i*8,y:42+i*34,bend:Math.sin(time*2+i)*4,alpha:Math.sin(p*Math.PI)*.42};});}
export function airGripLayout(x,y,scale,point={x:x+99,y:y-39.1},frame=GRIP_FRAMES[0]){
 const spriteScale=AIR_GRIP.drawHeight/(AIR_GRIP.bottom-AIR_GRIP.top),handX=(point.x-x)/scale,handY=(point.y-y)/scale;
 return{spriteScale,handX,handY,dx:handX-frame.anchorX*spriteScale,dy:handY-frame.anchorY*spriteScale,width:AIR_GRIP.sourceWidth*spriteScale,height:AIR_GRIP.sourceHeight*spriteScale,feetLift:249-(handY+(frame.bottom-frame.anchorY)*spriteScale)};
}
