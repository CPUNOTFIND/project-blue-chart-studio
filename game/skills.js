const wave=Object.freeze({id:'wave',name:'逐浪节拍',short:'逐浪',perfectBonus:.012,greatBonus:.008,goodBonus:.006,description:'跟着浪声稳住呼吸。Perfect 前后各放宽 12ms，Great 各放宽 8ms，Good 各放宽 6ms。'});
export const SKILLS=Object.freeze([
 wave,
 {id:'focus',perfectBonus:.008,name:'节拍专注',short:'专注',description:'Perfect 窗口增加 8ms；Great 与 Good 窗口不变。'},
 {id:'bonus',name:'节奏加成',short:'加分',description:'Perfect 额外加分 1.5%，总分仍以 1,000,000 为上限。'},
 {id:'recovery',name:'应急补给',short:'补给',description:'每达到 30 的整倍数连击恢复 6HP，冷却 20 秒。'},
 {id:'calibration',name:'精准校准',short:'校准',description:'将一次 Great 修正为 Perfect；冷却 45 秒，每曲最多 3 次。'},
 {id:'none',name:'不装备技能',short:'无技能',description:'使用基础判定与计分。'},
]);
export const skillFor=id=>SKILLS.find(s=>s.id===id)||SKILLS.at(-1);

export const CHARACTER_SKILLS={swim:wave,hina:{id:'bonus',name:'夏日风纪',short:'加分',description:'训练也要一丝不苟。每次 Perfect 的得分增加 1.5%，总分上限为 100 万。'},shiroko:{id:'focus',name:'骑行节拍',short:'专注',description:'像骑车一样稳稳跟住节奏。Perfect窗口增加8ms，其他判定不变。'},hoshino:{id:'recovery',name:'午后守护',short:'守护',description:'大叔会照顾好大家。每30连击恢复6HP，冷却20秒；生命上限100。'},arona:{id:'calibration',name:'什亭之箱的应援',short:'应援',description:'帮老师修正小失误。将Great修为Perfect，冷却45秒，每曲最多3次。'}};
export const characterSkill=id=>CHARACTER_SKILLS[id]??CHARACTER_SKILLS.shiroko;
