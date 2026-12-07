// Rotation utilities for the cube: 24 spatial rotations as facelet permutations.
import { FACES } from './cube.mjs';
export { FACES };
const FN = { U:[0,1,0], R:[1,0,0], F:[0,0,1], D:[0,-1,0], L:[-1,0,0], B:[0,0,-1] };
const CORNER_POS = [[1,1,1],[-1,1,1],[-1,1,-1],[1,1,-1],[1,-1,1],[-1,-1,1],[-1,-1,-1],[1,-1,-1]];
const EDGE_POS = [[1,1,0],[0,1,1],[-1,1,0],[0,1,-1],[1,-1,0],[0,-1,1],[-1,-1,0],[0,-1,-1],[1,0,1],[-1,0,1],[-1,0,-1],[1,0,-1]];
const f = (face,n)=> 9*FACES.indexOf(face)+n-1;
const CORNER_FACELET = [
  [f('U',9),f('R',1),f('F',3)],[f('U',7),f('F',1),f('L',3)],
  [f('U',1),f('L',1),f('B',3)],[f('U',3),f('B',1),f('R',3)],
  [f('D',3),f('F',9),f('R',7)],[f('D',1),f('L',9),f('F',7)],
  [f('D',7),f('B',9),f('L',7)],[f('D',9),f('R',9),f('B',7)],
];
const EDGE_FACELET = [
  [f('U',6),f('R',2)],[f('U',8),f('F',2)],[f('U',4),f('L',2)],[f('U',2),f('B',2)],
  [f('D',6),f('R',8)],[f('D',2),f('F',8)],[f('D',4),f('L',8)],[f('D',8),f('B',8)],
  [f('F',6),f('R',4)],[f('F',4),f('L',6)],[f('B',6),f('L',4)],[f('B',4),f('R',6)],
];
// facelet -> (pos, normal)
const POS = new Array(54), NOR = new Array(54);
for(let i=0;i<8;i++) for(let n=0;n<3;n++){
  const idx = CORNER_FACELET[i][n];
  POS[idx]=CORNER_POS[i];
}
// fill normals from face letter of the facelet index
for(let i=0;i<54;i++){
  const face = FACES[(i/9)|0];
  NOR[i]=FN[face];
  if(POS[i]===undefined){
    // centers and any missing: center facelets
    POS[i]=FN[face];
  }
}
// fix POS for corner/edge facelets: position is cubie position (already set for corners above)
for(let i=0;i<8;i++) for(let n=0;n<3;n++) POS[CORNER_FACELET[i][n]]=CORNER_POS[i];
for(let i=0;i<12;i++) for(let n=0;n<2;n++) POS[EDGE_FACELET[i][n]]=EDGE_POS[i];
// centers: facelet 9*f+4
for(let fi=0; fi<6; fi++) POS[9*fi+4]=FN[FACES[fi]];
const key = (p,n)=> p.join(',')+'|'+n.join(',');
const byKey = new Map();
for(let i=0;i<54;i++) byKey.set(key(POS[i],NOR[i]), i);
// 24 rotation matrices (signed permutation, det +1)
function* rotations(){
  const axes=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  for(const ax of axes){
    const permParity = (ax.join('')==='012'||ax.join('')==='120'||ax.join('')==='201') ? 1 : -1;
    for(const sx of [1,-1]) for(const sy of [1,-1]) for(const sz of [1,-1]){
      if(sx*sy*sz*permParity !== 1) continue;
      const M = [[0,0,0],[0,0,0],[0,0,0]];
      M[0][ax[0]]=sx; M[1][ax[1]]=sy; M[2][ax[2]]=sz;
      yield M;
    }
  }
}
export const ROTS=[...rotations()];
export function applyMat(M, v){ return [M[0][0]*v[0]+M[0][1]*v[1]+M[0][2]*v[2], M[1][0]*v[0]+M[1][1]*v[1]+M[1][2]*v[2], M[2][0]*v[0]+M[2][1]*v[1]+M[2][2]*v[2]]; }
// facelet permutation for rotation M: newStr[perm[i]] = oldStr[i]
export function faceletPerm(M){
  const perm = new Array(54);
  for(let i=0;i<54;i++){
    const j = byKey.get(key(applyMat(M,POS[i]), applyMat(M,NOR[i])));
    if(j===undefined) throw new Error('rotation map missing for facelet '+i);
    perm[i]=j;
  }
  return perm;
}
// face mapping: rotated face f' corresponds to original face f with M*normal(f)=normal(f')
export function faceMap(M){
  const map = new Array(6); // map[newFaceIdx] = oldFaceIdx
  for(let fi=0; fi<6; fi++){
    const n2 = applyMat(M, FN[FACES[fi]]);
    const fj = FACES.indexOf(Object.keys(FN).find(k=>FN[k].join(',')===n2.join(',')));
    map[fj]=fi;
  }
  return map;
}
export const PERMS = ROTS.map(M=>({ perm: faceletPerm(M), fmap: faceMap(M) }));
