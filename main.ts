import{mkdirSync as t,readdirSync as n,readFileSync as r,writeFileSync as e}from"node:fs";import{join as o}from"node:path";const l=-1;function f(t){
const n=t.length,r=new Int32Array(n+1);let e=0;for(let o=0;o<n;o++)r[o]=e,e+=t[o]+1;r[n]=e,e++
;const o=new Int16Array(e).fill(-1),l=new Int16Array(e).fill(-1),f=[r[n]],s=Array(21).fill(0),c=(t,n)=>{s[t+(n>>5)]|=1<<(31&n)};for(let e=0;e<n;e++){o[r[e]]=r[e],
o[r[e]+t[e]]=r[e]+t[e]+1;for(let n=0;n<t[e];n++)l[r[e]+n]=r[e]+n+1;c(0,r[e]),c(3,r[e]+t[e]);for(let n=1;n<=t[e];n++)c(6,r[e]+n);for(let n=0;n<t[e];n++)c(9,r[e]+n)}
return o[r[n]]=r[n],c(0,r[n]),c(12,r[n]),n>0&&(f.push(r[n-1]+t[n-1]),c(12,r[n-1]+t[n-1])),s[15]=s[3]<<1>>>0,s[16]=(s[4]<<1|s[3]>>>31)>>>0,s[17]=(s[5]<<1|s[4]>>>31)>>>0,{S:e,empT:o,
filT:l,acc:f,m:s}}function s(t,n,r,e,o,f){
const s=t.m,c=s[0],i=s[1],a=s[2],u=s[3],p=s[4],w=s[5],m=s[6],A=s[7],h=s[8],y=s[9],d=s[10],F=s[11],I=s[12],M=s[13],x=s[14],g=s[15],U=s[16],T=s[17];e[0]=1,e[1]=0,e[2]=0
;for(let t=0;t<r;t++){const r=n[t],o=3*t,l=e[o],f=e[o+1],s=e[o+2]
;let u=l<<1>>>0&((1!==r?g:0)|(0!==r?m:0)),p=(f<<1|l>>>31)>>>0&((1!==r?U:0)|(0!==r?A:0)),w=(s<<1|f>>>31)>>>0&((1!==r?T:0)|(0!==r?h:0));if(1!==r&&(u|=l&c,p|=f&i,w|=s&a),e[o+3]=u,
e[o+4]=p,e[o+5]=w,0===(u|p|w))return null}const v=3*r;if(0===(e[v]&I|e[v+1]&M|e[v+2]&x))return null;o[v]=I,o[v+1]=M,o[v+2]=x;for(let t=r-1;t>=0;t--){
const r=n[t],e=3*t,l=o[e+3],f=o[e+4],s=o[e+5]
;let m=(l>>>1|(1&f)<<31)>>>0&((1!==r?u:0)|(0!==r?y:0)),A=(f>>>1|(1&s)<<31)>>>0&((1!==r?p:0)|(0!==r?d:0)),h=s>>>1>>>0&((1!==r?w:0)|(0!==r?F:0));1!==r&&(m|=l&c,A|=f&i,h|=s&a),o[e]=m,
o[e+1]=A,o[e+2]=h}for(let t=0;t<r;t++){const r=n[t],s=3*t,u=e[s]&o[s],p=e[s+1]&o[s+1],w=e[s+2]&o[s+2],y=o[s+3],d=o[s+4],F=o[s+5];let I=!1,M=!1
;if(1!==r&&(I=!!((u&c|u<<1>>>0&g)&y|(p&i|(p<<1|u>>>31)>>>0&U)&d|(w&a|(w<<1|p>>>31)>>>0&T)&F)),0!==r&&(M=!!(u<<1>>>0&m&y|(p<<1|u>>>31)>>>0&A&d|(w<<1|p>>>31)>>>0&h&F)),
!I&&!M)return null;f[t]=I&&M?l:M?1:0}return f}function c(t,n,r,e,o,l,f,s){const c=t.S,i=t.empT,a=t.filT;let u=o[0];u.fill(0),u[0]=1;for(let t=0;t<n;t++){const n=o[t+1];n.fill(0)
;const l=e[t],f=r[t];for(let t=0;t<c;t++){const r=u[t];if(!r)continue;const e=i[t];e>=0&&(n[e]+=r*l);const o=a[t];o>=0&&(n[o]+=r*f)}let s=0;for(let t=0;t<c;t++)s+=n[t]
;if(s>0)for(let t=0;t<c;t++)n[t]/=s;u=n}u=l[n],u.fill(0);for(const n of t.acc)u[n]=1;for(let t=n-1;t>=0;t--){const n=l[t];n.fill(0);const o=e[t],f=r[t];for(let t=0;t<c;t++){let r=0
;const e=i[t];e>=0&&(r+=o*u[e]);const l=a[t];l>=0&&(r+=f*u[l]),n[t]=r}let s=0;for(let t=0;t<c;t++)s+=n[t];if(s>0)for(let t=0;t<c;t++)n[t]/=s;u=n}for(let t=0;t<n;t++){
const n=o[t],r=l[t+1];let e=0,u=0;for(let t=0;t<c;t++){const o=n[t];if(!o)continue;const l=a[t];l>=0&&(e+=o*r[l]);const f=i[t];f>=0&&(u+=o*r[f])}f[t]=e,s[t]=u}}
function i(t,n,r,e,o,i){const a=r.map(f),u=e.map(f),p=Math.max(t,n),w=new Uint32Array(3*(p+1)),m=new Uint32Array(3*(p+1)),A=new Int8Array(p),h=new Int8Array(p);let y=0
;const d=(r,e)=>{const o=new Uint8Array(t+n),f=[],c=t=>{o[t]||(o[t]=1,f.push(t))};if(e)for(const t of e)c(t);else for(let r=0;r<n+t;r++)c(r);for(let e=0;e<f.length;e++){
const i=f[e];o[i]=0;const p=i<n,d=p?i:i-n,F=p?t:n,I=p?d*t:d,M=p?1:t;for(let t=0;t<F;t++)A[t]=r[I+t*M];y++;const x=s(p?a[d]:u[d],A,F,w,m,h);if(null===x)return"x"
;for(let t=0;t<F;t++){if(x[t]===l)continue;const e=I+t*M;if(r[e]===l)r[e]=x[t],c(p?n+t:t);else if(r[e]!==x[t])return"x"}}for(let t=0;t<r.length;t++)if(r[t]===l)return"s";return"d"
},F=(r,e,o,f)=>{if(y>e)return null;let s=-1;for(let t=0;t<f.length;t++)if(r[f[t]]===l){s=f[t];break}if(s<0)return r;const c=s/t|0,i=s%t,a=o[s]>=.5?1:0;for(const t of[a,1-a]){
const l=r.slice();l[s]=t;const a=d(l,[c,n+i]);if("d"===a)return l;if("s"===a){const t=F(l,e,o,f);if(t)return t}if(y>e)return null}return null},I=new Int8Array(t*n).fill(l),M=d(I)
;if("s"!==M)return[I,"d"===M,y];const x=function(t,n,r,e,o){
const l=r.reduce((t,n)=>t+n.reduce((t,n)=>t+n,0),0)/(t*n),f=new Float64Array(t*n).fill(l),s=new Float64Array(t*n).fill(1-l),i=new Float64Array(t*n).fill(l),a=new Float64Array(t*n).fill(1-l),u=new Float64Array(t*n).fill(l),p=Math.max(...e.map(t=>t.S),...o.map(t=>t.S)),w=Math.max(t,n),m=[],A=[]
;for(let t=0;t<=w;t++)m.push(new Float64Array(p)),A.push(new Float64Array(p))
;const h=new Float64Array(w),y=new Float64Array(w),d=new Float64Array(w),F=new Float64Array(w),I=(n,r,e,o,l,f,s,i)=>{for(let a=0;a<r;a++){for(let n=0;n<e;n++){const r=i?n*t+a:a*t+n
;h[n]=o[r],y[n]=l[r]}c(n[a],e,h,y,m,A,d,F);for(let n=0;n<e;n++){const r=i?n*t+a:a*t+n;f[r]=d[n],s[r]=F[n]}}};for(let r=0;r<40;r++){I(e,n,t,i,a,f,s,!1),I(o,t,n,f,s,i,a,!0)
;for(let r=0;r<t*n;r++){const t=f[r]*i[r],n=s[r]*a[r];u[r]=.5*u[r]+.5*(t+n>0?t/(t+n):.5)}}return u}(t,n,r,a,u),g=new Int32Array(x.length);for(let t=0;t<g.length;t++)g[t]=t
;g.sort((t,n)=>Math.abs(x[n]-.5)-Math.abs(x[t]-.5)||t-n);const U=F(I.slice(),Math.min(y+o,i),x,g);if(U)return[U,!0,y];const T=new Int8Array(t*n).fill(l);return d(T),[T,!1,y]}
const a=process.env.MAKEFUN_INPUT_DIR||"/input",u=process.env.MAKEFUN_OUTPUT_DIR||"/output",p=n(a).sort().map(t=>{
const n=r(o(a,t,"puzzle.txt"),"utf8").trim().split("\n"),[e,l]=n[0].split(" ").map(Number),f=n.slice(1).map(t=>{const n=t.trim();return"0"===n||""===n?[]:n.split(" ").map(Number)})
;return{id:t,w:e,h:l,rc:f.slice(0,l),cc:f.slice(l,l+e),area:e*l}}).sort((t,n)=>t.area-n.area||(t.id<n.id?-1:1));let w=0;const m=new Map;for(const t of p){
const[n,r,e]=i(t.w,t.h,t.rc,t.cc,4e5,Math.max(0,6e6-w));w+=e,m.set(t.id,{sol:n,solved:r})}for(const t of p){if(m.get(t.id).solved)continue
;const[n,r,e]=i(t.w,t.h,t.rc,t.cc,4e6,Math.max(0,9e6-w));w+=e,r&&m.set(t.id,{sol:n,solved:r})}for(const{id:n,w:r,h:l}of p){const f=m.get(n).sol,s=[];for(let t=0;t<l;t++){let n=""
;for(let e=0;e<r;e++)n+=1===f[t*r+e]?"#":".";s.push(n)}t(o(u,n),{recursive:!0}),e(o(u,n,"solution.txt"),s.join("\n")+"\n")}