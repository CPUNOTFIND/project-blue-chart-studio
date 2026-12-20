export const CHART_RULESET='blue-v042-regrip240-independent-taps';
// Adapt the playable layout only. Imported source charts retain their original lanes.
export function mirrorChart(chart){return {...chart,ruleset:CHART_RULESET,laneLayout:'mirrored',notes:chart.notes.map(n=>({...n,lane:1-n.lane}))};}
