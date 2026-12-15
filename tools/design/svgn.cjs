// usage: node svgn.cjs <file.html> <svgIndex> <out.tsx> <Name> [props|color]
const fs=require('fs');const [,,src,idx,out,name,mode]=process.argv;
let svg=fs.readFileSync(src,'utf8').match(/<svg[\s\S]*?<\/svg>/g)[+idx];
const camel=s=>s.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
svg=svg.replace(/\sclass=/g,' className=').replace(/\sstyle="([^"]*)"/g,(_,css)=>{
 const o=css.split(';').filter(Boolean).map(d=>{const [k,...v]=d.split(':');const val=v.join(':').trim();return `${camel(k.trim())}: ${/^-?\d+(\.\d+)?$/.test(val)?val:JSON.stringify(val)}`});
 return ` style={{ ${o.join(', ')} }}`}).replace(/\s(stroke-width|shape-rendering|stroke-linecap|stroke-linejoin)=/g,(m,a)=>` ${camel(a)}=`);
let head=`export default function ${name}() {`, tail='';
if(mode==='color'){ // parameterised fish: body colour + size
  svg=svg.replace(/#b7c9c9/gi,'{{COLOR}}').replace(/width="\d+" height="\d+"/,'width={w} height={w / 2}').replace(/fill="\{\{COLOR\}\}"/g,'fill={color}');
  head=`export default function ${name}({ color, w = 84 }: { color: string; w?: number }) {`;
}
if(mode==='size'){ svg=svg.replace(/width="\d+" height="\d+"/,'width={w} height={w / 2}'); head=`export default function ${name}({ w = 84 }: { w?: number }) {`; }
fs.writeFileSync(out,`// Generated from the Claude Design mockup; do not hand-edit.\n${head}\n  return (\n    ${svg}\n  )\n}\n`);
console.log(name, svg.length, svg.includes('{{')?'UNREPLACED':'ok');
