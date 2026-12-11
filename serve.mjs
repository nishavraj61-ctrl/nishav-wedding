import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'site'); const port = +(process.env.PORT||4173);
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json'};
http.createServer((req,res)=>{
  let p = decodeURIComponent(new URL(req.url,'http://x').pathname);
  let f = path.join(root,p);
  if(!f.startsWith(root)){res.writeHead(403).end();return;}
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory()) f=path.join(f,'index.html');
  if(!fs.existsSync(f)) f = p.startsWith('/manage/') ? path.join(root,'manage/index.html') : path.join(root,'index.html');
  res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(res);
}).listen(port,'0.0.0.0',()=>{
  const ips = Object.values(os.networkInterfaces()).flat().filter(i=>i&&i.family==='IPv4'&&!i.internal).map(i=>i.address);
  console.log('\nMac/PC browser : http://localhost:'+port+'/manage/');
  for (const ip of ips) console.log('iPhone (same Wi-Fi): http://'+ip+':'+port+'/manage/   | invitation: http://'+ip+':'+port+'/');
  console.log('\nStop: Ctrl+C\n');
});
