// Dump translations of index (i18n.js) and renovation (inline T) to JSON
const fs=require('fs'),vm=require('vm');const dir=process.argv[2];
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(dir+'/i18n.js','utf8'),ctx);
const h=fs.readFileSync(dir+'/renovation.html','utf8');const i=h.indexOf('var T=');const j=h.indexOf('var WA=',i);
const c2={};vm.createContext(c2);vm.runInContext(h.slice(i,j)+';this.T=T;',c2);
fs.writeFileSync(process.argv[3],JSON.stringify({index:ctx.window.EC_I18N.dict,reno:c2.T}));
console.log(Object.keys(ctx.window.EC_I18N.dict),Object.keys(c2.T));
