// A critically damped follower, advanced by update time rather than draw calls.
export class HaloMotion {
  constructor(){this.reset();}
  reset(){this.ready=false;this.x=0;this.y=0;this.angle=.1;this.vx=0;this.vy=0;this.va=0;}
  target(x,y,angle=.1){
    if(!this.ready||Math.hypot(x-this.x,y-this.y)>90){
      this.x=x;this.y=y;this.angle=angle;this.vx=this.vy=this.va=0;this.ready=true;
    }
    this.tx=x;this.ty=y;this.ta=angle;
  }
  update(dt){
    if(!this.ready||dt<=0)return;
    const frequency=18,decay=Math.exp(-frequency*dt);
    for(const [position,velocity,target] of [['x','vx','tx'],['y','vy','ty'],['angle','va','ta']]){
      const offset=this[position]-this[target];
      const impulse=this[velocity]+frequency*offset;
      this[position]=this[target]+(offset+impulse*dt)*decay;
      this[velocity]=(this[velocity]-frequency*impulse*dt)*decay;
    }
  }
}
