/* Loads the "Eyes Up core" (menu + conversation parser, no screen) out of a handheld HTML file, so it can run in Node. */
const fs=require('fs'),vm=require('vm');
module.exports=function loadCore(htmlPath){
  const html=fs.readFileSync(htmlPath,'utf8');
  const start=html.indexOf('/* ===================== Eyes Up core v3');
  if(start<0)throw new Error('core not found in '+htmlPath);
  const end=html.indexOf('</script>',start);
  const ctx={console};ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(html.slice(start,end),ctx,{filename:htmlPath});
  return ctx.EUCore;
};
