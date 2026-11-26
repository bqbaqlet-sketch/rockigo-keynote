import assert from "node:assert/strict";
import {readFile,writeFile,stat} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const root=dirname(fileURLToPath(import.meta.url));
const read=path=>readFile(resolve(root,path),"utf8");
const bytes=path=>readFile(resolve(root,path)).then(content=>content.toString("base64"));
const mime={jpg:"image/jpeg",png:"image/png"};
const inlineImages=async html=>{
  for(const path of new Set([...html.matchAll(/(?:src|href)="(assets\/[^"]+\.(jpg|png))"/g)].map(match=>match[1]))){
    html=html.replaceAll('"'+path+'"','"data:'+mime[path.split(".").pop()]+";base64,"+await bytes(path)+'"');
  }
  return html;
};
const main=await read("index.html");
const embedded=[];
for(const [id,path] of [["viewer-data","assets/model-viewer.min.js"],["model-data","assets/rocky.glb"]]){
  embedded.push('<script id="'+id+'" type="application/octet-stream">'+await bytes(path)+'</script>');
}
const license=(await read("assets/LICENSE-model-viewer.txt")).replace(/<\/script/gi,"&lt;/script");
embedded.push('<script type="text/plain" id="model-viewer-license">'+license+'</script>');
let html=main.replace(/<link rel="preload" as="image" href="assets\/home\.png">\s*/,"");
html=await inlineImages(html);
const css=await read("show.css");
html=html.replace(/<link rel="stylesheet" href="show\.css(?:\?[^"]*)?">/,()=>'<style>\n'+css+'\n</style>');
html=html.replace(/<script defer src="(?:show-script|show)\.js(?:\?[^"]*)?"><\/script>\s*/g,"");
html=html.replace(/ data-(?:src|viewer)="[^"]+"/g,"");
assert.ok(!/\b(?:src|href)="(?:assets\/|show)/.test(html),"The offline deck has external local assets");
html=html.replace("</body>",()=>embedded.join("\n")+"\n</body>");
for(const path of ["show-script.js","show.js"]){
  const text=await read(path);
  assert.ok(!/<\/script\b/i.test(text),path);
  html=html.replace("</body>",()=>'<script>\n'+text+'\n</script>\n</body>');
}
const output=resolve(process.argv[2]||resolve(root,"RockiGo-keynote.html"));
await writeFile(output,html,"utf8");
console.log("Standalone presentation "+output+" ("+((await stat(output)).size/1048576).toFixed(1)+" MiB)");
