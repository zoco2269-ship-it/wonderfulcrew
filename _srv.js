const http=require('http'),fs=require('fs'),path=require('path');
const root=process.cwd();
const types={'.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.js':'text/javascript','.css':'text/css','.ico':'image/x-icon','.json':'application/json','.webp':'image/webp'};
http.createServer((req,res)=>{let u=decodeURIComponent(req.url.split('?')[0]);if(u==='/')u='/index.html';if(!path.extname(u)&&fs.existsSync(path.join(root,u+'.html')))u+='.html';let f=path.join(root,u);fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);res.end('404');return;}res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(d);});}).listen(8899,()=>console.log('SRV'));
