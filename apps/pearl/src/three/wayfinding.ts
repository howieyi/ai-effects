import {Vector3,type PerspectiveCamera} from "three";
import {TOWERS,TOWER_IDS,type TowerId,type Destination} from "../data/towers";
import {ROOMS} from "./rooms";
import type { RoomSpec } from "./walk";

type Pin = {
  id:TowerId;
  room?:RoomSpec;
  overview:boolean;
  height:number;
  side:number;
  el:HTMLButtonElement;
  line:SVGPolylineElement;
  dot:SVGCircleElement;
};

export type PickLandmark = (id:TowerId, destination:"overview"|"inside"|"base", room?:RoomSpec)=>void;

const svgNS="http://www.w3.org/2000/svg";

// Keep endpoints at the projected elevation even when the label needs to move
// around another button. In particular, Jin Mao's 87F and 88F nearly coincide.
export function createWayfinding(layer:HTMLElement, pick:PickLandmark) {
  const root=document.createElement("div");
  root.className="wayfinding";
  const svg=document.createElementNS(svgNS,"svg");
  root.appendChild(svg);
  const pins:Pin[]=[];
  function add(id:TowerId,overview:boolean,side:number,room?:RoomSpec) {
    const t=TOWERS[id];
    const el=document.createElement("button");
    el.type="button";
    el.className=overview?"map-tag roof":"map-tag";
    const height=overview?t.height:room?.height??0;
    const title=overview?t.name:room?.name??"主入口";
    const badge=overview?height+" m":room?room.floor+"F":"0 m";
    const b=document.createElement("b");
    b.textContent=badge;
    const text=document.createElement("span");
    text.textContent=title;
    el.append(b,text);
    if(room){
      const alt=document.createElement("small");
      alt.textContent=height+" m";
      el.append(alt);
    }
    el.setAttribute("aria-label",overview?"查看"+title:room?"进入"+title+" "+badge:"查看"+t.name+"入口");
    el.addEventListener("click",()=>pick(id,overview?"overview":room?"inside":"base",room));
    const line=document.createElementNS(svgNS,"polyline");
    const dot=document.createElementNS(svgNS,"circle");
    dot.setAttribute("r","3.2");
    svg.append(line,dot);
    root.append(el);
    pins.push({id,overview,room,height,side,el,line,dot});
  }
  for(const id of TOWER_IDS){
    add(id,true,id==="shanghai"?-1:1);
    const levels=[...ROOMS[id]].sort((a,b)=>b.height-a.height);
    levels.forEach((floor,i)=>add(id,false,i===1?-1:1,floor));
    add(id,false,-1);
  }
  layer.append(root);
  const pos=new Vector3();
  const right=new Vector3();
  function update(cam:PerspectiveCamera,id:Destination,show:boolean,width:number,height:number) {
    root.hidden=!show||id==="pearl";
    if(root.hidden)return;
    const wide=width>=900;
    const left=wide?378:7, end=width-8;
    const bottom=(wide?height-50:height*0.53)-17;
    const overview=id==="skyline";
    right.setFromMatrixColumn(cam.matrixWorld,0).setY(0).normalize();
    const placed:{x:number;y:number;width:number}[]=[];
    for(const p of pins){
      const t=TOWERS[p.id];
      let visible=overview===p.overview&&(overview||p.id===id);
      if(visible){
        const radius=overview?0:p.room?({jinmao:18,swfc:23,shanghai:27})[p.id]:32;
        pos.set(t.x,p.height+(overview?4:p.room?0:5),t.z).addScaledVector(right,p.side*radius).project(cam);
        const ax=(pos.x+1)*width/2, ay=(1-pos.y)*height/2;
        visible=pos.z>=-1&&pos.z<=1&&ax>=left&&ax<=end&&ay>=0&&ay<=bottom+15;
        if(visible){
          p.el.hidden=false;
          const w=p.el.offsetWidth;
          let side=p.side;
          const gap=wide?42:16;
          if(side===1&&ax+gap+w>end&&ax-gap-w>=left)side=-1;
          if(side===-1&&ax-gap-w<left&&ax+gap+w<=end)side=1;
          const x=Math.min(end-w,Math.max(left,ax+(side>0?gap:-gap-w)));
          const top=x+w>width-228?76:22;
          let y=Math.min(bottom,Math.max(top,ay));
          // Try both directions before giving up a pin on a very short viewport.
          const free=(cy:number)=>cy>=top&&cy<=bottom&&!placed.some(q=>x<q.x+q.width+6&&q.x<x+w+6&&Math.abs(q.y-cy)<38);
          if(!free(y)){
            const candidate=[38,-38,76,-76,114,-114].map(d=>y+d).find(free);
            if(candidate===undefined)visible=false;
            else y=candidate;
          }
          if(visible){
            placed.push({x,y,width:w});
            const bx=side===1?x:x+w;
            p.el.style.transform=`translate3d(${x}px,${y}px,0) translateY(-50%)`;
            p.line.setAttribute("points",`${ax},${ay} ${(ax+bx)/2},${y} ${bx},${y}`);
            p.dot.setAttribute("cx",String(ax));
            p.dot.setAttribute("cy",String(ay));
          }
        }
      }
      p.el.hidden=!visible;
      p.line.style.display=p.dot.style.display=visible?"":"none";
    }
  }
  return {update,dispose:()=>root.remove()};
}
