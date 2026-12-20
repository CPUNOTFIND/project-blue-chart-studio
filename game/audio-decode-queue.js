// Serialize expensive fetch/decode work on small phones, without changing PCM.
export class AudioDecodeQueue{
 constructor(limit=2){this.limit=limit;this.active=0;this.waiting=[];}
 run(task,priority=false){return new Promise((resolve,reject)=>{const job={task,resolve,reject};if(priority)this.waiting.unshift(job);else this.waiting.push(job);this.drain();});}
 drain(){while(this.active<this.limit&&this.waiting.length){const job=this.waiting.shift();this.active++;Promise.resolve().then(job.task).then(job.resolve,job.reject).finally(()=>{this.active--;this.drain();});}}
}

// A hung body read or a decoder that never calls back must release its slot too.
export function boundedAudio(work,ms,message,signal){
 return new Promise((resolve,reject)=>{
  let done=false;
  const finish=(send,value)=>{
   if(done)return;
   done=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);send(value);
  };
  const cancel=()=>finish(reject,Error('已切换歌曲'));
  const timer=setTimeout(()=>finish(reject,Error(message)),ms);
  if(signal?.aborted)return cancel();
  signal?.addEventListener('abort',cancel);
  try{Promise.resolve(work()).then(v=>finish(resolve,v),e=>finish(reject,e));}
  catch(e){finish(reject,e);}
 });
}

export function decodeBuffer(context,data){
 return new Promise((resolve,reject)=>{
  context.decodeAudioData(data,resolve,reject)?.then?.(resolve,reject);
 });
}
