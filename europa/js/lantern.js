// Lanterne de l'Europa building : géométrie commune au studio (studio.html) et à
// la visite grand public (europa-3d.html). Enveloppe vitrée à bandes obliques
// (shader), plateaux, salles, structure, spots, et tranches de la lanterne
// « développée ». Les pages gèrent caméra, lumières, interactions et décor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function buildLantern({ envTex, root }) {
  const lantern = new THREE.Group(); root.add(lantern);
  const floorsGroup = new THREE.Group(), structureGroup = new THREE.Group(), ledsGroup = new THREE.Group();
  lantern.add(floorsGroup,structureGroup,ledsGroup);
  
  const H=39, N=80;
  // Profil [hauteur, demi-axe est-ouest (x), demi-axe nord-sud (z)] : grand axe nord-sud.
  // Volontairement plus élancé que le vrai bâtiment (≈ 39 × 52 m sur le plan R6), à la demande
  // du propriétaire, pour rappeler le logo du Conseil : ≈ 26 × 31 m au plus large, 39 m de haut.
  const K=1.14;
  const profile=[
    [0,6.0,7.0],[2.5,6.8,7.9],[6,8.4,9.9],[10,9.9,11.7],
    [14,10.9,12.9],[18,11.4,13.5],[22,11.2,13.2],[26,10.4,12.2],
    [30,9.4,11.0],[34,8.2,9.6],[37,7.2,8.4],[39,6.5,7.6]
  ].map(([y,a,b])=>[y,a*K,b*K]);
  function radii(y){
    for(let i=0;i<profile.length-1;i++){
      const a=profile[i],b=profile[i+1];
      if(y>=a[0] && y<=b[0]) { const t=(y-a[0])/(b[0]-a[0]); return [THREE.MathUtils.lerp(a[1],b[1],t),THREE.MathUtils.lerp(a[2],b[2],t)]; }
    }
    return profile[profile.length-1].slice(1);
  }
  function ellipsePoint(y,t,scale=1){
    const [rx,rz]=radii(y); return new THREE.Vector3(Math.cos(t)*rx*scale,y,Math.sin(t)*rz*scale);
  }
  const clipPlane=new THREE.Plane(new THREE.Vector3(-1,0,0),1000); // coupe : garde x <= constante
  const clipMats=[];   // matériaux sensibles au plan de coupe (le sol et la grille restent entiers)
  const clipped=m=>{ m.clippingPlanes=[clipPlane]; clipMats.push(m); return m; };
  const steel = clipped(new THREE.MeshStandardMaterial({color:0x65747a,metalness:.78,roughness:.34,envMap:envTex,envMapIntensity:.7}));
  const darkSteel = new THREE.MeshStandardMaterial({color:0x28383e,metalness:.7,roughness:.42});
  const glass = new THREE.MeshPhysicalMaterial({color:0x9fc0c7,metalness:.12,roughness:.16,transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false,transmission:.18,thickness:.15});
  const floorMat = clipped(new THREE.MeshStandardMaterial({color:0xd0d0c8,roughness:.72,metalness:.08,side:THREE.DoubleSide}));
  
  // Disposition des rangées de fenêtres (de bas en haut), d'après le bâtiment réel :
  // 1 bande fine · 9 bandes hautes · 1 fine · 2 hautes · 1 fine · 3 hautes · 1 fine ·
  // 2 hautes · 1 fine · reste en bandes hautes (4 ici, ajustable).
  const winRows=[];
  {
   const fine=.7, high=1.5, gap=.2;
   const groups=[[0,1],[1,9],[0,1],[1,2],[0,1],[1,3],[0,1],[1,2],[0,1],[1,4]];
   let y=.3;
   outer: for(const [type,count] of groups){
     for(let n=0;n<count;n++){
       const h=type===0?fine:high;
       if(y+h>H-.3) break outer;
       winRows.push({y0:y,y1:y+h});
       y+=h+gap;
     }
   }
  }
  
  // Enveloppe vitrée elliptique continue. Chaque fenêtre (32 au tour × rangées
  // de winRows) porte 15 bandes obliques à 45° réels. Le motif est calculé dans le
  // shader à partir des dimensions de la fenêtre en mètres (largeur d'arc et pente
  // locales) : une texture 2D en (angle, hauteur) déformait les obliques, car la
  // taille d'une fenêtre varie avec la hauteur et l'azimut.
  const WIN_COUNT=32;           // fenêtres au tour, alignées sur les 32 montants
  const NLINES=15;              // bandes obliques par fenêtre
  const WIN_MARGIN=.05;         // retrait latéral du vitrage (m) de chaque côté
  const shellUniforms={
    uRows:{value:winRows.map(r=>new THREE.Vector2(r.y0,r.y1))},
    uStripeOp:{value:1}, uGlazeOp:{value:.08}, uStripes:{value:1}, uReflect:{value:.7}, uLedGlow:{value:1},
    uBuildY:{value:1e4}, uStripeY:{value:1e4}, // construction : vitrage posé / bandes sérigraphiées jusqu'à cette hauteur
    uGlassColor:{value:new THREE.Color(0x7fa3ab)},
    uStripeColor:{value:new THREE.Color(0xf4f2ec)},
    uFrameColor:{value:new THREE.Color(0x3d4c52)}
  };
  let shellMat=null, shellGeo=null, shellMesh=null, SHELL_ROWS=0, SHELL_COLS=0;
  {
   const verts=[], inds=[], win=[];
   const rows=100, cols=128, eps=.05; SHELL_ROWS=rows; SHELL_COLS=cols;
   for(let j=0;j<=rows;j++){
     const y=H*j/rows, [rx,rz]=radii(y);
     const [rx2,rz2]=radii(Math.min(H,y+eps)), [rx1,rz1]=radii(Math.max(0,y-eps));
     const span=Math.min(H,y+eps)-Math.max(0,y-eps);
     const drx=(rx2-rx1)/span, drz=(rz2-rz1)/span;
     for(let i=0;i<=cols;i++){
       const t=i/cols*Math.PI*2, c=Math.cos(t), sn=Math.sin(t);
       verts.push(c*rx,y,sn*rz);
       const arc=Math.hypot(rx*sn,rz*c)*Math.PI*2/WIN_COUNT;   // largeur d'une fenêtre ici (m)
       const slant=Math.sqrt(1+(drx*c)**2+(drz*sn)**2);         // longueur de surface par mètre de hauteur
       win.push(i/cols,y,arc,slant);
     }
   }
   for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
     const a=j*(cols+1)+i,b=a+cols+1; inds.push(a,b,a+1,b,b+1,a+1);
   }
   const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3)); g.setAttribute('aWin',new THREE.Float32BufferAttribute(win,4)); g.setIndex(inds); g.computeVertexNormals();
   shellMat=new THREE.MeshPhysicalMaterial({
     color:0xffffff, transparent:true, opacity:1, envMap:envTex, envMapIntensity:1.5,
     roughness:.38, metalness:.05, side:THREE.DoubleSide,
     depthWrite:false, transmission:0, thickness:0,
     clippingPlanes:[clipPlane]
   });
   shellMat.onBeforeCompile=sh=>{
     Object.assign(sh.uniforms,shellUniforms);
     sh.vertexShader=sh.vertexShader
       .replace('#include <common>','#include <common>\nattribute vec4 aWin;\nvarying vec4 vWin;')
       .replace('#include <begin_vertex>','#include <begin_vertex>\nvWin=aWin;');
     sh.fragmentShader=sh.fragmentShader
       .replace('#include <common>',`#include <common>
  varying vec4 vWin;
  uniform vec2 uRows[${winRows.length}];
  uniform float uStripeOp, uGlazeOp, uStripes, uReflect, uLedGlow, uBuildY, uStripeY;
  uniform vec3 uGlassColor, uStripeColor, uFrameColor;
  const float NWIN=${WIN_COUNT}.0;
  const float NLINES=${NLINES}.0;
  const float WMARGIN=${WIN_MARGIN};`)
       .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,0.04,glassM);\n metalnessFactor=mix(metalnessFactor,0.9,glassM);')
       .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=ledEm;')
       .replace('#include <opaque_fragment>',`
   float fres=pow(1.0-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.0,1.0),3.0);
   diffuseColor.a=max(diffuseColor.a,glassM*(0.2+0.75*fres));
   diffuseColor.a=max(diffuseColor.a,ledGlow*0.5);
   #include <opaque_fragment>`)
       .replace('#include <alphamap_fragment>',`
   // three.js dessine le double-face en deux passes (BackSide inverse l'enroulement) : gl_FrontFacing seul ne suffit pas
   #ifdef FLIP_SIDED
   float winOuter=gl_FrontFacing?0.0:1.0;
   #else
   float winOuter=gl_FrontFacing?1.0:0.0;
   #endif
   float winCu=vWin.x*NWIN;
   float winCi=min(floor(winCu),NWIN-1.0);
   float winFx=winCu-winCi;
   float winW=vWin.z, winSl=vWin.w;
   float winY=vWin.y;
   int winRow=-1; float wy0=0.0, wy1=0.0;
   for(int i=0;i<${winRows.length};i++){
     if(winY>=uRows[i].x && winY<=uRows[i].y){ winRow=i; wy0=uRows[i].x; wy1=uRows[i].y; }
   }
   float lx=(winFx-0.5)*winW;
   float ly=(winY-0.5*(wy0+wy1))*winSl;
   float hw=0.5*winW-WMARGIN;
   float hh=0.5*(wy1-wy0)*winSl;
   float px=max(fwidth(winCu)*winW, fwidth(winY)*winSl)+1e-4;
   float winIn=(winRow<0)?0.0:smoothstep(-px,px,min(hw-abs(lx),hh-abs(ly)));
   int winCol=int(mod(winCi,8.0));
   float dirSign=(((winRow+winCol)&1)==0)?1.0:-1.0;
   vec4 thF=vec4(0.28,0.42,0.56,0.72);
   float thFrac=thF[(winCol+winRow*3)&3];
   float dd=(dirSign*lx+ly)*0.70710678;
   float ext=(2.0*hw+2.0*hh)*0.35355339;
   float sd=2.0*ext/NLINES;
   float q=(dd+ext)/sd;
   float lineDist=(abs(fract(q)-0.5)-0.5*thFrac)*sd;
   float pxd=px*0.7071+1e-4;
   // Construction : chaque fenêtre se pose quand uBuildY dépasse le bas de sa rangée (décalé autour du tour).
   float buildKey=(winRow>=0?wy0:winY)+winCi/NWIN*1.6;
   if(buildKey>uBuildY) discard;
   float stripe=(1.0-smoothstep(-pxd,pxd,lineDist))*uStripes*winIn*winOuter*step(buildKey,uStripeY); // pas de bandes sur la face intérieure (paroi du fond vue en transparence)
   // Spots linéaires vus de l'intérieur : 3 par bande haute, 1 par bande fine (positions = celles des tubes LED).
   float dl=abs(ly);
   if(wy1-wy0>=1.0){ float off=0.32*(wy1-wy0)*winSl; dl=min(dl,min(abs(ly-off),abs(ly+off))); }
   float ledGlow=exp(-dl*dl/(2.0*0.2*0.2))*winIn*(1.0-stripe)*uLedGlow;
   vec3 ledEm=vec3(1.0,0.72,0.38)*ledGlow*1.8;
   float glassM=winIn*(1.0-stripe)*uReflect;
   vec3 base=mix(uFrameColor,uGlassColor,winIn);
   diffuseColor.rgb=mix(base,uStripeColor,stripe);
   diffuseColor.a*=mix(uGlazeOp,uStripeOp,stripe);
  `);
   };
   const shell=new THREE.Mesh(g,shellMat); shell.name='envelope'; shell.castShadow=false; lantern.add(shell);
   shellGeo=g; shellMesh=shell;
  }
  
  // Floor plates at the approximate programme levels; elliptical rooms step in and out.
  const levels=[1.1,4.5,8,11.5,15,18.5,22,25.5,29,32.5,36];
  const floorDetails = [
    ["Socle et accueil","Niveau bas de la lanterne, zone de transition entre les espaces du bâtiment et l’atrium central.","Niveau 0 · rez-de-chaussée"],
    ["Espaces de travail","Plateau périphérique représenté de manière schématique, avec des espaces cloisonnés autour du vide central.","Niveau 1 · bureaux"],
    ["Salles de réunion","Un niveau de réunion et de circulation, organisé autour du volume intérieur de la lanterne.","Niveau 2 · réunions"],
    ["Plateau de bureaux","Espace de travail dans la partie basse de la lanterne, où le volume commence à s’évaser.","Niveau 3 · bureaux"],
    ["Espaces de conférence","Le volume s’élargit progressivement. Les plateaux gagnent en surface et en ouverture vers l’atrium.","Niveau 4 · conférence"],
    ["Salle de réunion circulaire","Cœur de la lanterne, à sa largeur maximale. Salle inspirée de celle du Conseil européen : table en anneau, moquette multicolore, pupitres en périphérie et plafond à résille blanche. Représentation interprétative.","Niveau 5 · salle du Conseil (interprétation)"],
    ["Plateau central","Niveau situé dans la partie la plus large de la lanterne, avec une relation visuelle forte à l’enveloppe vitrée.","Niveau 6 · espaces communs"],
    ["Espaces de travail","Le profil commence à se resserrer au-dessus du cœur de la lanterne.","Niveau 7 · bureaux"],
    ["Réunions et délégations","Plateau supérieur, dans la partie haute du volume elliptique.","Niveau 8 · réunions"],
    ["Partie haute","Le volume se contracte vers le sommet et laisse davantage de place à la lecture de la structure.","Niveau 9 · espaces techniques / bureaux"],
    ["Couronnement","Dernier plateau schématique, au contact de la partie supérieure de l’enveloppe.","Niveau 10 · sommet"]
  ];
  levels.forEach((y,i)=>{
   const [rx,rz]=radii(y);
   const shape=new THREE.Shape();
   shape.absellipse(0,0,rx*.94,rz*.94,0,Math.PI*2,false,0);
   const geo=new THREE.ShapeGeometry(shape,96);
   const plate=new THREE.Mesh(geo,floorMat); plate.rotation.x=-Math.PI/2; plate.position.y=y; plate.receiveShadow=true; plate.castShadow=true;
   plate.userData.floorIndex=i; plate.userData.floorY=y; plate.userData.sliceIndex=i;
   floorsGroup.add(plate);
   const rimGeo=new THREE.TorusGeometry(1,.09,8,128);
   const rim=new THREE.Mesh(rimGeo,steel); rim.scale.set(rx*.94,rz*.94,1); rim.rotation.x=Math.PI/2; rim.position.y=y+.06; rim.userData.sliceIndex=i; floorsGroup.add(rim);
   // A few conference-room partitions, kept translucent and diagrammatic.
   if([1,3,7,9].includes(i)){
     const wallMat=clipped(new THREE.MeshStandardMaterial({color:0x9da9a7,transparent:true,opacity:.23,roughness:.8,side:THREE.DoubleSide}));
     const wall=new THREE.Mesh(new THREE.CylinderGeometry(Math.min(rx,rz)*.72,Math.min(rx,rz)*.72,2.35,64,1,true),wallMat);
     wall.position.y=y+1.2; wall.userData.sliceIndex=i; floorsGroup.add(wall);
   }
  });
  
  // ---- Salles de réunion ----
  // Niveau 5 : salle circulaire inspirée de la salle du Conseil européen (table en anneau,
  // moquette en patchwork multicolore, parquet, pupitres en périphérie, plafond à résille
  // blanche avec panneaux colorés). Niveaux 1, 3, 7, 9 : salles plus simples (table ronde).
  const roomsGroup=new THREE.Group(); root.add(roomsGroup);
  const PALETTE=[0x7cc243,0xe94f8f,0xf6a21d,0x2f8fd8,0xf7e23b,0x7a56c2,0x1fb5a8,0xd8392b,0xa5d34a,0x4c6fd1].map(c=>new THREE.Color(c));
  function patchwork(r0,r1,sectors,rings,seed){
   const geos=[]; let rnd=seed; const rand=()=>{ rnd=(rnd*16807)%2147483647; return rnd/2147483647; };
   for(let a=0;a<rings;a++) for(let q=0;q<sectors;q++){
     const g=new THREE.RingGeometry(r0+(r1-r0)*a/rings,r0+(r1-r0)*(a+1)/rings,3,1,q/sectors*Math.PI*2,Math.PI*2/sectors);
     const c=PALETTE[Math.floor(rand()*PALETTE.length)].clone().offsetHSL(0,0,(rand()-.5)*.12);
     const col=new Float32Array(g.attributes.position.count*3);
     for(let i=0;i<col.length;i+=3){ col[i]=c.r; col[i+1]=c.g; col[i+2]=c.b; }
     g.setAttribute('color',new THREE.BufferAttribute(col,3)); geos.push(g);
   }
   const m=mergeGeometries(geos); m.rotateX(-Math.PI/2); return m;
  }
  const chairGeo=(()=>{
   const part=(g,x,y,z)=>{ g.translate(x,y,z); return g; };
   return mergeGeometries([
     part(new THREE.BoxGeometry(.5,.07,.5),0,.5,0),
     part(new THREE.BoxGeometry(.5,.5,.06),0,.8,-.27),
     part(new THREE.CylinderGeometry(.04,.04,.45,8),0,.27,0),
     part(new THREE.CylinderGeometry(.27,.27,.03,16),0,.03,0)
   ]);
  })();
  const chairMat=clipped(new THREE.MeshStandardMaterial({color:0x23262b,roughness:.6}));
  const woodMat=clipped(new THREE.MeshStandardMaterial({color:0xc79b62,roughness:.55}));
  const darkMat=clipped(new THREE.MeshStandardMaterial({color:0x3a3f45,roughness:.7,side:THREE.DoubleSide}));
  const whiteMat=clipped(new THREE.MeshStandardMaterial({color:0xf2f2f0,roughness:.45}));
  const dummy=new THREE.Object3D();
  function ringOf(geo,mat,n,radius,faceCenter,tangent){
   const im=new THREE.InstancedMesh(geo,mat,n);
   for(let q=0;q<n;q++){
     const a=(q+.5)/n*Math.PI*2;
     dummy.position.set(Math.cos(a)*radius,0,Math.sin(a)*radius);
     dummy.rotation.set(0,tangent?-a-Math.PI/2:Math.atan2(-Math.cos(a),-Math.sin(a)),0);
     dummy.updateMatrix(); im.setMatrixAt(q,dummy.matrix);
   }
   return im;
  }
  function newRoom(i,y){ const g=new THREE.Group(); g.position.y=y; g.userData.sliceIndex=i; g.userData.baseY=y; roomsGroup.add(g); return g; }
  function ringTable(g,rIn,rOut,h){
   const sh=new THREE.Shape(); sh.absarc(0,0,rOut,0,Math.PI*2,false);
   const hole=new THREE.Path(); hole.absarc(0,0,rIn,0,Math.PI*2,true); sh.holes.push(hole);
   const tg=new THREE.ExtrudeGeometry(sh,{depth:.07,bevelEnabled:false,curveSegments:64}); tg.rotateX(-Math.PI/2);
   const top=new THREE.Mesh(tg,woodMat); top.position.y=h; g.add(top);
   const base=new THREE.Mesh(new THREE.CylinderGeometry((rIn+rOut)/2,(rIn+rOut)/2,h,48,1,true),darkMat); base.position.y=h/2; g.add(base);
  }
  function buildCouncilRoom(i,y,R){
   const g=newRoom(i,y);
   const floor=new THREE.Mesh(new THREE.CircleGeometry(R,96).rotateX(-Math.PI/2),woodMat); floor.position.y=.04; g.add(floor);
   const carpetMat=clipped(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,side:THREE.DoubleSide}));
   const c1=new THREE.Mesh(patchwork(R*.31,R*.66,56,2,7),carpetMat); c1.position.y=.06; g.add(c1);
   const c2=new THREE.Mesh(patchwork(R*.83,R*.97,64,1,19),carpetMat); c2.position.y=.06; g.add(c2);
   ringTable(g,R*.19,R*.29,.75);
   g.add(ringOf(chairGeo,chairMat,28,R*.345,true,false).translateY(.06));       // fauteuils autour de la table
   // pupitres en bois en périphérie, avec leur siège
   const desk=ringOf(new THREE.BoxGeometry(1.1,.75,.5).translate(0,.375,0),woodMat,20,R*.74,false,true);
   g.add(desk);
   g.add(ringOf(chairGeo,chairMat,20,R*.80,true,false).translateY(.06));
   // paroi : soubassement gris, verre au-dessus, rangée de spots
   const wall=new THREE.Mesh(new THREE.CylinderGeometry(R*.985,R*.985,1,96,1,true),darkMat); wall.position.y=.5; g.add(wall);
   const glassWall=new THREE.Mesh(new THREE.CylinderGeometry(R*.985,R*.985,1.9,96,1,true),clipped(new THREE.MeshStandardMaterial({color:0x9fc0c7,transparent:true,opacity:.16,roughness:.1,metalness:.3,side:THREE.DoubleSide,depthWrite:false})));
   glassWall.position.y=1.95; g.add(glassWall);
   const spotMat=clipped(new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:2.2}));
   const spots=new THREE.InstancedMesh(new THREE.SphereGeometry(.07,8,6),spotMat,30);
   for(let q=0;q<30;q++){ const a=q/30*Math.PI*2; dummy.position.set(Math.cos(a)*R*.95,1.15,Math.sin(a)*R*.95); dummy.rotation.set(0,0,0); dummy.updateMatrix(); spots.setMatrixAt(q,dummy.matrix); }
   g.add(spots);
   // plafond : panneaux colorés + résille blanche (rayons, anneaux, grand anneau central surélevé)
   const ceilMat=clipped(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide,transparent:true,opacity:.62,depthWrite:false}));
   g.userData.ceilMat=ceilMat;
   const ceil=new THREE.Mesh(patchwork(R*.40,R*.985,48,3,3),ceilMat); ceil.position.y=2.92; g.add(ceil);
   const dome=new THREE.Mesh(patchwork(.01,R*.38,24,2,11),ceilMat); dome.position.y=3.05; g.add(dome);
   for(let q=0;q<24;q++){ const a=q/24*Math.PI*2, len=R*.585, m=new THREE.Mesh(new THREE.BoxGeometry(len,.05,.07),whiteMat);
     m.position.set(Math.cos(a)*R*.69,2.9,Math.sin(a)*R*.69); m.rotation.y=-a; g.add(m); }
   for(const [rr,tt,yy] of [[.40,.09,2.95],[.58,.045,2.9],[.78,.045,2.9],[.985,.06,2.9]]){
     const t=new THREE.Mesh(new THREE.TorusGeometry(R*rr,tt,6,96),whiteMat); t.rotation.x=Math.PI/2; t.position.y=yy; g.add(t); }
   return g;
  }
  function buildSmallRoom(i,y,R){
   const g=newRoom(i,y);
   const tbl=new THREE.Mesh(new THREE.CylinderGeometry(R*.3,R*.3,.07,48),woodMat); tbl.position.y=.78; g.add(tbl);
   const ped=new THREE.Mesh(new THREE.CylinderGeometry(.15,.2,.75,16),darkMat); ped.position.y=.4; g.add(ped);
   g.add(ringOf(chairGeo,chairMat,12,R*.45,true,false).translateY(.06));
   return g;
  }
  levels.forEach((y,i)=>{ const [rx,rz]=radii(y), m=Math.min(rx,rz);
   if(i===5) buildCouncilRoom(i,y,m*.8); else if([1,3,7,9].includes(i)) buildSmallRoom(i,y,m*.72);
  });
  
  // Steel ribs following the lantern profile.
  for(let k=0;k<32;k++){
   const t=k/32*Math.PI*2, pts=[];
   for(let j=0;j<=80;j++){ const y=H*j/80, p=ellipsePoint(y,t,1.005); pts.push(p); }
   const curve=new THREE.CatmullRomCurve3(pts);
   const rib=new THREE.Mesh(new THREE.TubeGeometry(curve,100,.075,6,false),steel);
   structureGroup.add(rib);
  }
  // Les anneaux structurels horizontaux sont générés uniquement aux bords des
  // rangées de fenêtres (voir plus bas) : la structure suit la disposition
  // réelle, aucun anneau ne traverse les bandes en plein milieu.
  // Montants horizontaux suivant la disposition des fenêtres : un anneau à chaque
  // bord de chaque bande (allège et bandes hautes), aligné sur les rangées réelles.
  {
   const ys=new Set();
   winRows.forEach(r=>{ if(r.y0>.3) ys.add(Math.round(r.y0*10)/10); if(r.y1<H-.3) ys.add(Math.round(r.y1*10)/10); });
   for(const y of [...ys].sort((a,b)=>a-b)){
     const [rx,rz]=radii(y);
     const pts=[]; for(let i=0;i<=128;i++) pts.push(ellipsePoint(y,i/128*Math.PI*2,1.012));
     structureGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),128,.05,6,false),steel));
   }
  }
  
  // Spots linéaires : 3 par vitre haute, 1 par petite fenêtre, posés derrière le vitrage et
  // interrompus à chaque montant (un segment par fenêtre) ; ils éclairent de l'intérieur.
  const ledMat=clipped(new THREE.MeshStandardMaterial({color:0xfff0d0,emissive:0xffb35a,emissiveIntensity:3,roughness:.3}));
  const ledMats=[ledMat];
  const ledYs=[];
  winRows.forEach(r=>{ const h=r.y1-r.y0, c=(r.y0+r.y1)/2; if(h<1) ledYs.push(c); else [-.32,0,.32].forEach(f=>ledYs.push(c+f*h)); });
  function ledGeometry(lo,hi,inclusiveTop){
   const geos=[];
   for(const y of ledYs){
     if(y<lo || y>hi || (y===hi && !inclusiveTop)) continue;
     for(let k=0;k<WIN_COUNT;k++){
       const pts=[]; for(let j=0;j<=6;j++) pts.push(ellipsePoint(y,(k+.1+.8*j/6)/WIN_COUNT*Math.PI*2,.985));
       geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),6,.03,4,false));
     }
   }
   const m=geos.length?mergeGeometries(geos):new THREE.BufferGeometry();
   geos.forEach(g=>g.dispose());
   return m;
  }
  ledsGroup.add(new THREE.Mesh(ledGeometry(0,H,true),ledMat));
  
  // ---- Lanterne développée ----
  // Au clic sur un plateau, la lanterne est découpée en 11 tranches (une par plateau)
  // qui s'écartent du plateau choisi. Chaque tranche réutilise la géométrie de
  // l'enveloppe, de la structure et des LED (fusionnées en un seul maillage), bornée
  // par deux plans de coupe horizontaux qui suivent son décalage.
  const cutY=[-100,...levels.slice(1).map((y,i)=>(levels[i]+y)/2),100];
  const shellMats=[shellMat];
  const ringYs=[...new Set(winRows.flatMap(r=>[r.y0,r.y1]).filter(y=>y>.3&&y<H-.3).map(y=>Math.round(y*10)/10))].sort((x,y)=>x-y);
  const slices=levels.map((_,k)=>{
   const lo=Math.max(0,cutY[k]), hi=Math.min(H,cutY[k+1]);
   const group=new THREE.Group(); group.visible=false; root.add(group);
   const pMin=new THREE.Plane(new THREE.Vector3(0,1,0),0), pMax=new THREE.Plane(new THREE.Vector3(0,-1,0),0);
   const planes=[clipPlane,pMin,pMax];
   const sm=shellMat.clone(); sm.onBeforeCompile=shellMat.onBeforeCompile; sm.clippingPlanes=planes; shellMats.push(sm);
   const st=steel.clone(); st.clippingPlanes=planes;
   const lm=ledMat.clone(); lm.clippingPlanes=planes;
   clipMats.push(st,lm); ledMats.push(lm);
   // Enveloppe : seules les rangées de maillage de la tranche (arrondies vers l'extérieur ; les plans de coupe ajustent).
   const jLo=Math.floor(lo/H*SHELL_ROWS), jHi=Math.ceil(hi/H*SHELL_ROWS), per=SHELL_COLS*6;
   const sg=new THREE.BufferGeometry();
   for(const n of ['position','normal','aWin']) sg.setAttribute(n,shellGeo.getAttribute(n));
   sg.setIndex(new THREE.BufferAttribute(shellGeo.index.array.slice(jLo*per,jHi*per),1));
   // Structure : montants verticaux limités à la tranche + anneaux qui s'y trouvent.
   const sGeos=[];
   const nr=Math.max(2,Math.ceil((hi-lo)/H*80)+1);
   for(let q=0;q<32;q++){
     const t=q/32*Math.PI*2, pts=[]; for(let j=0;j<nr;j++) pts.push(ellipsePoint(lo+(hi-lo)*j/(nr-1),t,1.005));
     sGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),Math.ceil(nr*1.25),.075,6,false));
   }
   for(const y of ringYs){ if(y<lo || (y>=hi && k<levels.length-1) || y>hi) continue;
     const pts=[]; for(let i=0;i<=128;i++) pts.push(ellipsePoint(y,i/128*Math.PI*2,1.012));
     sGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),128,.05,6,false));
   }
   const shell=new THREE.Mesh(sg,sm), struct=new THREE.Mesh(mergeGeometries(sGeos),st), led=new THREE.Mesh(ledGeometry(lo,hi,k===levels.length-1),lm);
   [shell,struct,led].forEach(m=>{ m.frustumCulled=false; });
   sGeos.forEach(g=>g.dispose());
   group.add(shell,struct,led);
   return {group,pMin,pMax,shellMat:sm,struct,led};
  });
  floorsGroup.children.forEach(c=>{ c.userData.baseY=c.position.y; });

  return {
    H, levels, floorDetails, cutY, winRows, radii, ellipsePoint,
    lantern, floorsGroup, structureGroup, ledsGroup, roomsGroup, slices,
    shellUniforms, shellMat, shellMats, shellMesh, ledMat, ledMats, steel, floorMat, clipPlane, clipMats
  };
}
