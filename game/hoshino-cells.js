// Several locks of hair cross the nominal 256px grid on the approved sheet.
// Register each complete drawing once, before the animation starts.
const extents = [
  [8,237],[263,493],[518,747],[774,1004],[1004,1229],[1287,1518],
  [8,238],[264,493],[515,741],[774,1014],[1006,1227],[1293,1512],
  [6,244],[262,486],[512,725],[766,1003],[990,1241],[1297,1493],
  [14,222],[262,480],[500,741],[755,1005],[1005,1214],[1292,1489]
];
// In the second row the extended glove touches the next pose's hair.
// Coordinates run from the top of that row down to its baseline.
const seam = [[1005,0],[1005,125],[1009,132],[1012,139],[1012,146],
  [1009,152],[1005,157],[1005,256]];

const registered=new WeakMap();
export function registerHoshinoCells(image) {
  if(registered.has(image))return registered.get(image);
  const atlas = document.createElement('canvas');
  atlas.width = image.width;
  atlas.height = image.height;
  const ctx = atlas.getContext('2d');
  extents.forEach(([left,right], index) => {
    const x = index % 6 * 256;
    const y = Math.floor(index / 6) * 256;
    const dx = Math.max(0, left - x);
    ctx.save();
    ctx.translate(x + dx - left, y);
    if (index === 9 || index === 10) {
      const edge = index === 9 ? left : right;
      ctx.beginPath();
      ctx.moveTo(edge, 0);
      for (const [sx,sy] of seam) ctx.lineTo(sx,sy);
      ctx.lineTo(edge,256);
      ctx.closePath();
      ctx.clip();
    }
    ctx.drawImage(image,left,y,right-left,256,left,0,right-left,256);
    ctx.restore();
  });
  registered.set(image,atlas);return atlas;
}
