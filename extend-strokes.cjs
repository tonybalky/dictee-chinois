// npm install --prefix /tmp/ink --ignore-scripts hanzi-writer-data@2.0.1
// node extend-strokes.cjs /tmp/ink/node_modules/hanzi-writer-data
const fs=require("node:fs"),path=require("node:path");
const model=require("./handwriting/strokes.json");
const books=JSON.parse(fs.readFileSync("courses.js","utf8").split("const courses = ")[1].trim().slice(0,-1));
const words=Object.values(books).flatMap(course=>Object.values(course).flatMap(book=>
  Object.values(book).flatMap(m=>m.words.map(([z])=>z))));
const chars=new Set(words.join("").match(/\p{Script=Han}/gu));
let missing=[];
for(const z of [...chars].sort()){
 if(model.strokes[z])continue;
 const file=path.resolve(process.argv[2],z+".json");
 if(!fs.existsSync(file)){missing.push(z);continue;}
 model.strokes[z]=JSON.parse(fs.readFileSync(file)).medians;
}
model.notice=model.notice.replace("2026-12-25 (Book 1)","2026-12-28 (class, PAVC and NTNU MTC)");
console.log(Object.keys(model.strokes).length,missing);
fs.writeFileSync("handwriting/strokes.json",JSON.stringify(model));
// Five traditional variants are missing from the source set.
// Approximate their writing paths with existing component medians, in stroke order.
function part(z,x0,y0,x1,y1,limit){
 const lines=JSON.parse(fs.readFileSync(path.resolve(process.argv[2],z+".json"))).medians.slice(0,limit);
 const xs=lines.flat().map(p=>p[0]),ys=lines.flat().map(p=>p[1]);
 const scale=(v,axis,lo,hi)=>Math.round(lo+(v-Math.min(...axis))*(hi-lo)/(Math.max(...axis)-Math.min(...axis)));
 return lines.map(line=>line.map(([x,y])=>[scale(x,xs,x0,x1),scale(y,ys,y0,y1)]));
}
Object.assign(model.strokes,{
 嚐:[...part("喝",65,200,309,645,3),...part("嘗",329,-55,947,855)],
 嬤:[...part("嬷",42,0,369,789,3),...part("麼",309,-61,967,855)],
 崁:[...part("山",198,550,813,839),...part("坎",70,-51,953,540)],
 汙:[...part("汗",53,30,308,794,3),...part("于",324,-55,941,759)],
 舺:[...part("舶",30,-51,467,832,6),...part("甲",472,-57,934,736)]
});
if(!model.notice.includes("component"))model.notice+=" Approximated 嚐嬤崁汙舺 with transformed component medians.";
console.log("Total",Object.keys(model.strokes).length);
fs.writeFileSync("handwriting/strokes.json",JSON.stringify(model));
