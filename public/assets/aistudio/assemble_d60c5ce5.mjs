import fs from 'node:fs'
const read=name=>fs.readFileSync(name,'utf8')
const files={}
for(const file of fs.readdirSync('public',{recursive:true})){
 const path='public/'+file
 if(fs.statSync(path).isFile()) files['/'+file]=fs.readFileSync(path).toString('base64')
}
fs.writeFileSync('worker/index.js',read('public/catalog.js')+'\nconst assets='+JSON.stringify(files)+';\n'+read('worker/service.js'))
