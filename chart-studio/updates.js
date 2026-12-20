const $=id=>document.getElementById(id);
const opt=$('autoUpdates'),button=$('updatesButton'),check=$('checkUpdates');
const status={
 checking:'正在检查 GitHub 正式版…',empty:'仓库暂未发布正式版。',latest:'已是最新正式版。',downloading:'正在下载并校验，请保持窗口打开。',ready:'已准备好，下次启动时自动切换。',failed:'更新未完成，当前版本仍可使用。请检查网络与目录写入权限，稍后重试。',manual:'当前为源码运行，请从发布页下载独立版。'
};
try{opt.checked=localStorage.getItem('studio:auto-update')!=='off';}catch{}
opt.onchange=()=>{try{localStorage.setItem('studio:auto-update',opt.checked?'on':'off');}catch{}};
button.onclick=()=>{$('updatesDialog').showModal();if(opt.checked&&!check.disabled)refresh(true);};
async function refresh(start){
 check.disabled=true;
 try{
  const r=await fetch('/studio-update',{method:start?'POST':'GET',headers:{'X-Studio-Check':'1'},signal:AbortSignal.timeout(5000)});
  if(!r.ok)throw Error();
  const info=await r.json();
  $('updateInfo').textContent=(info.version?'v'+info.version+' · ':'')+status[info.status];
  if(info.status==='ready')button.textContent='新版就绪';
  if(['checking','downloading'].includes(info.status)){setTimeout(()=>refresh(false),1500);return;}
 }catch{$('updateInfo').textContent=status.failed;}
 check.disabled=false;
}
check.onclick=()=>refresh(true);
if(opt.checked)setTimeout(()=>{if(opt.checked&&!check.disabled)refresh(true);},2200);
