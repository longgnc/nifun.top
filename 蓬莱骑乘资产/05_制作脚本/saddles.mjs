import fs from "node:fs"
import {saddle} from "./src/world/saddle.js"
for(const white of [true,false]){
 const seat=saddle(white)
 const geometries=seat.children.map(({geometry:g,name,material:m})=>({name,colors:m.color.toArray(),p:[...g.attributes.position.array],faces:[...g.index.array],rough:m.roughness,metal:m.metalness}))
 fs.writeFileSync("../tmp/courtyard/"+(white?"cloud":"mystic")+"-saddle.json",JSON.stringify(geometries))
}
