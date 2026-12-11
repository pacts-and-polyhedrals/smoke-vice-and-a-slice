// A stand-in for The Smoke's game.smoke.addons (add-on API version 1, system 0.5.27-rc.14+).
export const prepareRoll=()=>({built:{formula:'test'}});
export const venueProblem=()=>null;
export const mapIdOf=s=>s.getFlag('the-smoke','mapId');
export const withActionLocks=async(keys,fn)=>fn();
export const venueCatalog=async()=>({version:1,maps:[]});
export const registered=new Map();
export const addons={
  apiVersion:1,
  stats:['mus','grt','mov','whl','aim','grf','sav','frt','btl'],
  rolls:{prepare:prepareRoll},
  venues:{problem:venueProblem,mapIdOf,catalog:venueCatalog},
  locks:{run:withActionLocks},
  interactions:{register:(id,p)=>{registered.set(id,p);return()=>registered.delete(id);},unregister:id=>registered.delete(id)}
};
