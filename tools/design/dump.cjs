const fs=require('fs'),crypto=require('crypto');
for(const f of process.argv.slice(3)){
  let s=fs.readFileSync(process.argv[2]+'/'+f+'.dc.html','utf8');
  const body=s.slice(s.indexOf('</helmet>')+9, s.indexOf('</x-dc>'));
  const out=body.replace(/<svg[\s\S]*?<\/svg>/g,(m)=>`[SVG ${crypto.createHash('md5').update(m).digest('hex').slice(0,6)} ${m.length}b]`);
  const script=(s.match(/<script type="text\/x-dc"[\s\S]*?<\/script>/)||[''])[0];
  console.log('=====',f,'\n'+out.trim().replace(/\n+/g,'\n'),'\n--script:',script.slice(0,600));
}
