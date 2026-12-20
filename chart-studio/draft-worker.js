import {saveDraft} from './storage.js';

// Only the current project's images stay resident. Never change the disk format.
let previous=[];
self.onmessage=async ({data:{project,media,version,reuse}})=>{
 try{
  for(const i of reuse)project.scenes[i].image=previous[i];
  const saved=await saveDraft(project,media,version);
  previous=project.scenes.map(scene=>scene.image);
  self.postMessage({saved});
 }catch(error){self.postMessage({error:error.message});}
};
