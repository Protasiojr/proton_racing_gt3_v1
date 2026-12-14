const fs=require('fs');
const tokens=fs.readFileSync(__dirname+'/track-path.txt','utf8').match(/[a-zA-Z]|[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/g);
let i=0,cmd,x=0,y=0,start,curves=[];
const num=()=>Number(tokens[i++]);
while(i<tokens.length){
 if(/[a-zA-Z]/.test(tokens[i]))cmd=tokens[i++];
 const relative=cmd===cmd.toLowerCase(),c=cmd.toLowerCase();
 if(c==='z'){[x,y]=start;continue;}
 if(c==='h'){x=num()+(relative?x:0);continue;}
 if(c==='v'){y=num()+(relative?y:0);continue;}
 if(c==='m'||c==='l'){x=num()+(relative?x:0);y=num()+(relative?y:0);if(c==='m')start=[x,y];continue;}
 if(c!=='c')throw Error(cmd);
 const p=[[x,y]];
 for(let j=0;j<3;j++)p.push([num()+(relative?x:0),num()+(relative?y:0)]);
 curves.push(p);[x,y]=p[3];
}
let paths=[];
curves.forEach((p,index)=>{
 // The existing hand drawn curb follows this entire hairpin.
 // Include the original hairpin for consistent clearance.
 const a=Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]);
 const b=Math.atan2(p[3][1]-p[2][1],p[3][0]-p[2][0]);
 const turn=Math.atan2(Math.sin(b-a),Math.cos(b-a));
 if(Math.abs(turn)<0.12)return;
 const points=[];
 for(let k=0;k<=160;k++){
  const t=k/160,u=1-t;
  const q=[0,1].map(j=>u*u*u*p[0][j]+3*u*u*t*p[1][j]+3*u*t*t*p[2][j]+t*t*t*p[3][j]);
  const d=[0,1].map(j=>3*u*u*(p[1][j]-p[0][j])+6*u*t*(p[2][j]-p[1][j])+3*t*t*(p[3][j]-p[2][j]));
  const len=Math.hypot(...d),s=Math.sign(turn);
  points.push([(q[0]-s*525*d[1]/len).toFixed(3),(q[1]+s*525*d[0]/len).toFixed(3)].join(','));
 }
 const d='M '+points.join(' L ');
 paths.push(`<path id="zebra-curva-${index+1}-branco" d="${d}" style="fill:none;stroke:#ffffff;stroke-width:70;stroke-linejoin:round;stroke-linecap:butt"/><path id="zebra-curva-${index+1}-vermelho" d="${d}" style="fill:none;stroke:#ff0000;stroke-width:70;stroke-dasharray:280 280;stroke-linejoin:round;stroke-linecap:butt"/>`);
});
fs.writeFileSync(__dirname+'/curbs.xml','<g xmlns="http://www.w3.org/2000/svg" id="zebras-curvas-complementares">'+paths.join('')+'</g>');
console.log('Curvas complementadas:',paths.length);

