// One bit per Beijing calendar day. Day 31 uses bit 30, so masks stay positive.
export const LOGIN_KEY='blue_login_days_v1';
export function mergeDays(...sources){
 const days={};
 for(const source of sources){
  if(!source||typeof source!=='object'||Array.isArray(source))continue;
  for(const [month,mask] of Object.entries(source)){
   if(!/^\d{4}-(0[1-9]|1[012])$/.test(month)||!Number.isInteger(mask)||mask<=0)continue;
   const length=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
   if(mask<2**length)days[month]=(days[month]??0)|mask;
  }
 }
 return days;
}
export function recordLogin(save,now=Date.now()){
 const date=new Date(now+8*3600000),month=date.toISOString().slice(0,7);
 const bit=1<<(date.getUTCDate()-1);
 save.loginDays??={};
 const mask=save.loginDays[month]??0;
 if(mask&bit)return false;
 save.loginDays[month]=mask|bit;
 return true;
}
export function loginCount(save){
 let count=0;
 for(let mask of Object.values(save.loginDays??{})){
  while(mask){mask&=mask-1;count++;}
 }
 return count;
}
