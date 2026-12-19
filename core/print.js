// Tact print geometry: the page layout in millimetres (window.TACT_LAYOUT, the
// one source the preview, the STL and core/tactdoc.js all read), the mesh
// (plate, braille dots, raised blocks), the picture relief from an SVG, and
// the story page STL. Measurements: docs/stl-geometry-spec.md.
(function () {
  // Square page (standing, with its brim, it needs a 180 mm bed). Matches the square page the
  // design sketches assume; the preview mirrors this exactly.
  var PAGE_W=150, PAGE_H=150;
  // The page is printed standing on its bottom edge, which gives the roundest
  // dots. At 0.5 mm it buckled for a blind reader who printed one that way;
  // stiffness grows with the cube of the thickness, so 2 mm is 64 times stiffer.
  var BASE_H=2;
  var CORNER_R=10; // rounded page corners (mm) — soft to hold, matches the preview
  var CHAMFER=0.4; // bottom-edge chamfer (mm) — absorbs first-layer spread
  var DOT_R=0.8, DOT_TOTAL_H=0.85, CYL_H=0.35;
  // Text layout — MIRRORS the React LINE_WIDTHS profile so the print matches the
  // preview. Lines lay top-down from LINE_Y0, left-aligned at TZ_X.
  //
  // The picture sits in the TOP-RIGHT corner, the way a printed picture book
  // sets a small illustration into its text. History, so this is not undone by
  // accident:
  //  1. An L-shape wrapped six 12-cell lines (57% width) beside a bottom-right
  //     picture. A braille teacher advised avoiding short lines.
  //  2. Every line went full width with the picture in a band along the bottom.
  //     A blind reader who printed it found an "ocean" of blank plastic around a
  //     small picture, and, printing the page standing up, met no braille until
  //     a third of the print was done.
  //  3. Now: only the first four lines are shortened, to 15 cells (71%), the
  //     rest run full width, and nothing is left blank at the bottom. Printed
  //     standing up, braille is the first thing to come off the nozzle. The left
  //     margin never moves, so the reading finger always returns to the same
  //     place and the cell-3 paragraph indent stays meaningful.
  var TZ_X=10, CELL_W=6.0, LINE_H=10.0, LINE_Y0=135;
  // ILLUSTRATED pages: 4 short lines beside the picture + 9 full = 244 cells.
  // TEXT pages: 13 full lines = 268 cells.
  // The last line stops at 16 cells: its right end carries the braille page
  // number (see pageNumberCells), so pages that come off the printer as loose
  // cards can be put back in order by touch alone.
  var LINE_WIDTHS=[15,15,15,15,21,21,21,21,21,21,21,21,16];
  var LINE_WIDTHS_FULL=[21,21,21,21,21,21,21,21,21,21,21,21,16];
  // Paragraphs open in cell 3 and run over to cell 1 (standard braille format).
  var PARA_INDENT=2;
  // Dot offsets within cell indexed by dot number (1-6), from cell bottom-left
  var DOFF=[null,[0,5],[0,2.5],[0,0],[2.5,5],[2.5,2.5],[2.5,0]];
  // Braille page number: number sign then the digits (a to j, same in UEB and
  // Italian braille), right-aligned on the last line, where braille books put
  // it. Text on that line ends at cell 16, so one digit leaves three blank
  // cells between the story and the number, as braille format asks.
  var DIGIT_CELLS={'1':[1],'2':[1,2],'3':[1,4],'4':[1,4,5],'5':[1,5],'6':[1,2,4],'7':[1,2,4,5],'8':[1,2,5],'9':[2,4],'0':[2,4,5]};
  function pageNumberCells(n){
    var cells=[[3,4,5,6]];
    String(n).split('').forEach(function(d){ cells.push(DIGIT_CELLS[d]); });
    return cells;
  }
  // Where those cells go: [{line, cell, dots}], cells counted from 0.
  function pageNumberPlacement(n, widths){
    var pn=pageNumberCells(n), line=widths.length-1, last=LINE_WIDTHS_FULL[0]-1;
    return pn.map(function(dots,k){ return { line: line, cell: last-(pn.length-1)+k, dots: dots }; });
  }
  // Illustration zone, top-right, inside the 10 mm margin. Its bottom (y=104)
  // clears the dots of line 5 (top edge y=100.8) by 3.2 mm; the 15th cell of a
  // short line ends at x=97.3, 5.9 mm left of the picture.
  // ILL_ABOVE: illustration relief rises 1.0mm, 0.15mm above the 0.85mm dots,
  // so a fingertip tells picture from text by height alone, as the paper specifies.
  // ILL_PIX: relief resolution, the width of a standard 0.4 mm nozzle.
  var ILL_X=103.2, ILL_Y=104, ILL_W=36.8, ILL_H=36, ILL_ABOVE=1.0, ILL_PIX=0.4;

  // Wrap cells into lines whose max width varies per line (widths profile).
  // indent: blank cells that open the first line (a paragraph start). They are
  // not break points, so a long first word never strands them on a line alone.
  function layoutLines(cells, widths, indent) {
    widths = widths || LINE_WIDTHS;
    var lines=[],line=[],ls=-1;
    for(var k=0;k<(indent||0);k++) line.push([]);
    var cap=function(){ var i=lines.length; return widths[i<widths.length?i:widths.length-1]; };
    for(var i=0;i<cells.length;i++){
      var c=cells[i];
      if(c==='BR'){lines.push(line);line=[];ls=-1;continue;}
      line.push(c);
      if(Array.isArray(c)&&c.length===0)ls=line.length-1;
      if(line.length>=cap()){
        if(ls>0){lines.push(line.slice(0,ls));line=line.slice(ls+1);ls=-1;}
        else{lines.push(line);line=[];ls=-1;}
      }
    }
    if(line.length)lines.push(line);
    return lines;
  }

  function tri(tris,a,b,c){
    var ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2];
    var bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2];
    var nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
    var l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
    tris.push([nx/l,ny/l,nz/l,a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]]);
  }

  function box(tris,x0,y0,z0,x1,y1,z1){
    var T=tri.bind(null,tris);
    T([x0,y0,z0],[x1,y1,z0],[x1,y0,z0]);T([x0,y0,z0],[x0,y1,z0],[x1,y1,z0]); // bottom
    T([x0,y0,z1],[x1,y0,z1],[x1,y1,z1]);T([x0,y0,z1],[x1,y1,z1],[x0,y1,z1]); // top
    T([x0,y0,z0],[x1,y0,z0],[x1,y0,z1]);T([x0,y0,z0],[x1,y0,z1],[x0,y0,z1]); // front
    T([x0,y1,z0],[x1,y1,z1],[x1,y1,z0]);T([x0,y1,z0],[x0,y1,z1],[x1,y1,z1]); // back
    T([x0,y0,z0],[x0,y0,z1],[x0,y1,z1]);T([x0,y0,z0],[x0,y1,z1],[x0,y1,z0]); // left
    T([x1,y0,z0],[x1,y1,z0],[x1,y1,z1]);T([x1,y0,z0],[x1,y1,z1],[x1,y0,z1]); // right
  }

  // Counter-clockwise outline of a rounded rectangle (viewed from +z).
  function roundedRectPts(x0,y0,x1,y1,r,seg){
    r=Math.min(r,(x1-x0)/2,(y1-y0)/2);
    var pts=[], corners=[
      [x1-r,y0+r,-90,0],  // bottom-right
      [x1-r,y1-r,0,90],   // top-right
      [x0+r,y1-r,90,180], // top-left
      [x0+r,y0+r,180,270] // bottom-left
    ];
    corners.forEach(function(c){
      var a0=c[2]*Math.PI/180, a1=c[3]*Math.PI/180;
      for(var i=0;i<=seg;i++){
        var a=a0+(a1-a0)*i/seg;
        pts.push([c[0]+r*Math.cos(a), c[1]+r*Math.sin(a)]);
      }
    });
    return pts;
  }

  // Base plate as a rounded-rectangle slab: fan-triangulated top and bottom
  // faces plus a wall around the rounded perimeter. Replaces the sharp-cornered
  // box so the printed page has the soft corners shown in the preview.
  // The bottom edge is chamfered rather than square. A first layer squashed
  // against the bed spreads slightly wider than the model (elephant foot), which
  // leaves a lip that makes the page awkward to lift and unpleasant along the
  // edge. Starting the wall a fraction inside and flaring it out over the first
  // few tenths of a millimetre absorbs that spread and gives a fingertip a
  // softer edge to run along.
  function roundedSlab(tris,x0,y0,x1,y1,z0,z1,r,seg){
    var C=CHAMFER;                                   // how far the foot is inset
    var full=roundedRectPts(x0,y0,x1,y1,r,seg);
    var foot=roundedRectPts(x0+C,y0+C,x1-C,y1-C,Math.max(r-C,0.5),seg);
    var zc=z0+C;                                     // chamfer finishes here
    var cx=(x0+x1)/2, cy=(y0+y1)/2, n=full.length, T=tri.bind(null,tris);
    for(var i=0;i<n;i++){
      var p=full[i], q=full[(i+1)%n];
      var a=foot[i],  b=foot[(i+1)%n];
      T([cx,cy,z1],[p[0],p[1],z1],[q[0],q[1],z1]);        // top face (up)
      T([cx,cy,z0],[b[0],b[1],z0],[a[0],a[1],z0]);        // bottom face (down)
      T([a[0],a[1],z0],[b[0],b[1],z0],[q[0],q[1],zc]);    // chamfer, flaring out
      T([a[0],a[1],z0],[q[0],q[1],zc],[p[0],p[1],zc]);
      T([p[0],p[1],zc],[q[0],q[1],zc],[q[0],q[1],z1]);    // wall above the chamfer
      T([p[0],p[1],zc],[q[0],q[1],z1],[p[0],p[1],z1]);
    }
  }

  // Outline of a card (counter-clockwise): rounded corners, and the top-right
  // corner cut straight by `cut` mm, the mark that tells which way is up when
  // cards are shuffled.
  function cardOutlinePts(x0,y0,x1,y1,r,cut,seg){
    var pts=[], arcAt=function(cx,cy,a0,a1){
      for(var i=0;i<=seg;i++){ var a=(a0+(a1-a0)*i/seg)*Math.PI/180; pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]); }
    };
    arcAt(x1-r,y0+r,-90,0);                    // bottom-right
    pts.push([x1,y1-cut],[x1-cut,y1]);         // the cut corner
    arcAt(x0+r,y1-r,90,180);                   // top-left
    arcAt(x0+r,y0+r,180,270);                  // bottom-left
    return pts;
  }
  // A card plate: like roundedSlab (same chamfered foot), with the cut corner.
  function cardSlab(tris,x0,y0,x1,y1,z0,z1,r,cut,seg){
    var C=CHAMFER, n, T=tri.bind(null,tris);
    var full=cardOutlinePts(x0,y0,x1,y1,r,cut,seg);
    var foot=cardOutlinePts(x0+C,y0+C,x1-C,y1-C,Math.max(r-C,0.5),Math.max(cut-C*0.4142,0),seg);
    var zc=z0+C, cx=0, cy=0; n=full.length;
    full.forEach(function(p){ cx+=p[0]/n; cy+=p[1]/n; });
    for(var i=0;i<n;i++){
      var p=full[i], q=full[(i+1)%n], a=foot[i], b=foot[(i+1)%n];
      T([cx,cy,z1],[p[0],p[1],z1],[q[0],q[1],z1]);
      T([cx,cy,z0],[b[0],b[1],z0],[a[0],a[1],z0]);
      T([a[0],a[1],z0],[b[0],b[1],z0],[q[0],q[1],zc]);
      T([a[0],a[1],z0],[q[0],q[1],zc],[p[0],p[1],zc]);
      T([p[0],p[1],zc],[q[0],q[1],zc],[q[0],q[1],z1]);
      T([p[0],p[1],zc],[q[0],q[1],z1],[p[0],p[1],z1]);
    }
  }

  // ── Plates with holes (the elastic slots of a label) ──
  // Signed area: positive when the points turn counter-clockwise.
  function area2(pts){ var a=0; for(var i=0;i<pts.length;i++){ var p=pts[i],q=pts[(i+1)%pts.length]; a+=p[0]*q[1]-q[0]*p[1]; } return a/2; }
  function cross(o,a,b){ return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); }
  function segCross(a,b,c,d){   // proper crossing of segments ab and cd, shared ends excluded
    var same=function(p,q){ return Math.abs(p[0]-q[0])<1e-9&&Math.abs(p[1]-q[1])<1e-9; };
    if(same(a,c)||same(a,d)||same(b,c)||same(b,d)) return false;
    var d1=cross(c,d,a),d2=cross(c,d,b),d3=cross(a,b,c),d4=cross(a,b,d);
    return ((d1>0&&d2<0)||(d1<0&&d2>0))&&((d3>0&&d4<0)||(d3<0&&d4>0));
  }
  // Inside the triangle or on its edge: an ear with a point on its cut would
  // leave two pieces that only touch there.
  function inTri(p,a,b,c){
    return cross(a,b,p)>-1e-12&&cross(b,c,p)>-1e-12&&cross(c,a,p)>-1e-12;
  }
  function onSeg(p,a,b){        // p strictly between a and b, on their line
    var t=(p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]), l=(b[0]-a[0])*(b[0]-a[0])+(b[1]-a[1])*(b[1]-a[1]);
    return t>1e-9&&t<l-1e-9&&Math.abs(cross(a,b,p))<1e-9*Math.sqrt(l);
  }
  // Is M on the inner side of the corner at poly[i]? After a bridge the same
  // point is in the polygon twice, and only one of the two corners faces M.
  function facesIn(poly,i,M){
    var n=poly.length, A=poly[(i+n-1)%n], P=poly[i], B=poly[(i+1)%n], u=cross(A,P,M)>1e-12, v=cross(P,B,M)>1e-12;
    return cross(A,P,B)>0 ? u&&v : u||v;
  }
  // Triangles covering an outline (counter-clockwise) minus holes: each hole
  // is joined to the outline by a bridge to a vertex it can see, then the one
  // polygon is cut into ears. Returns [[a,b,c], ...] of points, counter-clockwise.
  function triangulate(outer,holes){
    var poly=outer.slice();
    if(area2(poly)<0) poly.reverse();
    var hs=(holes||[]).map(function(h){ h=h.slice(); if(area2(h)>0) h.reverse(); return h; });
    hs.sort(function(a,b){ return Math.max.apply(null,b.map(function(p){return p[0];}))-Math.max.apply(null,a.map(function(p){return p[0];})); });
    hs.forEach(function(h,hi){
      var m=0; h.forEach(function(p,i){ if(p[0]>h[m][0]) m=i; });
      var M=h[m], best=-1, bd=Infinity;
      var others=hs.slice(hi+1);
      poly.forEach(function(P,i){
        if(P[0]<M[0]-1e-9) return;
        var d=(P[0]-M[0])*(P[0]-M[0])+(P[1]-M[1])*(P[1]-M[1]);
        if(d>=bd) return;
        if(!facesIn(poly,i,M)) return;
        var blocks=function(ring){
          for(var k=0;k<ring.length;k++){ if(segCross(M,P,ring[k],ring[(k+1)%ring.length])||onSeg(ring[k],M,P)) return true; }
          return false;
        };
        if(blocks(poly)||blocks(h)||others.some(blocks)) return;
        best=i; bd=d;
      });
      var ring=h.slice(m).concat(h.slice(0,m+1));
      poly=poly.slice(0,best+1).concat(ring,[poly[best]],poly.slice(best+1));
    });
    var tris=[], idx=poly.map(function(_,i){ return i; }), guard=0;
    while(idx.length>3&&guard++<100000){
      var cut=false;
      for(var i=0;i<idx.length;i++){
        var a=poly[idx[(i+idx.length-1)%idx.length]], b=poly[idx[i]], c=poly[idx[(i+1)%idx.length]];
        if(cross(a,b,c)<=1e-12) continue;
        var ok=true;
        for(var j=0;j<idx.length&&ok;j++){
          var q=poly[idx[j]];
          if(q===a||q===b||q===c) continue;
          if((q[0]===a[0]&&q[1]===a[1])||(q[0]===b[0]&&q[1]===b[1])||(q[0]===c[0]&&q[1]===c[1])) continue;
          if(inTri(q,a,b,c)) ok=false;
        }
        if(!ok) continue;
        tris.push([a,b,c]); idx.splice(i,1); cut=true; break;
      }
      if(!cut) break;
    }
    if(idx.length===3) tris.push([poly[idx[0]],poly[idx[1]],poly[idx[2]]]);
    return tris;
  }
  // A plate from its outline (full size at the top, foot inset at the bottom,
  // with the same chamfer as every Tact plate) with straight holes through it.
  function slabWithHoles(tris,full,foot,holes,z0,z1){
    var C=CHAMFER, zc=z0+C, T=tri.bind(null,tris), n=full.length;
    triangulate(full,holes).forEach(function(t){ T([t[0][0],t[0][1],z1],[t[1][0],t[1][1],z1],[t[2][0],t[2][1],z1]); });
    triangulate(foot,holes).forEach(function(t){ T([t[0][0],t[0][1],z0],[t[2][0],t[2][1],z0],[t[1][0],t[1][1],z0]); });
    for(var i=0;i<n;i++){
      var p=full[i], q=full[(i+1)%n], a=foot[i], b=foot[(i+1)%n];
      T([a[0],a[1],z0],[b[0],b[1],z0],[q[0],q[1],zc]);
      T([a[0],a[1],z0],[q[0],q[1],zc],[p[0],p[1],zc]);
      T([p[0],p[1],zc],[q[0],q[1],zc],[q[0],q[1],z1]);
      T([p[0],p[1],zc],[q[0],q[1],z1],[p[0],p[1],z1]);
    }
    (holes||[]).forEach(function(h){
      if(area2(h)<0) h=h.slice().reverse();     // counter-clockwise; the wall faces into the hole
      for(var i=0;i<h.length;i++){
        var p=h[i], q=h[(i+1)%h.length];
        T([q[0],q[1],z0],[p[0],p[1],z0],[p[0],p[1],z1]);
        T([q[0],q[1],z0],[p[0],p[1],z1],[q[0],q[1],z1]);
      }
    });
  }
  // A slot for an elastic band: a stadium, w wide and h long, standing up.
  function slotPts(cx,cy,w,h,seg){
    var r=w/2, pts=[], top=cy+h/2-r, bot=cy-h/2+r;
    for(var i=0;i<=seg;i++){ var a=Math.PI*i/seg; pts.push([cx+r*Math.cos(a),top+r*Math.sin(a)]); }
    for(var j=0;j<=seg;j++){ var b=Math.PI+Math.PI*j/seg; pts.push([cx+r*Math.cos(b),bot+r*Math.sin(b)]); }
    return pts;
  }

  // One braille dot: a short cylinder with a domed cap, a closed solid with its
  // faces turned out. Until December 2026 the faces were turned in and the tip
  // the other way; slicers repaired it, so the printed dot is the same.
  // zBase: top of the plate it stands on (a story page is BASE_H; cards are thicker).
  function dot(tris,cx,cy,zBase){
    var T=tri.bind(null,tris),S=8,R=4,zB=zBase==null?BASE_H:zBase,zC=zB+CYL_H,hH=DOT_TOTAL_H-CYL_H;
    var cs=[],sn=[];
    for(var i=0;i<S;i++){ cs.push(Math.cos(i/S*Math.PI*2)); sn.push(Math.sin(i/S*Math.PI*2)); }
    var ring=function(k,i){             // k = 0: equator (top of the cylinder), k = R: the tip
      i%=S;
      if(k===R) return [cx,cy,zC+hH];
      var p=k/R*Math.PI/2, r=DOT_R*Math.cos(p);
      return [cx+r*cs[i],cy+r*sn[i],zC+hH*Math.sin(p)];
    };
    var foot=function(i){ i%=S; return [cx+DOT_R*cs[i],cy+DOT_R*sn[i],zB]; };
    for(var i=0;i<S;i++){
      T([cx,cy,zB],foot(i+1),foot(i));                                  // bottom, facing down
      T(foot(i),foot(i+1),ring(0,i+1)); T(foot(i),ring(0,i+1),ring(0,i)); // side
      for(var k=0;k<R-1;k++){ T(ring(k,i),ring(k,i+1),ring(k+1,i+1)); T(ring(k,i),ring(k+1,i+1),ring(k+1,i)); }
      T(ring(R-1,i),ring(R-1,i+1),ring(R,i));                           // around the tip
    }
  }

  // Turn an SVG into the relief that is actually printed: a bitmap at ILL_PIX mm
  // per pixel, drawn aspect-preserving (contain) and centred in the zone, then
  // merged into as few rectangular blocks as possible.
  //
  // ILL_PIX used to be 2 mm, which turned a 38 mm picture into a 19 x 19 grid:
  // outlines broke into gaps, eyes merged with mouths, and edges felt like
  // stairs. A blind reader who printed a page could not tell what the picture
  // was. 0.4 mm is the width of a standard nozzle, so the printer itself is now
  // the limit and the outline feels continuous.
  //
  // cb receives { blocks: [x0,y0,x1,y1, ...] in page mm (y up), mask: data URL }
  // where mask is the same bitmap, so the on-screen preview shows exactly what
  // the fingers will meet rather than the smoother vector drawing.
  //
  // zone { x, y, w, h } in mm: where the picture goes, for a card of another
  // size; the story's corner when left out. With a zone, cb receives { shapes }:
  // the smooth outlines of the drawing at that size (core/outline.js).
  function svgSize(svgText){
    var vb=/viewBox\s*=\s*"([^"]+)"/.exec(svgText);
    if(vb){ var n=vb[1].trim().split(/[\s,]+/).map(Number); if(n[2]>0&&n[3]>0) return [n[2],n[3]]; }
    return [200,200];
  }
  function reliefFromSvg(svgText,cb,zone){
    var pw=Math.round(ILL_W/ILL_PIX),ph=Math.round(ILL_H/ILL_PIX),step=zone?window.TACT.outline.STEP:ILL_PIX;
    if(zone){ pw=Math.floor(zone.w/step+1e-6); ph=Math.floor(zone.h/step+1e-6); }
    var canvas=document.createElement('canvas');
    canvas.width=pw;canvas.height=ph;
    var ctx=canvas.getContext('2d');
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,pw,ph);
    // Give the <svg> explicit pixel dimensions: with only a viewBox, some
    // browsers report a 0 or 300x150 intrinsic size and the shape is misplaced.
    // Rendered at 4x so the crop below has detail to spare.
    var sz=svgSize(svgText), SS=4;
    // Only the <svg> tag itself: a rect inside also has width/height.
    var sized=svgText.replace(/<svg\b[^>]*>/,function(tag){
      return tag.replace(/\s(width|height)="[^"]*"/g,'')
        .replace(/<svg\b/,'<svg width="'+sz[0]*SS+'" height="'+sz[1]*SS+'"');
    });
    var blobUrl=URL.createObjectURL(new Blob([sized],{type:'image/svg+xml'}));
    var img=new Image();
    img.onload=function(){
      // Crop to the drawing itself before fitting it to the zone. Shape files
      // keep generous empty margins inside their viewBox, and on a 37 mm corner
      // every millimetre of margin is a millimetre the fingers lose.
      var iw=sz[0]*SS, ih=sz[1]*SS, probe=document.createElement('canvas');
      probe.width=iw; probe.height=ih;
      var pctx=probe.getContext('2d'); pctx.drawImage(img,0,0,iw,ih);
      var pd=pctx.getImageData(0,0,iw,ih).data, x0=iw, y0=ih, x1=-1, y1=-1;
      for(var yy=0;yy<ih;yy++) for(var xx=0;xx<iw;xx++){
        if(pd[(yy*iw+xx)*4+3]>32){ if(xx<x0)x0=xx; if(xx>x1)x1=xx; if(yy<y0)y0=yy; if(yy>y1)y1=yy; }
      }
      if(x1<0){ x0=0; y0=0; x1=iw-1; y1=ih-1; }
      var cw=x1-x0+1, ch=y1-y0+1;
      var s=Math.min(pw/cw, ph/ch);
      var dw=cw*s, dh=ch*s, dx=(pw-dw)/2, dy=(ph-dh)/2;
      ctx.drawImage(probe,x0,y0,cw,ch,dx,dy,dw,dh);
      URL.revokeObjectURL(blobUrl);
      var d=ctx.getImageData(0,0,pw,ph).data, on=new Uint8Array(pw*ph);
      if(zone){
        for(var z=0;z<pw*ph;z++) on[z]=255-(d[z*4]*0.299+d[z*4+1]*0.587+d[z*4+2]*0.114);
        cb({ shapes: window.TACT.outline.trace(on,pw,ph,{ x:zone.x+(zone.w-pw*step)/2, y:zone.y+(zone.h-ph*step)/2, step:step }) });
        return;
      }
      for(var p=0;p<pw*ph;p++){
        var i=p*4, lum=d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114;
        on[p]=(d[i+3]>32&&lum<160)?1:0;
      }
      // Mask for the preview: the same drawing and threshold at about 0.07 mm
      // instead of 0.4 mm. At 0.4 mm a phone's dense screen magnified the
      // bitmap about three times and showed every step, which the print does
      // not have: a 0.4 mm nozzle cannot draw a step smaller than itself. Six
      // times finer keeps it sharp on a 3x screen even at desktop page size.
      var K=6, hw=pw*K, hh=ph*K, hi=document.createElement('canvas');
      hi.width=hw; hi.height=hh;
      var hctx=hi.getContext('2d');
      hctx.fillStyle='#ffffff'; hctx.fillRect(0,0,hw,hh);
      hctx.drawImage(probe,x0,y0,cw,ch,dx*K,dy*K,dw*K,dh*K);
      var hd=hctx.getImageData(0,0,hw,hh), hp=hd.data;
      for(var q=0;q<hw*hh;q++){
        var j=q*4, l=hp[j]*0.299+hp[j+1]*0.587+hp[j+2]*0.114;
        hp[j]=hp[j+1]=hp[j+2]=0; hp[j+3]=(l<160)?255:0;
      }
      hctx.putImageData(hd,0,0);
      cb({ blocks: mergeBlocks(on,pw,ph), mask: hi.toDataURL('image/png') });
    };
    img.onerror=function(){ URL.revokeObjectURL(blobUrl); cb({ blocks: [], shapes: [], mask: null }); };
    img.src=blobUrl;
  }
  // Runs of ink along each row become one block; identical runs in consecutive
  // rows are stacked into one taller block. A 37 mm picture is a few hundred
  // blocks instead of thousands of single-pixel pillars.
  function mergeBlocks(on,pw,ph){
    var blocks=[], open={};               // "x0,x1" -> [x0,x1,topRow,bottomRow]
    for(var py=0;py<=ph;py++){
      var runs={};
      if(py<ph){
        for(var px=0;px<pw;){
          if(!on[py*pw+px]){ px++; continue; }
          var x0=px; while(px<pw&&on[py*pw+px]) px++;
          runs[x0+','+px]=[x0,px];
        }
      }
      for(var k in open){
        if(runs[k]){ open[k][3]=py; delete runs[k]; }
        else { var o=open[k]; delete open[k];
          blocks.push(ILL_X+o[0]*ILL_PIX, ILL_Y+(ph-1-o[3])*ILL_PIX,
                      ILL_X+o[1]*ILL_PIX, ILL_Y+(ph-o[2])*ILL_PIX); }
      }
      for(var r in runs){ open[r]=[runs[r][0],runs[r][1],py,py]; }
    }
    return blocks;
  }

  // full: text-only page uses the full-width profile and draws no picture.
  // Otherwise the illustrated profile is used and illBlocks (from reliefFromSvg)
  // are raised in the top-right corner. Page 1 opens the story's paragraph, so
  // its first line starts in cell 3; later pages continue it from cell 1.
  // The file has the page standing on its bottom edge, reading side towards the
  // front of the printer, so nobody has to turn it in the slicer.
  function generateSTL(brailleCells,pageNum,slug,illBlocks,full){
    var widths = full ? LINE_WIDTHS_FULL : LINE_WIDTHS;
    var tris=[];
    roundedSlab(tris,0,0,PAGE_W,PAGE_H,0,BASE_H,CORNER_R,8);
    var lines=layoutLines(brailleCells,widths,pageNum===1?PARA_INDENT:0);
    lines.slice(0,widths.length).forEach(function(line,li){
      var cy=LINE_Y0-li*LINE_H;
      line.forEach(function(cell,ci){
        if(!cell||!cell.length)return;
        var cx=TZ_X+ci*CELL_W;
        cell.forEach(function(d){ var o=DOFF[d]; if(o)dot(tris,cx+o[0],cy+o[1]); });
      });
    });
    pageNumberPlacement(pageNum,widths).forEach(function(p){
      var cy=LINE_Y0-p.line*LINE_H, cx=TZ_X+p.cell*CELL_W;
      p.dots.forEach(function(d){ var o=DOFF[d]; dot(tris,cx+o[0],cy+o[1]); });
    });
    // Illustration relief: merged blocks at ILL_PIX resolution, flat-topped.
    if(illBlocks&&illBlocks.length){
      for(var i=0;i<illBlocks.length;i+=4){
        box(tris,illBlocks[i],illBlocks[i+1],BASE_H,
            illBlocks[i+2],illBlocks[i+3],BASE_H+ILL_ABOVE);
      }
    }
    // From lying on its back to standing, as core/tactdoc.js does for
    // cards (the zeros keep -0 out, so both write the same bytes).
    var front=BASE_H+(full?DOT_TOTAL_H:ILL_ABOVE);
    tris=tris.map(function(t){
      return [t[0]+0,0-t[2],t[1]+0, t[3],front-t[5],t[4], t[6],front-t[8],t[7], t[9],front-t[11],t[10]];
    });
    // Binary STL
    var buf=new ArrayBuffer(80+4+tris.length*50);
    var dv=new DataView(buf);
    var h='TACT braille page - thatsfaso/tact';
    for(var i=0;i<80;i++)dv.setUint8(i,h.charCodeAt(i)||0);
    dv.setUint32(80,tris.length,true);
    var off=84;
    for(var ti=0;ti<tris.length;ti++){
      var t=tris[ti];
      for(var fi=0;fi<12;fi++){dv.setFloat32(off,t[fi],true);off+=4;}
      dv.setUint16(off,0,true);off+=2;
    }
    return buf;
  }

  var TACT=window.TACT;
  // Hand a file to the reader as a download (STL, BRF, PDF).
  TACT.saveFile=function(data,name,type){
    var url=URL.createObjectURL(new Blob([data],{type:type}));
    var a=document.createElement('a');
    a.href=url; a.download=name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(url);},100);
  };

  window.TACT.generateSTL=generateSTL;

  window.TACT.reliefFromSvg=reliefFromSvg;

  // The building blocks of the mesh, for core/tactdoc.js, which lays out any
  // tactile document (story, game, card, label) with the same dots and plate.
  window.TACT.mesh={ roundedSlab:roundedSlab, roundedRectPts:roundedRectPts, cardSlab:cardSlab, cardOutlinePts:cardOutlinePts, slabWithHoles:slabWithHoles, triangulate:triangulate, slotPts:slotPts, area2:area2, tri:tri, CHAMFER:CHAMFER, dot:dot, box:box, layoutLines:layoutLines,
    pageNumberPlacement:pageNumberPlacement, ILL_ABOVE:ILL_ABOVE };

  // Even pages (pageNum 2,4,...) are text-only: full-width profile, no picture.
  // Odd pages carry the illustration from svgUrl in the top-right corner.
  window.TACT.downloadSTL=function(brailleCells,pageNum,slug,svgUrl,fullPage){
    // The page decides the profile (the last card may carry a picture even when
    // its number is even), so trust the flag and fall back to parity only if the
    // caller did not say.
    var full = (fullPage === undefined) ? (pageNum % 2 === 0) : !!fullPage;
    function finish(blocks){
      TACT.saveFile(generateSTL(brailleCells,pageNum,slug,blocks,full),
        (slug||'tact')+'_page_'+String(pageNum).padStart(2,'0')+'.stl', 'application/octet-stream');
    }
    if(svgUrl && !full){
      fetch(svgUrl)
        .then(function(r){return r.ok?r.text():Promise.reject();})
        .then(function(txt){reliefFromSvg(txt,function(r){finish(r.blocks);});})
        .catch(function(){finish([]);});
    } else {
      finish([]);
    }
  };

  // Single source of truth for page geometry (mm), shared with the on-screen
  // preview so the preview is a true-to-scale mirror of the printed page.
  window.TACT_LAYOUT = {
    PAGE_W: PAGE_W, PAGE_H: PAGE_H, BASE_H: BASE_H, CORNER_R: CORNER_R,
    TZ_X: TZ_X, CELL_W: CELL_W, LINE_H: LINE_H, LINE_Y0: LINE_Y0,
    LINE_WIDTHS: LINE_WIDTHS, LINE_WIDTHS_FULL: LINE_WIDTHS_FULL, PARA_INDENT: PARA_INDENT,
    DOFF: DOFF, DOT_R: DOT_R, DOT_TOTAL_H: DOT_TOTAL_H, pageNumberPlacement: pageNumberPlacement,
    ILL_X: ILL_X, ILL_Y: ILL_Y, ILL_W: ILL_W, ILL_H: ILL_H, ILL_PIX: ILL_PIX
  };
})();
