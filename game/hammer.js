const clamp=v=>Math.max(0,Math.min(1,v));
// A fixed pivot above the viewport. Only theta changes: the striking face follows a true circle.
export function hammerPose(remaining,view={width:1280,offsetY:20},laneY=470,judgeX=412){
 const pivotX=judgeX-280,pivotY=-view.offsetY-(view.width-judgeX)*.62-220;
 const radius=Math.hypot(judgeX-pivotX,laneY-pivotY),contact=Math.atan2(laneY-pivotY,judgeX-pivotX),theta=contact-.78*remaining;
 return{x:pivotX+radius*Math.cos(theta),y:pivotY+radius*Math.sin(theta),angle:theta-Math.PI/2,pivotX,pivotY,radius,theta};
}
export function returnPose(age){const p=clamp(age/.62);return{x:980*p*p+90*p,y:-300*p+100*p*p,angle:-8*p,alpha:1-clamp((p-.58)/.42),scale:1-.28*p};}
export function drawHammer(c,image,x=0,y=0,angle=-.22,scale=1){if(!image)return;c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,-scale);c.drawImage(image,-6,-49,180,180);c.restore();}
