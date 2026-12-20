import {skillFor} from './skills.js';
import {candidate,newStats,applyJudgment,WINDOWS} from './core.js';
import {GEAR} from './obstacles.js';
import {HOLD,canRegrabHold} from './hold.js';
import {isOrdinaryTap,usesTapJudgment,tapJudgment,acceptsTapTime,lateWindow} from './tap-timing.js';
import {hasContact,contactTime,CONTACT_DAMAGE} from './collision.js';

const holdAssistTarget=n=>usesTapJudgment(n)||n.type==='hammer';
function lowerBound(notes,time){
  let lo=0,hi=notes.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(notes[mid].time<time)lo=mid+1;else hi=mid;}
  return lo;
}
export const burstBeat=(note,index)=>note.time+index*(note.duration/(note.target+1));
export class Session {
  constructor(chart,settings,{demo=false,practice=false,onJudge=()=>{},onDamage=()=>{},onAction=()=>{},onBurstEnd=()=>{},onSkill=()=>{}}={}) {
    this.chart=chart;
    // A demo uses the chart clock without mutating the player's saved calibration.
    this.settings=demo?{...settings,inputOffset:0,visualOffset:0}:settings;this.demo=demo;this.practice=practice;
    this.notes=chart.notes.map(n=>({...n,status:'pending',hits:0,releasedAt:null,gapUsed:0,tailReady:false}));this.stats=newStats(chart.units);
    this.chronological=this.notes.every((n,i)=>!i||this.notes[i-1].time<=n.time);
    this.firstUnresolved=0;
    this.firstAssist=0;
    this.activeHolds=[];
    this.demoReleaseAfter=Infinity;
    this.laneTargets=[0,1].map(lane=>this.notes.filter(n=>n.lane===lane&&n.type!=='burst'&&n.type!=='gear').sort((a,b)=>a.time-b.time));
    // Pair coincident ordinary taps only in this session. Keep their art, voice
    // and independent input windows, including a Hold-assisted partner.
    const ground=this.laneTargets[0].filter(isOrdinaryTap);
    let i=0;
    for(const air of this.laneTargets[1]){
      if(!isOrdinaryTap(air))continue;
      while(i<ground.length&&ground[i].time<air.time-.001-1e-9)i++;
      if(i===ground.length||ground[i].time>air.time+.001+1e-9)continue;
      const other=ground[i++];
      air.tapPair=other.tapPair=true;
      air.pairId=other.pairId='tap:'+i;
    }
    this.holds=this.notes.filter(n=>n.end);this.gears=this.notes.filter(n=>n.type==='gear');this.bursts=this.notes.filter(n=>n.type==='burst');this.hammers=this.notes.filter(n=>n.type==='hammer');this.duals=this.notes.filter(n=>n.type==='dual');
    this.holdAssists=this.notes.filter(n=>holdAssistTarget(n)&&this.holds.some(h=>h.lane===n.lane&&n.time>=h.time-1e-9&&n.time<=h.end+1e-9));
    // Hammers keep their orbit and full-sized impact instead of a Hold tap marker.
    this.holdTaps=this.holdAssists.filter(usesTapJudgment);
    this.holdTapOwners=new Map();this.holdsWithTaps=new Set();
    for(const n of this.holdTaps){const h=this.holds.find(h=>h.lane===n.lane&&n.time>=h.time-1e-9&&n.time<=h.end+1e-9);this.holdTapOwners.set(n,h);this.holdsWithTaps.add(h);}
    this.gearByCombo=new Map();for(const n of this.gears)if(n.comboId&&!this.gearByCombo.has(n.comboId))this.gearByCombo.set(n.comboId,n);this.pairNotes=new Map();for(const n of this.notes){if(n.type!=='dual'&&!n.tapPair)continue;if(!this.pairNotes.has(n.pairId))this.pairNotes.set(n.pairId,[]);this.pairNotes.get(n.pairId).push(n);}
    this.contactNotes=this.notes.filter(n=>n.type==='gear'||hasContact(n)).map(note=>({note,at:note.type==='gear'?note.time+GEAR.grazeWindow:contactTime(note)})).sort((a,b)=>a.at-b.at);this.contactCursor=0;
    this.held=[false,false];this.graceUntil=0;this.onJudge=onJudge;this.onDamage=onDamage;this.onAction=onAction;this.onBurstEnd=onBurstEnd;this.contactedPairs=new Set();
    this.airborneUntil=0;this.forceGround=false;this.lastTime=0;this.wasAirborne=false;
    this.skillId=settings.skillId||'none';this.skill=skillFor(this.skillId);
    this.extraGood=this.skill.goodBonus??0;
    this.headWindow=HOLD.good+this.extraGood;
    this.perfectBonus=(this.skill.perfectBonus??0)+(settings.pet==='ray'?.002:0);this.onSkill=onSkill;this.lastRecovery=-Infinity;this.lastCalibration=-Infinity;this.calibrationUses=0;
  }
  judge(delta){return tapJudgment(delta,this.perfectBonus,this.skill,WINDOWS);}
  judgeTap(note,delta){
    const id=note.gearCueFor??note.gearRecoveryFor,gear=id&&this.gearByCombo.get(id);
    const cue=gear&&note.gearCueFor&&note.lane!==gear.lane&&gear.time-note.time>=.15&&gear.time-note.time<=GEAR.prepareWindow;
    const recovery=gear&&note.gearRecoveryFor&&note.time-gear.time>=.24&&note.time-gear.time<=GEAR.comboRecovery;
    const tap=usesTapJudgment(note);
    if(tap&&(cue||recovery)&&Math.abs(delta)<=GEAR.comboPerfect+this.perfectBonus+1e-9)return 'perfect';
    return usesTapJudgment(note)?tapJudgment(delta,this.perfectBonus,this.skill):this.judge(delta);
  }
  judgeHold(delta){return tapJudgment(delta,this.perfectBonus,this.skill,HOLD);}
  emit(note,grade,delta=null,tail=false){
    if(this.failed||this.stats.resolved>=this.stats.units)return;
    const t=this.lastTime,original=grade;
    if(grade==='great'&&!tail&&this.skillId==='calibration'&&this.calibrationUses<3&&t-this.lastCalibration>=45){grade='perfect';this.calibrationUses++;this.lastCalibration=t;this.onSkill('判定校准');}
    const health=this.stats.health;applyJudgment(this.stats,grade,delta);
    if(!tail){if(grade==='miss')note.missedHead=true;else note.headHit=true;}
    if(note.type==='heal'){if(grade==='miss')this.stats.health=health;else{this.stats.health=Math.min(100,this.stats.health+8);this.onSkill('补给 +8HP');}}
    if(grade==='perfect'&&this.skillId==='bonus')this.stats.bonusEarned+=.015;
    if(grade!=='miss'&&this.skillId==='recovery'&&this.stats.combo>0&&this.stats.combo%30===0&&t-this.lastRecovery>=20&&this.stats.health<100){this.stats.health=Math.min(100,this.stats.health+6);this.lastRecovery=t;this.onSkill('技能 +6HP');}
    this.onJudge({note,grade,delta,tail,original,damage:0,fatal:false});
  }
  damage(note,rawTime){if(this.failed||this.demo)return;const before=this.stats.health;this.stats.health=Math.max(0,before-CONTACT_DAMAGE);note.collisionHit=true;this.onDamage({note,damage:before-this.stats.health,fatal:this.failed,time:rawTime});}
  pendingHoldRegrip(note,time){return holdAssistTarget(note)&&this.activeHolds.some(h=>h.status==='holding'&&h.lane===note.lane&&!h.tailReady&&canRegrabHold(h,time)&&note.time>=h.releasedAt&&note.time>=h.time&&note.time<=h.end);}
  resolveContacts(rawTime){
    if(this.failed||this.demo)return;
    const offset=this.settings.inputOffset/1000,t=rawTime-offset;
    while(this.contactCursor<this.contactNotes.length&&(this.contactNotes[this.contactCursor].note.collisionProcessed||this.contactNotes[this.contactCursor].note.headHit))this.contactCursor++;
    for(let i=this.contactCursor;i<this.contactNotes.length;i++){
      const {note:n,at}=this.contactNotes[i];if(t<at-1e-9)break;
      if(this.failed)break;if(n.type==='gear'){this.resolveGear(n,rawTime);continue;}
      if(n.collisionProcessed||n.headHit||t<contactTime(n)-1e-9)continue;
      if(n.status==='pending'&&this.pendingHoldRegrip(n,t))continue;
      // A coarse frame / input must settle this target's MISS before its body
      // contact, rather than count future notes after fatal damage.
      if(n.status==='pending'){
        this.emit(n,'miss');if(n.end)this.emit(n,'miss',null,true);n.status='done';
      }
      n.collisionProcessed=true;n.collisionAt=contactTime(n)+offset;
      if(!n.missedHead)continue;
      const sameLane=Number(this.isAirborne(n.collisionAt))===n.lane;
      if(sameLane&&(!n.pairId||!this.contactedPairs.has(n.pairId))){if(n.pairId)this.contactedPairs.add(n.pairId);this.damage(n,n.collisionAt);}
    }
  }
  press(lane,rawTime,token=null){
    if(this.failed)return null;
    this.lastTime=rawTime;this.resolveContacts(rawTime);if(this.failed)return null;
    const t=rawTime-(this.demo?0:this.settings.inputOffset/1000);
    this.lastTime=rawTime;this.resolveHeldTaps(t);this.settleHolds(t);if(this.failed)return null;
    if(!this.held[lane])for(const n of this.activeHolds)if(n.status==='holding'&&n.lane===lane)n.activeSince=t;
    for(const n of this.activeHolds)if(n.status==='holding'&&n.lane===lane&&n.releasedAt!==null){n.reconnectedGap={from:n.releasedAt,to:t};if(!n.tailReady)n.gapUsed+=Math.max(0,t-n.releasedAt);n.releasedAt=null;n.regrabbedAt=rawTime;}
    this.held[lane]=true;
    this.resolveHeldTaps(t);
    this.lastTime=rawTime;if(lane===1){
      this.forceGround=false;this.airborneUntil=t+.42;
      // A timely jump lasts through the narrow contact window. A later ground
      // input still lands immediately; this is no invulnerability or input lock.
      for(const n of this.gears)if(n.type==='gear'&&n.lane===0&&n.status==='pending'&&t>=n.time-GEAR.prepareWindow&&t<=n.time+GEAR.grazeWindow)
        this.airborneUntil=Math.max(this.airborneUntil,n.time+GEAR.grazeWindow+GEAR.clearance);
    }else this.forceGround=true;
    const burst=this.bursts.find(n=>n.type==='burst'&&n.status!=='done'&&t>=n.time-WINDOWS.good&&t<=n.until);
    if(burst){
      // Physical key/pointer downs are already deduplicated by laneDown.
      // Anonymous callers have no way to prove two separate contacts.
      if(token===null&&!this.demo&&t-(burst.lastAnonymous??-Infinity)<.035)return burst;
      if(token===null)burst.lastAnonymous=t;
      this.onAction(lane,burst);burst.hits++;burst.status='burst';
      this.emit(burst,'perfect',null,false);
      if(burst.hits>=burst.target)this.finishBurst(burst,rawTime);
      return burst;
    }
    const existing=this.activeHolds.find(n=>n.lane===lane&&n.status==='holding');
    const targets=this.laneTargets[lane],eligible=[];
    const lo=lowerBound(targets,t-this.headWindow-1e-9);
    for(let i=lo;i<targets.length;i++){
      const n=targets[i];if(n.time>t+this.headWindow+1e-9)break;
      if(n.end?!existing&&Math.abs(n.time-t)<=this.headWindow+1e-9:acceptsTapTime(n,t-n.time,this.extraGood))eligible.push(n);
    }
    let note=candidate(eligible,lane,t,this.headWindow);
    // Prefer the first beat when two rapid taps are both Perfect, even if
    // the browser delivers both physical downs with the same timestamp.
    if(note&&usesTapJudgment(note)){
      const earlier=eligible.find(n=>n.status==='pending'&&usesTapJudgment(n)&&n.time<note.time&&n.time<=t);
      if(earlier&&(this.judgeTap(earlier,t-earlier.time)==='perfect'||
        (note.time>t&&this.judgeTap(note,t-note.time)!=='perfect')))note=earlier;
    }
    // Give simultaneous downs the same beat when a neighbouring tap also
    // falls inside the window. Never wait for the other hand or copy its grade.
    if(this.lastPair&&this.lastPair.lane!==lane&&Math.abs(t-this.lastPair.time)<=.025){
      const partner=eligible.find(n=>n.status==='pending'&&n.pairId===this.lastPair.id);
      if(partner&&(!note||usesTapJudgment(note)))note=partner;
    }
    // An optional manual tap at an already-assisted beat must not grab the next
    // hold head 100–180ms early after the current hold's tail has settled.
    const assisted=this.holdAssists.find(n=>n.autoHold&&n.lane===lane&&Math.abs(n.time-t)<=.025);
    if(assisted&&(!note||note.end&&note.time-t>HOLD.perfect))return assisted;
    if(note&&!note.end&&!existing){const head=eligible.find(n=>n.status==='pending'&&n.lane===lane&&n.end&&n.time<=note.time&&n.end>=note.time);if(head)note=head;}
    if(!note&&existing){this.onAction(lane,existing);return existing;}
    this.onAction(lane,note);if(!note)return null;
    this.lastPair=note.pairId?{id:note.pairId,lane,time:t}:null;
    this.emit(note,note.end?this.judgeHold(t-note.time):this.judgeTap(note,t-note.time),t-note.time);
    note.status=note.end?'holding':'done';if(note.end){
      // At most one live Hold per lane. Keep chart order for simultaneous tails.
      const active=this.activeHolds;
      if(active.length&&this.holds.indexOf(note)<this.holds.indexOf(active[0]))active.unshift(note);
      else active.push(note);
      note.activeSince=t;this.resolveHeldTaps(t);
    }return note;
  }
  release(lane,rawTime){
    if(this.failed)return;
    if(!this.held[lane])return;
    this.lastTime=rawTime;this.resolveContacts(rawTime);if(this.failed)return;
    if(lane===1&&this.isAirborne(rawTime))this.airborneUntil=Math.max(this.airborneUntil,rawTime-(this.demo?0:this.settings.inputOffset/1000)+.26);
    this.lastTime=rawTime;
    const t=rawTime-(this.demo?0:this.settings.inputOffset/1000);
    this.resolveHeldTaps(t);this.settleHolds(t);if(this.failed)return;
    this.held[lane]=false;
    for(const n of this.activeHolds)if(n.lane===lane&&n.status==='holding'){
      n.releasedAt=t;if(t>=n.end-HOLD.tailGrace-1e-9)n.tailReady=true;
    }
  }
  resolveHeldTaps(t){
    if(this.failed||!this.activeHolds.length)return;
    const assists=this.holdAssists;
    // A released finger can return. Only retire settled targets, never gaps.
    while(this.firstAssist<assists.length&&assists[this.firstAssist].status==='done')this.firstAssist++;
    for(let i=this.firstAssist;i<assists.length;i++){
      const n=assists[i];
      if(n.time>t+1e-9){if(this.chronological)break;continue;}
      if(n.status!=='pending')continue;
      const h=this.activeHolds.find(h=>h.lane===n.lane&&h.status==='holding'&&this.held[h.lane]&&h.releasedAt===null&&n.time>=h.time-1e-9&&n.time<=h.end+1e-9);
      if(!h)continue;
      // Hold-contained taps wait through a recoverable gap, without awarding
      // anything while the finger is up. A valid regrip flushes each once.
      const bridged=h.reconnectedGap&&n.time>=h.reconnectedGap.from-1e-9&&n.time<=h.reconnectedGap.to+1e-9;
      const delta=bridged?0:Math.max(0,(h.activeSince??h.time)-n.time);if(delta>lateWindow(n)+this.extraGood+1e-9)continue;
      n.status='done';n.autoHold=true;n.autoHitTime=n.time;this.emit(n,this.judgeTap(n,delta),delta>0?delta:null);
    }
  }
  finishBurst(note,rawTime){if(note.status==='done')return;note.status='done';note.completedAt=rawTime;this.onBurstEnd(note);}
  settleHolds(t){
    for(let i=0;i<this.activeHolds.length;i++){
      if(this.failed)break;
      const n=this.activeHolds[i],protectedResume=t<=this.graceUntil;
      const broken=!n.tailReady&&!this.held[n.lane]&&!protectedResume&&!canRegrabHold(n,t);
      if(broken){this.emit(n,'miss',null,true);n.status='done';}
      else if(t>=n.end&&(n.tailReady||this.held[n.lane]||protectedResume)){this.emit(n,'perfect',0,true);n.status='done';if(this.demo)this.held[n.lane]=false;}
      if(n.status==='done')this.activeHolds.splice(i--,1);
    }
  }
  isAirborne(rawTime=this.lastTime){const t=rawTime-(this.demo?0:this.settings.inputOffset/1000);if(this.held[1]&&this.activeHolds.some(n=>n.status==='holding'&&n.lane===1&&n.time<=t&&n.end>=t))return true;return !this.forceGround&&(this.held[1]||t<this.airborneUntil);}
  resolveGear(n,rawTime){
    const offset=this.demo?0:this.settings.inputOffset/1000,t=rawTime-offset;if(n.status!=='pending'||t<n.time)return;
    const sample=Math.min(rawTime,n.time+GEAR.grazeWindow+offset),safe=n.lane===0?this.isAirborne(sample):!this.isAirborne(sample);
    if(safe||t>=n.time+GEAR.grazeWindow){this.emit(n,safe?'perfect':'miss');n.status='done';n.collisionProcessed=true;if(!safe)this.damage(n,rawTime);}
  }
  resolveOverdueGears(rawTime){for(const n of this.gears){if(this.failed)break;if(n.type==='gear')this.resolveGear(n,rawTime);}}
  suspend(){this.wasAirborne=this.isAirborne();for(const n of this.activeHolds)if(n.status==='holding'&&n.releasedAt!==null){if(!n.tailReady)n.gapUsed+=Math.max(0,this.lastTime-(this.demo?0:this.settings.inputOffset/1000)-n.releasedAt);n.releasedAt=null;}this.held=[false,false];this.graceUntil=Infinity;}
  resume(position){this.graceUntil=position+.25;if(this.wasAirborne)this.airborneUntil=Math.max(this.airborneUntil,position+.25);if(this.demo)for(const n of this.activeHolds)if(n.status==='holding')this.held[n.lane]=true;}
  // Hints are sampled independently of judgement. Binary search lets a
  // pause, tutorial restart or backwards seek query the correct time again.
  upcoming(notes,t,radius,includePast=false){
    const start=this.chronological?lowerBound(notes,includePast?t-radius-1e-9:t):0;
    for(let i=start;i<notes.length;i++){
      const n=notes[i],delta=n.time-t;
      if(this.chronological&&delta>=radius)break;
      if(n.status==='pending'&&(includePast?Math.abs(delta)<radius:delta>=0&&delta<radius))return n;
    }
  }
  cueHammers(t,onFly){
    for(let i=this.chronological?lowerBound(this.hammers,t):0;i<this.hammers.length;i++){
      const n=this.hammers[i];
      if(this.chronological&&n.time-t>=.65)break;
      if(n.status==='pending'&&!n.approachSound&&n.time-t<.65&&n.time>=t){
        n.approachSound=true;onFly();
      }
    }
  }
  update(rawTime){
    if(this.failed)return;
    this.lastTime=rawTime;
    const t=rawTime-(this.demo?0:this.settings.inputOffset/1000);
    this.resolveHeldTaps(t);this.settleHolds(t);if(this.failed)return;
    if(this.demo){
      // Retired gears still release the demo jump after 160 ms, unless
      // an air Hold owns it. Keep their effect without replaying the prefix.
      if(t>this.demoReleaseAfter&&!this.activeHolds.some(h=>h.lane===1))this.held[1]=false;
      for(let i=this.firstUnresolved;i<this.notes.length;i++){
        const n=this.notes[i];
        if(this.chronological&&n.time>t+.131)break;
        if(n.type==='gear'){
          if(n.status==='pending'&&!n.dodgePrepared&&t>=n.time-.13){n.dodgePrepared=true;this.forceGround=n.lane===1;this.held[1]=n.lane===0;this.airborneUntil=n.lane===0?n.time+.18:0;this.onAction(n.lane===0?1:0,null);}
          if(n.status==='pending'&&t>=n.time)this.resolveGear(n,n.time);
          if(n.status==='done'&&t>n.time+.16&&!this.activeHolds.some(p=>p.status==='holding'&&p.lane===1))this.held[1]=false;
        }else if(n.type==='burst'&&n.status!=='done'){
          const count=n.target;
          while(n.status!=='done'&&n.hits<count&&burstBeat(n,n.hits+1)<=t){const lane=n.hits%2,at=burstBeat(n,n.hits+1);this.press(lane,at);this.release(lane,at);}
        }else if(n.status==='pending'&&n.time<=t){this.press(n.lane,n.time);if(!n.end&&!this.activeHolds.some(p=>p.lane===n.lane&&p.status==='holding'))this.release(n.lane,n.time);}
      }
    }
    this.resolveContacts(rawTime);
    while(this.firstUnresolved<this.notes.length&&this.notes[this.firstUnresolved].status==='done'){
      const n=this.notes[this.firstUnresolved++];
      if(this.demo&&n.type==='gear')this.demoReleaseAfter=Math.min(this.demoReleaseAfter,n.time+.16);
    }
    for(let i=this.firstUnresolved;i<this.notes.length;i++){
      const n=this.notes[i];
      if(this.failed||(this.chronological&&n.time>t))break;
      if(n.type==='gear'){
        this.resolveGear(n,rawTime);
      }else if(n.type==='burst'){
        if(n.status!=='done'&&t>n.until){for(let i=n.hits;i<n.target;i++)this.emit(n,'miss');this.finishBurst(n,rawTime);}
      }else if(n.status==='pending'&&t>n.time+(n.end?this.headWindow:lateWindow(n)+this.extraGood)+1e-9){
        if(this.pendingHoldRegrip(n,t))continue;
        this.emit(n,'miss');if(n.end)this.emit(n,'miss',null,true);n.status='done';
      }
    }
    this.settleHolds(t);
  }
  get holdingLanes(){return[0,1].filter(lane=>this.activeHolds.some(n=>n.lane===lane&&n.status==='holding'));}
  get holdingLane(){const lanes=this.holdingLanes;return lanes.includes(1)?1:lanes.includes(0)?0:null;}
  get failed(){return !this.practice&&!this.demo&&this.stats.health<=0;}
}
