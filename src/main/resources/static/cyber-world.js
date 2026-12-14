"use strict";
window.HiddenGemCyberWorld = (() => {
    const BOUNDS = { minX: -300, maxX: 300, minZ: -344, maxZ: 256 };
    let terrainMode = "promenade";
    const hash = n => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
    const promenadeHeightAt = (x, z) => Math.max(0, Math.min(3.2, (12.8 - Math.abs(x)) * 1.1, (-z - 72) * .32, (z + 111) * .45));
    function localHeightAt(x, z) { return terrainMode === "promenade" ? promenadeHeightAt(x, z) : 0; }
    function insideOrNear(pts, x, z, r = 0) {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [a, b] = pts[j], [c, d] = pts[i], dx = c - a, dz = d - b, l = dx * dx + dz * dz;
            const t = l ? Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / l)) : 0;
            if ((x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 <= r * r) return true;
            if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) inside = !inside;
        }
        return inside;
    }
    function rounded(w, d, r) {
        r = Math.min(r, w / 2 - .01, d / 2 - .01);
        const pts = [];
        for (const [x, z, a] of [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, Math.PI / 2], [-w / 2 + r, -d / 2 + r, Math.PI], [w / 2 - r, -d / 2 + r, Math.PI * 1.5]])
            for (let i = 0; i <= 6; i++) {
                const t = a + i * Math.PI / 12;
                pts.push([x + r * Math.cos(t), z + r * Math.sin(t)]);
            }
        return pts;
    }
    function transform(b, x, z) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [b.x + x * c + z * s, b.z - x * s + z * c]; }
    function polygon(id, pts, height, kind = "building") {
        return { id, pts, height, kind, bounds: [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))] };
    }
    function circlePoly(id, x, z, r, height, kind = "prop") {
        return polygon(id, Array.from({ length: 20 }, (_, i) => [x + r * Math.cos(i * Math.PI / 10), z + r * Math.sin(i * Math.PI / 10)]), height, kind);
    }
    function createPromenade(seed = 0) {
        const buildings = [], obstacles = [], roads = [], trees = [], stalls = [];
        function building(id, side, z, w, d, h, kind, name, palette, setback = 0) {
            const b = { id, x: side * (7 + d / 2 + setback), z, w, d, height: h, kind, name, palette, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 };
            const radius = kind === "cafe" ? 2.4 : kind === "arcade" ? 1.5 : kind === "market" ? 1.1 : .7;
            b.radius = radius;
            Object.assign(b, polygon(id, rounded(w, d, radius).map(p => transform(b, ...p)), h, kind));
            buildings.push(b); obstacles.push(b);
        }
        building(1, -1, -5, 15, 12, 8.5, "cafe", "NOVA CAFE", "jade");
        building(2, 1, -8, 17, 13, 12, "arcade", "NIGHT ARCADE", "lilac", 1);
        building(3, -1, -25, 16, 15, 13, "apartments", "", "coral", 1);
        building(4, 1, -31, 17, 12, 8, "ramen", "LUNA RAMEN", "coral");
        building(5, -1, -47, 17, 14, 9, "market", "MOON MARKET", "ochre");
        building(6, 1, -51, 18, 14, 14, "apartments", "", "jade", 1);
        building(7, -1, -70, 18, 16, 22, "hotel", "SKYLINE", "lilac", 5);
        building(8, 1, -74, 15, 12, 9, "books", "MIDNIGHT BOOKS", "blue", 6);
        building(9, -1, 15, 13, 12, 13, "apartments", "", "blue", 3);
        building(10, 1, 14, 13, 13, 9, "books", "GEM POST", "ochre", 3);
        for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
            const z = -14 - i * 24, x = side * (39 + hash(seed + i + side * 7) * 4), w = 12 + hash(i + side) * 5, d = 12;
            const b = { id: 100 + (side + 1) * 10 + i, x, z, w, d, height: 12 + hash(seed + i * 19 + side) * 12, kind: i === 2 ? "hotel" : "apartments", palette: ["blue", "coral", "jade", "lilac"][(i + (side === 1 ? 1 : 0)) % 4], yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2, radius: 1, name: "" };
            Object.assign(b, polygon(b.id, rounded(w, d, 1).map(p => transform(b, ...p)), b.height, b.kind));
            buildings.push(b); obstacles.push(b);
        }
        roads.push({ pts: [[-30, 21], [-30, -108]], style: { width: 3.2 } }, { pts: [[30, 21], [30, -108]], style: { width: 3.2 } }, { pts: [[0, 23], [0, -67], [0, -104]], style: { width: 8.5 } }, { pts: [[-50, -60], [50, -60]], style: { width: 5 } }, { pts: [[-50, 6], [50, 6]], style: { width: 4 } });
        for (const [x, z] of [[-13, -91], [13, -91], [-14, -104], [14, -104], [-28, -89], [28, -89], [-6, 17], [6, 17], [-31, -36], [31, -36]]) trees.push({ pt: [x, z] });
        obstacles.push(circlePoly(501, -5.8, -91, 3.8, 1.5));
        for (const [i, t] of trees.entries()) obstacles.push(circlePoly(600 + i, ...t.pt, 1.05, 4));
        for (const [i, [x, z, w, d]] of [[-8.5, -85, 3, .8], [8.5, -85, 3, .8], [-8.5, -100, 3, .8], [8.5, -100, 3, .8], [-6.2, -9, 1.45, 1.45], [-6.2, -3, 1.45, 1.45], [7.2, -14, 1.1, 1.6], [7.2, -11.8, 1.1, 1.6], [-5.7, -67, 1.1, 1.1], [5.7, -67, 1.1, 1.1]].entries()) obstacles.push(polygon(700 + i, [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], 2.6, "prop"));
        for (const [i, x] of [-32, -20, 20, 32].entries()) for (const [j, z] of [-100, -106].entries()) { trees.push({ pt: [x, z] }); obstacles.push(circlePoly(900 + i * 2 + j, x, z, 1.05, 4)); }
        return { variant: "promenade", label: "TWILIGHT PROMENADE", credit: "Twilight Promenade · fictional district", buildings, obstacles, roads, trees, stalls, seed };
    }
    function createNightMarket(seed = 0) {
        const buildings = [], obstacles = [], roads = [], trees = [], stalls = [];
        function building(id, x, z, w, d, h, kind, name, palette, yaw = 0, radius = 1.2) {
            const b = { id, x, z, w, d, height: h, kind, name, palette, yaw, radius };
            Object.assign(b, polygon(id, rounded(w, d, radius).map(p => transform(b, ...p)), h, kind));
            buildings.push(b); obstacles.push(b);
        }
        function stall(id, x, z, w, d, palette, name) {
            stalls.push({ id, x, z, w, d, palette, name, yaw: 0 });
            obstacles.push(polygon(2000 + id, [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], 2.7, "stall"));
        }
        const shops = [
            [-13,9,13,10,7.5,"cafe","PIXEL TEA","jade","tea"],
            [12,7,12,10,9,"market","GLOW BITES","ochre","bakery"],
            [-14,-8,14,12,10,"ramen","LUNA RAMEN","coral","ramen"],
            [13,-10,12,11,13,"arcade","BYTE ARCADE","lilac","arcade"],
            [-16,-27,15,12,7.5,"market","NOVA NOODLES","ochre","ramen"],
            [16,-29,12,12,11,"books","MIDNIGHT BOOKS","blue","books"],
            [-12,-47,13,10,10,"market","MOON SPICES","coral","spices"],
            [14,-49,14,11,8,"market","NEON DUMPLINGS","jade","bakery"],
            [-18,-69,15,12,8.5,"cafe","SOLAR CAFE","blue","tea"],
            [17,-70,15,12,11,"books","STARDUST RECORDS","lilac","records"],
            [-15,-98,15,12,16,"hotel","VIOLET INN","jade","inn"],
            [13,-99,12,11,7,"market","STAR FRUIT","coral","spices"]
        ];
        shops.forEach(([x,z,w,d,h,kind,name,k,style],i)=>{
            building(i+1,x,z,w,d,h,kind,name,k,x<0?Math.PI/2:-Math.PI/2,.45);
            buildings[buildings.length-1].marketStyle=style;
        });
        for (const [i,x,z,w,d,h,k] of [[0,-37,4,12,13,10,'coral'],[1,-38,-23,14,12,13,'jade'],[2,-31,-48,13,10,8,'ochre'],[3,-38,-84,16,12,13,'blue'],[4,36,0,13,11,12,'lilac'],[5,34,-27,12,13,10,'ochre'],[6,34,-52,14,11,9,'coral'],[7,39,-90,15,13,14,'jade']]) {
            building(100+i,x,z,w,d,h,'apartments','',k,x<0?Math.PI/2:-Math.PI/2,.55);
            buildings[buildings.length-1].marketStyle='house';
        }
        const lane=[[0,23],[0,13],[1.8,2],[0,-14],[-2.2,-28],[0,-42],[1.5,-52],[0,-62],[-1.8,-73],[0,-85],[0,-108]];
        roads.push({pts:lane,style:{width:8.4,marketStone:true}});
        for(const z of [18,-19,-39,-60,-86,-111]) roads.push({pts:[[-50,z],[0,z],[50,z]],style:{width:3.8,marketStone:true}});
        for(const side of [-1,1])roads.push({pts:[[side*46,21],[side*44,-20],[side*49,-52],[side*44,-82],[side*46,-108]],style:{width:4.2,marketStone:true}});
        const marketTrees=[[-40,14],[40,14],[-45,-33],[45,-33],[-43,-104],[43,-104],[-12,-83],[12,-83],[-15,-86],[15,-87]];
        marketTrees.forEach(pt=>trees.push({pt}));trees.forEach((t,i)=>obstacles.push(circlePoly(3000+i,...t.pt,1.15,5)));
        const stallsPlan=[[-6,1,"TEA"],[7,-2,"SODA"],[-7,-18,"SNACKS"],[7,-22,"VINYL"],[-7,-33,"SPICES"],[9,-37,"LANTERNS"],[-10,-56,"BUNS"],[6,-55,"DUMPLINGS"],[-9,-69,"FLOWERS"],[8,-73,"BOOKS"],[-6,-104,"FRUIT"],[7,-107,"CAKES"]];
        stallsPlan.forEach(([x,z,n],i)=>stall(i+1,x,z,3.2,2.4,['coral','jade','ochre','lilac'][i%4],n));

        for(const [i,x,z,w,d] of [[0,-10,-78,3,3],[1,10,-81,3,3],[2,-10,-87,3,3],[3,10,-87,3,3]])obstacles.push(rect(4000+i,x,z,w,d,1.5));
        for(const x of [-7,7])obstacles.push(circlePoly(4200+x,x,22,.55,6));
        return { variant: "market", label: "NIGHT MARKET", credit: "Night Market · fictional district", buildings, obstacles, roads, trees, stalls, seed };
    }
    function rect(id,x,z,w,d,height,kind="prop") {
        return polygon(id,[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],height,kind);
    }
    function addBuilding(data,id,x,z,w,d,h,kind,name,palette,yaw=0,radius=1.1) {
        const b={id,x,z,w,d,height:h,kind,name,palette,yaw,radius};
        Object.assign(b,polygon(id,rounded(w,d,radius).map(p=>transform(b,...p)),h,kind));
        data.buildings.push(b); data.obstacles.push(b);
    }
    function createNewZone(seed,variant,label) {
        const data={variant,label,seed,buildings:[],obstacles:[],roads:[],trees:[],stalls:[],beds:[]};
        let id=1;
        const road=(a,b,width)=>data.roads.push({pts:[a,b],style:{width}});
        const building=(x,z,w,d,h,kind,name,palette,yaw=0,radius=1.1)=>addBuilding(data,id++,x,z,w,d,h,kind,name,palette,yaw,radius);
        const tree=(x,z)=>{data.trees.push({pt:[x,z]});data.obstacles.push(circlePoly(700+id++,x,z,1.05,4));};
        road([0,24],[0,-110],variant==='neon'?14:variant==='garden'?5:8);
        if(variant==='garden') {

            for(const side of [-1,1]) {
                road([side*52,24],[side*52,-110],4);
                road([0,-20],[side*52,-45],3.2);
                road([0,-100],[side*52,-80],3.2);
                for(const z of [-12,-72]) {
                    building(side*31,z,28,21,9,'conservatory',z===-12?'ORCHID HOUSE':'SEED LAB','aqua',0,2.5);
                }
                building(side*29,-111,18,12,6,'pavilion','', 'jade',0,4);
                for(const z of [11,-37,-52,-95]) for(const x of [side*15,side*46,side*65]) tree(x,z);
                for(const z of [10,-43,-94]) data.beds.push({x:side*30,z,w:36,d:12});
                for(const z of [-45,-81]) tree(side*9,z);
            }
        } else if(variant==='harbor') {

            const shop=(x,z,w,d,h,name,style,yaw)=>{building(x,z,w,d,h,'wharf',name,'coral',yaw,.65);data.buildings[data.buildings.length-1].harborStyle=style;};

            for(const side of [-1,1]) {
                road([side*88,24],[side*88,-110],5);
                for(const z of [-32,-76]) road([0,z],[side*88,z],5.5);
                road([side*21,19],[side*21,-29],4);
                road([side*23,-76],[side*23,-125],4);
                data.obstacles.push(rect(820+(side+1)/2,side*46,-54,80,26,0,'water'));
            }

            for(const [x,z,w,d,h,name,style] of [[-22,-18,14,13,9,'TIDE & TEA','cafe'],[-39,-17,13,15,12,'THE SHELL HOUSE','gable'],[-56,-19,16,12,8,'MOON BAKERY','bakery'],[-74,-17,15,15,11,'POSTCARD SHOP','gable'],[23,-19,15,12,11,'PEARL CAFE','cafe'],[42,-17,15,14,8,'LITTLE FISH','fish'],[63,-18,19,14,12,'BLUE HOUR INN','inn']]) shop(x,z,w,d,h,name,style,Math.PI);
            for(const [x,z,w,d,h,name,style] of [[-17,-89,15,14,9,'SALT & PAPER','gable'],[-38,-92,18,16,10,'MOON DOCK','boathouse'],[-62,-91,20,15,7,'SAIL WORKSHOP','boathouse'],[19,-89,17,14,10,'SEA GLASS','cafe'],[42,-91,18,15,13,'LIGHTKEEPER INN','inn']]) shop(x,z,w,d,h,name,style,0);
            shop(-52,10,19,14,11,'HARBOR POST','gable',0);shop(47,10,21,14,9,'MOON FISH MARKET','fish',0);
            building(72,-105,13,13,30,'lighthouse','', 'trim',0,6.49);
            for(const [x,z] of [[-12,-28],[12,-28],[-12,-79],[12,-79],[-78,-82],[55,-112],[-65,23],[65,23]])tree(x,z);

            for(const side of [-1,1])for(const z of [-70.5,-37.5]){
                const q=z<-54?1:-1;
                for(let x=side*12;Math.abs(x)<84;x+=side*6)data.obstacles.push(circlePoly(16000+data.obstacles.length,x,z+q*3.4,.22,1.4));
                for(const x of [side*18,side*42,side*66])data.obstacles.push(circlePoly(16000+data.obstacles.length,x,z-q*1.6,.18,7.3));
            }
            for(const x of [-5.7,5.7])for(const z of [-69,-39])data.obstacles.push(rect(16000+data.obstacles.length,x,z,.8,.8,3.5));

            data.harborScenes=[];
            for(const [x,z,type] of [[-32,-36,'cafe'],[32,-36,'cafe'],[-65,-36,'cargo'],[64,-36,'flowers'],[-24,-74,'flowers'],[24,-74,'cafe'],[-60,-74,'cargo'],[61,-74,'lookout'],[61,-106,'flowers'],[81,-105,'lookout']]){
                if(data.obstacles.some(b=>insideOrNear(b.pts,x,z,2.4)))continue;
                data.harborScenes.push({x,z,type});data.obstacles.push(rect(18000+data.harborScenes.length,x,z,3.8,2.7,3.8,'detail'));
            }
        } else if(variant==='neon') {

            const neon=(x,z,w,d,h,kind,name,palette,style,yaw=0,radius=1.1)=>{building(x,z,w,d,h,kind,name,palette,yaw,radius);data.buildings[data.buildings.length-1].neonStyle=style;};
            for(const x of [-78,-50,-22,22,50,78]) road([x,24],[x,-110],4.6);
            for(const z of [14,-14,-42,-70,-98]) road([-90,z],[90,z],4.8);
            road([0,24],[0,-110],18);
            road([-90,-56],[90,-56],7.5);
            road([-90,-84],[90,-84],7.5);
            neon(-27,4,27,24,44,'spire','AURORA GATE','lilac','crown',0,12.49);
            neon(27,4,27,24,46,'spire','SKY VEIL','blue','crown',0,12.49);
            neon(-33,-23,18,14,16,'tech','PIXEL FORUM','ink','forum',Math.PI/2,2.0);
            neon(-28,-50,24,24,58,'spire','PULSE CORE','aqua','needle',0,11.99);
            neon(28,-50,24,24,54,'spire','NOVA ARC','lilac','needle',0,11.99);
            neon(-67,-18,24,18,28,'tech','HYPER HUB','ink','screen',0,2.4);
            neon(67,-18,24,18,28,'tech','AETHER MALL','ink','screen',0,2.4);
            neon(-67,-83,30,24,50,'spire','', 'blue','halo',0,12.99);
            neon(67,-83,30,24,53,'spire','', 'aqua','halo',0,12.99);
            neon(-66,-109,24,16,18,'tech','GLOW LAB','ink','forum',0,2.2);
            neon(66,-109,24,16,18,'tech','SKYPORT','ink','forum',0,2.2);
            for(const [x,z] of [[-9,14],[9,14],[-10,-42],[10,-42],[-10,-70],[10,-70],[-9,-99],[9,-99]]) tree(x,z);
        } else {

            const styles=['ochre','jade','blue','coral','lilac'];
            if(label==='LANTERN ROW') {
                for(const side of [-1,1]) for(let i=0;i<6;i++) {
                    const z=15-i*21;
                    building(side*17,z,14,12,7+hash(seed+i)*3,'terrace','',styles[i%5],side<0?Math.PI/2:-Math.PI/2,.8);
                    building(side*47,z,14,12,8,'terrace','',styles[(i+2)%5],side<0?Math.PI/2:-Math.PI/2,.8);
                }
                for(const side of [-1,1]) road([side*32,24],[side*32,-110],3.5);
            } else if(label==='ORCHID LANE') {
                for(const side of [-1,1]) for(const z of [-10,-78]) {
                    building(side*33,z-16,38,10,12,'terrace','', 'jade',0,1.2);
                    building(side*52,z,26,11,13,'terrace','', 'lilac',Math.PI/2,1.2);
                    building(side*33,z+16,38,10,10,'terrace','', 'coral',0,1.2);
                    data.beds.push({x:side*32,z,w:24,d:18});
                    tree(side*32,z);
                }
                for(const side of [-1,1]) road([side*14,24],[side*14,-110],3.5);
            } else if(label==='PAPER STREET') {
                for(const side of [-1,1]) for(let i=0;i<5;i++) {
                    const z=12-i*27, x=side*(20+5*Math.sin(i*1.7));
                    building(x,z,17,12,7+hash(seed+i)*3,'terrace','',styles[i%5],side*.25,.6);
                    building(side*52,z-7,18,15,8,'terrace','',styles[(i+1)%5],-side*.25,.6);
                }
                for(const side of [-1,1]) road([side*36,24],[side*36,-110],4);
            } else {
                for(const side of [-1,1]) for(let i=0;i<5;i++) {
                    const a=-1.05+i*.52, x=side*(39+22*Math.cos(a)),z=-47+54*Math.sin(a);
                    building(x,z,18,16,13+hash(seed+i)*5,'apartments','',styles[(i+3)%5],side*a,.9);
                }
                for(const side of [-1,1]) {
                    road([0,5],[side*28,-44],3.5);road([side*28,-44],[0,-100],3.5);
                    data.beds.push({x:side*26,z:-48,w:26,d:29});tree(side*26,-48);
                }
            }
            for(const side of [-1,1]) for(const z of [23,-24,-101]) tree(side*8,z);
        }
        return data;
    }

    function planDetails(data) {
        data.details=[];
        if(data.variant==='market'||data.variant==='harbor') return; // deliberately composed scenes instead
        const specs={harbor:['cargo','dockseat','cargo','dockseat'],garden:['botanical','gardenSeat','botanical','gardenSeat'],neon:['terminal','signal','terminal','signal'],market:['display','marketSeat'],promenade:['cafeSeat','gardenSeat'],residential:['courtyard','cycle','courtyard','mail']};
        const types=specs[data.variant]||specs.residential;
        const dist=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);};
        function place(type,x,z) {
            const [w,d]=({cargo:[5,3],dockseat:[5,3],botanical:[5,4],gardenSeat:[4,3],terminal:[3,3],signal:[3,3],display:[3,2.4],marketSeat:[4,3],cafeSeat:[4,3],courtyard:[5,4],cycle:[4,2],mail:[2,2]})[type];

            if(Math.abs(x)<11 || Math.abs(x)>92 || z>20 || z<-126)return false;
            const r=Math.hypot(w,d)/2+.8;
            if(data.obstacles.some(b=>insideOrNear(b.pts,x,z,r)))return false;
            if(data.roads.some(r0=>r0.pts.slice(1).some((b,i)=>dist(x,z,r0.pts[i],b)<r0.style.width/2+r+.55)))return false;
            const o=rect(20000+data.details.length,x,z,w,d,type==='signal'?5:(type==='marketSeat'||type==='cafeSeat'?3.6:3),'detail');
            data.details.push({type,x,z,w,d});data.obstacles.push(o);return true;
        }

        const candidates=[];
        for(const x of [-14,14,-25,25,-43,43,-59,59,-76,76])for(const z of [13,-79,-33,-102,-10,-56,-123])candidates.push([x,z]);
        if(data.variant==='harbor') for(const z of [-35,-74])for(const x of [-72,-48,-23,23,48,72])candidates.unshift([x,z]);
        let n=0;
        const bandCounts=new Map(), limit=data.variant==='market'?14:20;
        for(const cap of [2,3,5]) for(const [x,z] of candidates) {
            if(n>=limit)break;
            const band=Math.floor((z+144)/24);
            if((bandCounts.get(band)||0)>=cap)continue;
            if(place(types[n%types.length],x,z)){n++;bandCounts.set(band,(bandCounts.get(band)||0)+1);}
        }
    }
    const ZONES=[
        [-1,-1,'residential','LANTERN ROW'],[0,-1,'garden','SKY GARDENS'],[1,-1,'residential','ORCHID LANE'],
        [-1,0,'market','NIGHT MARKET'],[0,0,'promenade','TWILIGHT PROMENADE'],[1,0,'neon','NEON QUARTER'],
        [-1,1,'residential','PAPER STREET'],[0,1,'harbor','MOON HARBOR'],[1,1,'residential','VIOLET COURT']
    ];
    function createCity() {
        const chunks=[],buildings=[],obstacles=[],roads=[];
        for(const [col,row,variant,label] of ZONES) {
            const seed=(row+2)*1237+(col+2)*71;
            const data=variant==='promenade'?createPromenade(seed):variant==='market'?createNightMarket(seed):createNewZone(seed,variant,label);
            data.label=label;data.variant=variant;data.col=col;data.row=row;

            for(const [a,b,width] of [[[-100,30],[100,30],8],[[0,-144],[0,-108],8],[[0,21],[0,56],8],[[-86,-108],[-86,30],4],[[86,-108],[86,30],4]])
                data.roads.push({pts:[a,b],style:{width}});

            let id=400;
            if(variant==='promenade'||variant==='market') for(const side of [-1,1]) for(const z of [-96,-66,-35,-5]) {
                const k=['jade','coral','lilac','blue','ochre'][Math.floor(hash(seed+id)*5)];
                addBuilding(data,id++,side*70,z,14+hash(seed+id)*4,15,10+hash(id*71+seed)*12,'apartments','',k,side<0?Math.PI/2:-Math.PI/2,.9);
            }
            for(const x of [-86,86]) for(const z of [-112,-82,-52,-22,8,38]) data.obstacles.push(circlePoly(10000+data.obstacles.length,x+(x<0?3:-3),z,.55,4));
            for(let x=-93;x<=93;x+=15) for(const z of [25,35]) data.obstacles.push(circlePoly(10000+data.obstacles.length,x,z,.30,4));
            if(variant==='harbor') for(const x of [-5.7,5.7]) data.obstacles.push(rect(13000+data.obstacles.length,x,-54,.25,30,1.4));
            if(variant==='neon') {
                for(const [z,w] of [[14,12],[-18,15],[-56,18],[-84,21]]) for(const x of [-w,w]) data.obstacles.push(circlePoly(14000+data.obstacles.length,x,z,.34,8.5));
                for(const x of [-18,18]) for(const z of [8,-28,-64,-96]) data.obstacles.push(circlePoly(14000+data.obstacles.length,x,z,.65,14.6));
                for(const x of [-10.2,10.2]) for(const z of [10,-18,-46,-74,-102]) data.obstacles.push(circlePoly(14000+data.obstacles.length,x,z,.35,6.6));
            }
            if(variant==='garden') for(const z of [0,-32,-64,-96]) for(const x of [-4.5,4.5]) data.obstacles.push(circlePoly(12000+data.obstacles.length,x,z,.2,5.3));
            if(variant==='market') for(const x of [-6.6,6.6]) data.obstacles.push(circlePoly(10000+data.obstacles.length,x,-58,.7,5));
            if(variant!=='market'&&variant!=='promenade') for(const x of [-6.4,6.4]) data.obstacles.push(circlePoly(10000+data.obstacles.length,x,22,.3,5));
            planDetails(data);
            const dx=col*200,dz=row*200;
            const chunk={id:`${col},${row}`,col,row,dx,dz,label,variant,data,bounds:[dx-100,dz-144,dx+100,dz+56]};
            chunks.push(chunk);
            function shift(b) {
                return {...b,id:chunk.id+':'+b.id,pts:b.pts.map(([x,z])=>[x+dx,z+dz]),bounds:[b.bounds[0]+dx,b.bounds[1]+dz,b.bounds[2]+dx,b.bounds[3]+dz]};
            }
            buildings.push(...data.buildings.map(shift));obstacles.push(...data.obstacles.map(shift));
            roads.push(...data.roads.map(r=>({...r,pts:r.pts.map(([x,z])=>[x+dx,z+dz])})));
        }

        const bins=new Map(),cell=16;
        for(const b of obstacles) for(let x=Math.floor(b.bounds[0]/cell);x<=Math.floor(b.bounds[2]/cell);x++) for(let z=Math.floor(b.bounds[1]/cell);z<=Math.floor(b.bounds[3]/cell);z++) {
            const key=x+','+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(b);
        }
        const near=(x,z,r=1)=>{const a=new Set();for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++)for(const b of bins.get(i+','+j)||[])a.add(b);return [...a];};
        return {chunks,buildings,obstacles,roads,near};
    }
    function zoneAt(city,x,z) {
        const col=Math.max(-1,Math.min(1,Math.floor((x+100)/200))),row=Math.max(-1,Math.min(1,Math.floor((z+144)/200)));
        return city.chunks.find(c=>c.col===col&&c.row===row);
    }
    function heightAt(x,z) { return promenadeHeightAt(x,z); }
    function gemPosition(id) {
        const key=String(id),n=/^\d+$/.test(key)?Number(key):[...key].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,0);
        const slots=[[0,-85],[-200,-85],[0,-285],[200,-85],[0,115],[-200,115],[200,-285],[-200,-285],[200,115],[0,12],[-200,-15],[200,-15]];
        const p=slots[((n-1)%slots.length+slots.length)%slots.length];
        const layer=Math.floor(n/slots.length)%5;
        return [p[0]+(layer===0?0:(layer%2?1:-1)*Math.ceil(layer/2)*.65),p[1]+layer*2.2];
    }
    function createMaterials(T, theme = {}, quality = {}, merge = null) {
        const gradient = new T.DataTexture(new Uint8Array([62,115,188,255].flatMap(v=>[v,v,v,255])),4,1,T.RGBAFormat);
        gradient.minFilter = gradient.magFilter = T.NearestFilter;
        gradient.generateMipmaps = false;
        gradient.needsUpdate = true;
        const toon = color => new T.MeshToonMaterial({ color, gradientMap: gradient });
        const glow = (color, gain = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(gain) });
        const neon = (color, gain = theme.neonGain ?? 2) => {
            const material = glow(color,gain);
            material.userData.cyberGlow = true;
            return material;
        };
        const m = { jade: toon(0x357879), lilac: toon(0x686190), coral: toon(0x9a5c70), ochre: toon(0xa18573), blue: toon(0x506d91),
            ink: toon(0x282543), roof: toon(0x464664), trim: toon(0xc2acac), rose: toon(0xac4c7f), aqua: toon(0x2a5c70), glass: toon(0x25394f),
            pavement: toon(0x626678), plaza: toon(0x858098), soil: toon(0x423e59),
            leaf: toon(0x366368), leaf2: toon(0x588184), leaf3: toon(0x849487), wood: toon(0x805a65),
            amber: neon(theme.gold ?? 0xffc073,1.35), pink: neon(theme.pink ?? 0xff59b0), cyan: neon(theme.cyan ?? 0x54f5ec), white: neon(0xffe6d3,1.4), water: toon(0x447e9c),
            line: toon(0xc6b4a1), far: toon(0x413755), wire: new T.LineBasicMaterial({ color: 0x322641 }) };
        function radial(color, opacity) {
            const cv = document.createElement("canvas"); cv.width = cv.height = 128;
            const ctx = cv.getContext("2d"), g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
            g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(.35, `rgba(${color},.55)`); g.addColorStop(1, `rgba(${color},0)`);
            ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
            const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace;
            return new T.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
        }
        m.shadow = radial("18,12,35", .35);
        m.pool = radial("255,171,105", .56);
        m.pinkPool = radial("255,73,170", .44);
        m.cyanPool = radial("61,239,242", .46);
        m.curb = toon(0x8c8393);
        m.roadJoint = toon(0x383a52);
        m.lamp = neon(0xffbb78,2.4);
        m.glassGold = neon(0xffbc75,1.62);
        m.glassRose = neon(0xff83a8,1.30);
        m.glassIce = neon(0xa2e1ff,1.40);
        m.glassFlicker = m.glassGold.clone();
        const flicker = [[m.glassFlicker,1.42,19.7]];
        const geometry = new Map(), time = { value: 0 };
        const shadows = quality.shadows ?? true;
        Object.defineProperty(m,"visual",{
            value:{ quality,time,shadows,merge,geometry,flicker,neon }
        });
        m.road = new T.MeshStandardMaterial({ color: 0x434761, roughness: .37, metalness: .19 });
        m.road.onBeforeCompile = shader => {
            shader.vertexShader = "varying vec3 surface;\n"+shader.vertexShader.replace(
                "#include <worldpos_vertex>", `
                vec4 worldSurface=vec4(transformed,1.);
                #ifdef USE_INSTANCING
                    worldSurface=instanceMatrix*worldSurface;
                #endif
                surface=(modelMatrix*worldSurface).xyz;
                #include <worldpos_vertex>`);
            shader.fragmentShader = "varying vec3 surface;\n" + shader.fragmentShader.replace(
                "#include <color_fragment>", `
                #include <color_fragment>
                vec2 p=surface.xz;
                float coarse=fract(sin(dot(floor(p*16.),vec2(12.9898,78.233)))*43758.5453);
                float ripple=sin(p.x*.62+sin(p.y*1.1)*.79)*cos(p.y*.35);
                diffuseColor.rgb*=.78+coarse*.22+ripple*.10;
                `).replace("#include <opaque_fragment>", `
                vec3 ray=normalize(cameraPosition-surface);
                float grazing=pow(1.-clamp(ray.y,0.,1.),3.);
                outgoingLight+=mix(vec3(.032,.025,.089),vec3(.11,.046,.078),ripple*.5+.5)
                              *grazing*(.5+.5*coarse)*smoothstep(.0,.85,abs(normal.y)+.4);
                #include <opaque_fragment>`);
        };
        function streetDecal(color, opacity, reflection) {
            return new T.ShaderMaterial({
                transparent:true, depthWrite:false, fog:true,
                blending:reflection?T.AdditiveBlending:T.NormalBlending,
                uniforms:{ ...T.UniformsUtils.clone(T.UniformsLib.fog), tint:{value:new T.Color(color)},
                    opacity:{value:opacity}, time, reflective:{value:Number(reflection)}, motion:{value:Number(quality.extra)} },
                vertexShader:`
                    varying vec2 coord;
                    varying vec3 worldPoint;
                    #include <fog_pars_vertex>
                    void main() {
                        coord=uv;
                        vec4 p=vec4(position,1.);
                        #ifdef USE_INSTANCING
                            p=instanceMatrix*p;
                        #endif
                        worldPoint=(modelMatrix*p).xyz;
                        vec4 mvPosition=modelViewMatrix*p;
                        gl_Position=projectionMatrix*mvPosition;
                        #include <fog_vertex>
                    }
                `,
                fragmentShader:`
                    uniform vec3 tint;
                    uniform float opacity,time,reflective,motion;
                    varying vec2 coord;
                    varying vec3 worldPoint;
                    #include <fog_pars_fragment>
                    void main() {
                        vec2 p=(coord-.5)*2.;
                        float r=length(p)+.14*sin(p.x*11.+p.y*4.)+.06*cos(p.y*15.);
                        vec2 w=worldPoint.xz;
                        float facing=1.-clamp(normalize(cameraPosition-worldPoint).y,0.,1.);
                        float ripple=sin((w.x*.54+w.y*.84)*16.+sin(w.y*4.4)*1.7-time*1.7*motion);
                        float flecks=fract(sin(dot(floor(w*18.),vec2(18.47,47.51)))*45134.33);
                        float shape=1.-smoothstep(.69,.98,r);
                        vec3 puddle=tint*(.48+.38*facing+.07*ripple);
                        float bands=.14+.46*smoothstep(-.4,.9,ripple)+.24*flecks;
                        vec3 col=mix(puddle,tint*(.49+.51*facing),reflective);
                        float a=shape*mix(.83,bands,reflective);
                        gl_FragColor=vec4(col,opacity*a);
                        #include <tonemapping_fragment>
                        #include <colorspace_fragment>
                        #include <fog_fragment>
                    }
                `
            });
        }
        m.puddle = streetDecal(0x55567f,.72,false);
        m.reflectGold = streetDecal(0xffab71,.23,true);
        m.reflectPink = streetDecal(theme.pink ?? 0xff59b0,.23,true);
        m.reflectCyan = streetDecal(theme.cyan ?? 0x54f5ec,.23,true);
        const paper = document.createElement("canvas"); paper.width = paper.height = 128;
        const pc = paper.getContext("2d"); pc.fillStyle = "#eeeeee"; pc.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 1400; i++) {
            const v = 215 + Math.floor(hash(i * 37 + 4) * 38); pc.fillStyle = `rgb(${v},${v},${v})`;
            pc.fillRect(hash(i * 19) * 128, hash(i * 41) * 128, 1 + hash(i + 9) * 2, 1 + hash(i + 7) * 4);
        }
        const painted = new T.CanvasTexture(paper); painted.colorSpace = T.SRGBColorSpace; painted.wrapS = painted.wrapT = T.RepeatWrapping; painted.repeat.set(.30, .30);
        for (const key of ["jade", "lilac", "coral", "ochre", "blue", "roof"]) m[key].map = painted;
        m.deepWater=toon(0x326a88); m.waterLine=glow(0x99d5d9); m.sand=toon(0xbb9a82); m.gardenGround=toon(0x457568); m.flower=toon(0xde8fa7); m.flower2=toon(0xffcc92); m.towerGlass=toon(0x273c61); m.towerMetal=toon(0x7787aa); m.conservatory=toon(0x427e89); m.rail=toon(0x686078);
        m.copper=toon(0xb87959);m.ceramic=toon(0xdac6a2);m.fruit=toon(0xed9560);m.berry=toon(0xbd527d);m.fabric=toon(0x9d769e);m.darkWood=toon(0x735163);m.screen=neon(0x6bbbc7,1.75);m.screenDim=toon(0x36536c);

        function paintedSurface(key, colors, pattern, repeatX, repeatY) {
            const cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d');
            c.fillStyle=colors[0];c.fillRect(0,0,256,256);
            if(pattern==='stone'||pattern==='brick'||pattern==='tile') {
                const w=pattern==='stone'?64:pattern==='brick'?64:32, h=pattern==='stone'?48:pattern==='brick'?24:32;
                for(let j=-1;j<256/h+1;j++)for(let i=-1;i<256/w+1;i++) {
                    const x=i*w+(j%2)*w/2,y=j*h;
                    c.fillStyle=colors[1+Math.floor(hash(i*83+j*59+19)*(colors.length-1))];
                    c.fillRect(x+2,y+2,w-4,h-4);c.fillStyle='rgba(255,235,205,.18)';c.fillRect(x+3,y+3,w-6,2);
                    c.fillStyle='rgba(35,24,45,.20)';c.fillRect(x+3,y+h-5,w-6,2);
                    if(pattern==='tile'){c.strokeStyle='rgba(30,26,45,.27)';c.beginPath();c.arc(x+w/2,y+8,w*.42,0,Math.PI);c.stroke();}
                }
            } else if(pattern==='wood') for(let x=0;x<256;x+=32){c.fillStyle=colors[1+Math.floor(hash(x+11)*(colors.length-1))];c.fillRect(x+1,0,30,256);for(let j=0;j<12;j++){c.fillStyle='rgba(30,20,30,.13)';c.fillRect(x+3+hash(j*17+x)*24,hash(j*31+x)*256,1,18+hash(j*91+x)*90);}}
            else {for(let j=0;j<80;j++){c.fillStyle=colors[1+Math.floor(hash(j+1)*(colors.length-1))];c.globalAlpha=.18;c.fillRect(hash(j*31)*256,hash(j*47)*256,10+hash(j*29)*55,2+hash(j*13)*20);}c.globalAlpha=1;}
            for(let j=0;j<1800;j++){c.fillStyle=j%2?'rgba(255,245,225,.09)':'rgba(36,26,46,.08)';c.fillRect(hash(j*71)*256,hash(j*97)*256,1+hash(j*3)*3,1+hash(j*17)*3);}
            const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(repeatX,repeatY);m[key]=toon(0xffffff);m[key].map=tx;
        }
        paintedSurface('marketStone',['#6e5967','#bca294','#a98c86','#d0b2a1','#91818b'],'stone',1,1);
        paintedSurface('marketBrick',['#79505b','#bc8271','#cd9480','#a76d69','#d2a18c'],'brick',.23,.23);
        paintedSurface('marketPlaster',['#dbc8a7','#e8d4af','#c4a688','#f0debf'],'plaster',.18,.18);
        paintedSurface('marketTeal',['#659a8c','#83b2a0','#4c7e77','#97b8a2'],'plaster',.18,.18);
        paintedSurface('marketWood',['#523c46','#936b55','#ac8265','#765644'],'wood',.25,.25);
        paintedSurface('marketRoof',['#382e49','#57506d','#766279','#4b405b'],'tile',.25,.25);
        paintedSurface('marketRedRoof',['#614050','#9e5e66','#b57c71','#7b4e60'],'tile',.25,.25);
        m.marketGold=toon(0xd5a36b);m.marketRed=toon(0x9a3e52);m.marketCream=toon(0xf0d4ad);m.marketDark=toon(0x322c40);m.marketLeaf=toon(0x4d786b);m.marketBlossom=toon(0xe4a1ac);m.marketWarm=neon(0xffc28c,1.55);
        paintedSurface('harborStone',['#807b84','#c1b6a8','#aeb1b0','#d3c4b0','#a4a4ab'],'stone',1,1);
        paintedSurface('harborDeck',['#6e5360','#a87c66','#b98d73','#917064'],'wood',1,1);
        paintedSurface('harborCream',['#c6b79f','#e8d8ba','#f3e5c7','#cfc0a7'],'plaster',.18,.18);
        paintedSurface('harborRose',['#a8777d','#d5a5a1','#bd898b','#e6b9ab'],'plaster',.18,.18);
        paintedSurface('harborMint',['#6a9c91','#92bdb0','#b1c9b1','#739f9a'],'plaster',.18,.18);
        paintedSurface('harborBlue',['#628498','#91b3c2','#7694ad','#a4bac4'],'plaster',.18,.18);
        paintedSurface('harborRoof',['#45536a','#62728a','#748097','#515d75'],'tile',.25,.25);
        paintedSurface('harborTile',['#855865','#ad6d72','#c98e80','#956470'],'tile',.25,.25);
        m.harborInk=toon(0x394659);m.harborBrass=toon(0xc9a475);m.harborWarm=neon(0xffd9a1,1.47);m.harborGlass=toon(0x365568);
        m.harborFoam=glow(0x9bc7ca);m.harborGoldRipple=glow(0xd8af8a);m.harborRoseRipple=glow(0x9e8aaa);m.harborBlueRipple=glow(0x5c95a6);
        const waterCanvas=document.createElement('canvas');waterCanvas.width=1024;waterCanvas.height=512;
        const wc=waterCanvas.getContext('2d'),wash=wc.createLinearGradient(0,0,0,512);
        wash.addColorStop(0,'#426b83');wash.addColorStop(.25,'#366782');wash.addColorStop(.6,'#426d86');wash.addColorStop(1,'#335c78');wc.fillStyle=wash;wc.fillRect(0,0,1024,512);
        for(let i=0;i<1800;i++){
            const x=hash(i*79+19)*1024,y=hash(i*43+4)*512,w=3+hash(i*23+10)*60;
            wc.fillStyle=i%6===0?'rgba(181,218,213,.34)':i%3===0?'rgba(23,52,80,.22)':'rgba(119,168,184,.17)';
            wc.fillRect(x,y,w,1+hash(i*41)*2);
        }
        const waterTex=new T.CanvasTexture(waterCanvas);waterTex.colorSpace=T.SRGBColorSpace;
        m.harborWater=new T.MeshBasicMaterial({map:waterTex,toneMapped:false});
        m.outline = new T.LineBasicMaterial({ color: 0x49364e, transparent: true, opacity: .44 });
        return m;
    }
    function buildDistrict(T, data, m, assetLibrary = null) {
        terrainMode=data.variant;
        const group = new T.Group(), batches = new Map(), isMarket = data.variant === "market", isPromenade=data.variant === "promenade";
        const {quality,geometry,merge,neon,flicker} = m.visual;
        const vents = group.userData.cyberVents = [];
        const assets=assetLibrary?.createBatch();
        const importedStalls=new Set();
        const detailModels={botanical:"botanical",cafeSeat:"cafe",marketSeat:"cafe",cargo:"cargo",terminal:"terminal",signal:"terminal",courtyard:"courtyard"};
        function add(k, shape, x, y, z, w, h, d, yaw = 0) { const key = k + "|" + shape; if (!batches.has(key)) batches.set(key, { k, shape, items: [] }); batches.get(key).items.push({ x, y, z, w, h, d, yaw }); }
        const box = (k, x, y, z, w, h, d, a = 0) => add(k, "box", x, y, z, w, h, d, a);
        const cyl = (k, x, y, z, w, h) => add(k, "cylinder", x, y, z, w, h, w);
        const orb = (k, x, y, z, w, h, d) => add(k, "sphere", x, y, z, w, h, d);
        const flat = (k, x, y, z, w, d, a = 0) => add(k, "flat", x, y, z, w, 1, d, a);
        function mesh(geo, k, x, y, z, a = 0) {
            const obj = new T.Mesh(geo, m[k]); obj.position.set(x, y, z); obj.rotation.y = a; obj.castShadow = m.visual.shadows && !m[k].userData.cyberGlow; obj.receiveShadow = m.visual.shadows;
            if (quality.extra && ["jade", "lilac", "coral", "ochre", "blue", "roof", "ink"].includes(k)) obj.add(new T.LineSegments(new T.EdgesGeometry(geo, 35), m.outline));
            group.add(obj); return obj;
        }
        function horizontalRing(radius,tube,k,x,y,z) {
            const geo=new T.TorusGeometry(radius,tube,10,48);geo.rotateX(-Math.PI/2);return mesh(geo,k,x,y,z);
        }
        function extrude(b, k, w, d, h, y, r, ox = 0, oz = 0) {
            const shape = new T.Shape(); rounded(w, d, r).forEach(([x, z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)); shape.closePath();
            const g = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-Math.PI / 2);
            const [x, z] = transform(b, ox, oz); mesh(g, k, x, y, z, b.yaw);
        }
        function pitched(b, k, w, d, y, rise, curve = false, ox = 0, oz = 0) {
            const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, .22);
            if (curve) { s.quadraticCurveTo(-w * .26, .35, 0, rise); s.quadraticCurveTo(w * .26, .35, w / 2, .22); }
            else { s.lineTo(0, rise); s.lineTo(w / 2, .22); }
            s.lineTo(w / 2, 0); s.closePath();
            const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 12 }); g.translate(0, 0, -d / 2);
            const [x, z] = transform(b, ox, oz); mesh(g, k, x, y, z, b.yaw);
        }
        function sign(text, color) {
            const key = "sign:" + text + color; if (m[key]) return key;
            const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128; const ctx = cv.getContext("2d");
            ctx.fillStyle="#101329"; ctx.fillRect(0,0,512,128);
            ctx.strokeStyle=color; ctx.lineWidth=3;
            ctx.strokeRect(11,11,490,106);
            ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font="750 45px system-ui,sans-serif";
            ctx.shadowColor=color; ctx.shadowBlur=14; ctx.fillStyle=color; ctx.fillText(text,256,64,447);
            ctx.shadowBlur=0; ctx.fillStyle="#fff6f1"; ctx.globalAlpha=.72; ctx.fillText(text,256,64,447);
            const texture = new T.CanvasTexture(cv); texture.colorSpace = T.SRGBColorSpace;
            m[key] = neon(0xffffff,2.25); m[key].map=texture;
            ctx.globalAlpha=1;
            const phase=Array.from(text).reduce((sum,c)=>sum+c.charCodeAt(0),0);
            if (quality.extra && phase%4===0) flicker.push([m[key],2.25,8+phase*.11]);
            return key;
        }
        function marketSign(text,sub,style) {
            const key='market-sign:'+text;if(m[key])return key;
            const cv=document.createElement('canvas');cv.width=512;cv.height=160;const c=cv.getContext('2d');
            const palettes={tea:['#244e4c','#f8dbad'],ramen:['#7c293e','#ffddaa'],bakery:['#6d453f','#ffd9a3'],books:['#30394d','#ead7ab'],arcade:['#28213f','#f4a8f4'],records:['#3b2c52','#b8e4e0'],spices:['#623c44','#ffcf81'],inn:['#314d48','#ffdbb0']};
            const [bg,fg]=palettes[style]||palettes.tea;c.fillStyle=bg;c.fillRect(0,0,512,160);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(7,7,498,146);c.strokeRect(13,13,486,134);
            c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='bold 41px Georgia';c.fillText(text,275,67,410);c.font='18px sans-serif';c.fillText(sub,275,116,410);
            c.beginPath();c.arc(48,76,23,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(32,77);c.lineTo(64,77);c.lineTo(48,92);c.closePath();c.fill();
            const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;
            m[key]=neon(0xffffff,1.60);m[key].map=tx;
            const phase=Array.from(text).reduce((sum,c)=>sum+c.charCodeAt(0),0);
            if (quality.extra && phase%5===0) flicker.push([m[key],1.60,5+phase*.09]);
            return key;
        }
        box(data.variant==='garden'?"gardenGround":data.variant==='harbor'?"harborCream":"soil", 0, -.17, -44, 200, .14, 200);
        const streetSegments = data.roads.flatMap(r => r.pts.slice(1).map((b,i)=>{
            const a=r.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
            return {a,dx,dz,l,r,yaw:Math.atan2(dx,dz),x:(a[0]+b[0])/2,z:(a[1]+b[1])/2};
        })).filter(segment=>segment.l>.01);
        for (const segment of streetSegments) {
            const {a,dx,dz,l,r,yaw,x,z}=segment;
            if(data.variant==='harbor'){
                box('harborInk',x,.04,z,r.style.width+1.6,.12,l+.1,yaw);
                const n=Math.ceil(l/3.5),cols=Math.ceil(r.style.width/3.5),tw=r.style.width/cols,tl=l/n;
                for(let j=0;j<n;j++)for(let i=0;i<cols;i++){const u=(i+.5-cols/2)*tw,v=(j+.5-n/2)*tl;box('harborStone',x+u*Math.cos(yaw)+v*Math.sin(yaw),.115+(Math.abs(dx)>Math.abs(dz)?.006:0),z-u*Math.sin(yaw)+v*Math.cos(yaw),tw+.03,.045,tl+.03,yaw);}
                continue;
            }
            if(isMarket&&r.style.marketStone){
                box('marketDark',x,.04,z,r.style.width+2,.13,l+.12,yaw);
                const n=Math.ceil(l/2.5),cols=Math.ceil(r.style.width/2.5),tw=r.style.width/cols,tl=l/n;
                for(let j=0;j<n;j++)for(let i=0;i<cols;i++){
                    const u=(i+.5-cols/2)*tw,v=(j+.5-n/2)*tl;
                    box('marketStone',x+u*Math.cos(yaw)+v*Math.sin(yaw),.118+((Math.abs(dx)>Math.abs(dz))?.006:0),z-u*Math.sin(yaw)+v*Math.cos(yaw),tw+.025,.045,tl+.025,yaw);
                }continue;
            }
            const width=r.style.width, sideW=isMarket?1.12:1.75;
            const c=Math.cos(yaw), sn=Math.sin(yaw);
            const street=(u,v)=>[x+c*u+sn*v,z-sn*u+c*v];
            box("road",x,.014,z,width,.09,l,yaw);
            const cuts=[];
            for (const other of streetSegments) {
                if (other===segment) continue;
                const denominator=dx*other.dz-dz*other.dx;
                const angle=Math.abs(denominator)/(l*other.l);
                if (angle<.22) continue;
                const ax=other.a[0]-a[0],az=other.a[1]-a[1];
                const at=(ax*other.dz-az*other.dx)/denominator;
                const along=(ax*dz-az*dx)/denominator;
                if (along<-.03 || along>1.03 || at<-.07 || at>1.07) continue;
                const offset=(at-.5)*l, clearance=(other.r.style.width*.5+.32)/angle;
                cuts.push([offset-clearance,offset+clearance]);
            }
            cuts.sort((a,b)=>a[0]-b[0]);
            let begin=-l/2;
            const banks=[];
            for (const [left,right] of cuts) {
                if (left>begin) banks.push([begin,Math.min(l/2,left)]);
                begin=Math.max(begin,right);
            }
            if (begin<l/2) banks.push([begin,l/2]);
            for (const [start,end] of banks) {
                const span=end-start, middle=(start+end)*.5;
                if (span<.20) continue;
                for (const side of [-1,1]) {
                    const [sx,sz]=street(side*(width+sideW)/2,middle);
                    box("pavement",sx,.043,sz,sideW,.126,span,yaw);
                    const [cx,cz]=street(side*(width/2+.065),middle);
                    box("curb",cx,.043,cz,.13,.177,span,yaw);
                    for (let v=Math.ceil((start+.3)/5)*5;v<end-.3;v+=5) {
                        const [jx,jz]=street(side*(width+sideW)/2,v);
                        box("roadJoint",jx,.107,jz,sideW,.009,.038,yaw);
                    }
                    if (width>=6) {
                        const [lx,lz]=street(side*(width/2-.35),middle);
                        box("line",lx,.061,lz,.075,.009,span,yaw);
                    }
                }
                if (width>=6 && z!==30) for (let v=Math.ceil((start+2.3)/10)*10;v<end-2.3;v+=10) {
                    const [mx,mz]=street(0,v);
                    box("line",mx,.062,mz,.12,.011,4.0,yaw);
                }
            }
            for (let v=6-l/2;v<l/2-3;v+=13) {
                const seed=Math.floor((x+z+v)*127+data.seed);
                const [px,pz]=street((hash(seed)-.5)*width*.61,v);
                flat("puddle",px,.071,pz,.70+hash(seed+7)*1.18,2+hash(seed+2)*3.1,yaw+(hash(seed+1)-.5)*.8);
            }
        }
        if (isMarket) {

            for(const [cx,cz,w,d] of [[0,-32,23,14],[0,-85,24,18]]){
                box('marketDark',cx,.065,cz,w+.6,.14,d+.6);
                for(let x=cx-w/2+1.25;x<cx+w/2;x+=2.5)for(let z=cz-d/2+1.25;z<cz+d/2;z+=2.5)box('marketStone',x,.15,z,2.51,.045,2.51);
                for(let i=0;i<32;i++){const a=i*Math.PI/16;box('marketGold',cx+Math.cos(a)*3.4,.185,cz+Math.sin(a)*3.4,.30,.02,.48,-a);}
            }
            for(const s of data.stalls){box('marketStone',s.x,.07,s.z,s.w+1,.14,s.d+1);for(let i=-1;i<=1;i++)box('marketGold',s.x+(s.x<0?1:-1)*2,.15,s.z+i*.65,.18,.025,.18);}
        } else if (isPromenade) {
            for (let z = 20; z >= -67; z -= 2.2) for (const side of [-1, 1]) { box("line", side * 4.75, .065, z, .13, .025, 1.85); if (Math.round(z) % 4 === 0) box("line", side * 5.7, .065, z, 1.45, .025, .08); }
            box("plaza", 0, .015, -88, 36, .12, 37);
            for (let z = -70; z >= -105; z -= 3) for (let x = -15; x <= 15; x += 3) box("pavement", x, .087, z, 2.85, .018, 2.85);
            for (const z of [-60, 6]) for (let i = -3; i <= 3; i++) box("line", i * 1.05, .09, z, .53, .025, 2.4);
            const relief = [], colors = [], stone = new T.Color(0xb3a0b7), border = new T.Color(0x897b98);
            function vertex(x, z) { relief.push(x, .105 + localHeightAt(x, z), z); const tint = Math.abs(x) > 10.1 ? border : stone; const shade = .91 + .09 * hash(Math.floor(x / 2) * 113 + Math.floor(z / 2) * 37); colors.push(tint.r * shade, tint.g * shade, tint.b * shade); }
            for (let x = -13; x < 13 - .001; x += .4) { const xx = Math.min(x + .4, 13); for (let z = -111; z < -72 - .001; z += .4) { const zz = Math.min(z + .4, -72); vertex(x, z); vertex(x, zz); vertex(xx, zz); vertex(x, z); vertex(xx, zz); vertex(xx, z); } }
            const terrainGeo = new T.BufferGeometry(); terrainGeo.setAttribute("position", new T.Float32BufferAttribute(relief, 3)); terrainGeo.setAttribute("color", new T.Float32BufferAttribute(colors, 3)); terrainGeo.computeVertexNormals();
            if (!m.terrace) m.terrace = new T.MeshToonMaterial({ vertexColors: true, gradientMap: m.plaza.gradientMap });
            const terrace = new T.Mesh(terrainGeo, m.terrace); terrace.receiveShadow = true; group.add(terrace);
            for (let z = -74; z >= -103; z -= 1.4) for (const x of [-4.7, 4.7]) box("trim", x, localHeightAt(x, z) + .15, z, .14, .035, .42);
            for (const side of [-1, 1]) {
                box("leaf", side * 25, .025, -103, 17, .10, 12); box("pavement", side * 25, .095, -103, 16, .10, 2.4);
                for (let z = -105; z <= 21; z += 4) box("line", side * 30, .08, z, 2.7, .025, .10);
            }
        }
        for(const x of [-86,86]) for(const z of [-112,-82,-52,-22,8,38]) {
            const tx=x+(x<0?3:-3);
            cyl("wood",tx,1.3,z,.28,2.6);
            orb("leaf",tx,3.2,z,3.4,3.5,3.4);
            orb("leaf2",tx-.7,4.0,z+.3,2.2,2.1,2.2);
        }
        for(let x=-93;x<=93;x+=15) {
            for (const z of [25,35]) {
                const side=z<30?1:-1;
                cyl("ink",x,2.09,z,.19,4.18);
                cyl("towerMetal",x,.23,z,.41,.42);
                box("ink",x,4.12,z+side*.52,.17,.13,1.2);
                box("ink",x,4.06,z+side*1.02,.52,.21,.65);
                box("lamp",x,3.94,z+side*1.02,.43,.075,.53);
                flat("pool",x,.129,z+side*1.36,8.3,9.3);
                flat("reflectGold",x,.131,z+side*3.1,1.9,6.6);
            }
            box("line",x,.09,30,5,.025,.13);
        }

        for (const x of [-5.7,5.7]) for (let i=-3;i<=3;i++) {
            box("line",x,.083,30+i*.93,2.15,.016,.40);
        }

        for(const bed of data.beds||[]) {
            box("gardenGround",bed.x,.035,bed.z,bed.w,.13,bed.d);
            for(const side of [-1,1]) {box('trim',bed.x,.105,bed.z+side*(bed.d/2-.2),bed.w,.075,.36);box('trim',bed.x+side*(bed.w/2-.2),.105,bed.z,.36,.075,bed.d);}
            for(let i=0;i<12;i++){const a=hash(data.seed+i*91+Math.floor(bed.x))* (bed.w-4)-bed.w/2+2,c=hash(data.seed+i*37+Math.floor(bed.z))*(bed.d-4)-bed.d/2+2;orb(i%3?'flower':'flower2',bed.x+a,.20,bed.z+c,.34,.22,.34);}
            for(let x=bed.x-bed.w/2+2;x<bed.x+bed.w/2-1;x+=3.8) {
                for(const z of [bed.z-bed.d/2+1.5,bed.z+bed.d/2-1.5]) {
                    orb("leaf2",x,.45,z,1.8,.85,1.35);
                    for(let j=0;j<3;j++) orb(j%2?"flower":"flower2",x-.5+j*.5,.92,z,.42,.42,.42);
                }
            }
        }
        if(data.variant==='garden') {

            for(const side of [-1,1]) {
                for(const z of [-40,-94]) {
                    for(let i=0;i<24;i++) {
                        const a=i*Math.PI*2/24, b=a+Math.PI*2/24;
                        const x=side*30+14*Math.cos(a), zz=z+8*Math.sin(a), xx=side*30+14*Math.cos(b), z2=z+8*Math.sin(b);
                        box("pavement",(x+xx)/2,.115,(zz+z2)/2,2.2,.09,Math.hypot(xx-x,z2-zz)+.2,Math.atan2(xx-x,z2-zz));
                    }
                }
            }

            for(const z of [0,-32,-64,-96]) {
                for(const x of [-4.5,4.5]) cyl("leaf",x,2.65,z,.25,5.3);
                mesh(new T.TorusGeometry(4.5,.20,8,36,Math.PI),"leaf",0,5.2,z);
                for(let i=0;i<9;i++){const a=i*Math.PI/8;orb(i%2?"flower":"leaf2",4.5*Math.cos(a),5.2+4.5*Math.sin(a),z,.9,.9,.9);}
            }
        }
        if(data.variant==='harbor') {

            for(const side of [-1,1]) {
                flat('harborWater',side*46,.22,-54,80,26);
                for(const z of [-70.5,-37.5]) {
                    const q=z<-54?1:-1;
                    box('harborStone',side*46,.06,z,80,.19,7);
                    box('harborDeck',side*46,.13,z+q*2.7,80,.19,2.6);
                    box('harborInk',side*46,.20,z+q*3.4,80,.42,.42);
                    for(let x=side*9;Math.abs(x)<85;x+=side*2.0){box('darkWood',x,.24,z+q*2.7,.05,.016,2.55);}
                    for(let x=side*12;Math.abs(x)<84;x+=side*6){
                        cyl('harborInk',x,.67,z+q*3.4,.28,1.3);cyl('harborBrass',x,1.31,z+q*3.4,.43,.13);
                        // low mooring posts only; decorative lines are at the water's edge.
                    }
                    for(const x of [side*18,side*42,side*66]){
                        cyl('harborInk',x,3.65,z-q*1.6,.19,7.3);cyl('harborBrass',x,7.23,z-q*1.6,.55,.13);orb('harborWarm',x,6.92,z-q*1.6,.47,.65,.47);flat('pool',x,.22,z-q*1.6,6,6);
                    }
                    // A high string of tiny waterfront bulbs links the existing lamp posts.
                    for(const start of [18,42]){
                        const points=[];
                        for(let i=0;i<=24;i++){const t=i/24,x=side*(start+24*t),y=7.15-.72*Math.sin(Math.PI*t);points.push(new T.Vector3(x,y,z-q*1.6));if(i>0&&i<24&&i%3===0){cyl('harborInk',x,y-.10,z-q*1.6,.035,.20);orb('harborWarm',x,y-.26,z-q*1.6,.22,.29,.22);}}
                        group.add(new T.Line(new T.BufferGeometry().setFromPoints(points),m.wire));
                    }
                    // Each reflection is a collection of narrow, irregular brush marks, not a mirror simulation.
                    for(const [j,x] of [side*18,side*38,side*57,side*73].entries())for(let i=0;i<31;i++){
                        const depth=1+hash(i*47+j*83)*9,xx=x+(hash(i*17+j*31)-.5)*(2+depth*.45),zz=z+q*(3.7+depth);
                        if(zz>-66.7&&zz<-41.3)box(i%5===0?'harborRoseRipple':'harborGoldRipple',xx,.233,zz,.35+hash(i*43+j)*2.3,.012,.08+hash(i*19+j)*.11);
                    }
                }
                for(let i=0;i<110;i++){
                    const x=side*(8+hash(i*19+side)*76),z=-65+hash(i*31+side)*22;
                    box(i%6===0?'harborFoam':'harborBlueRipple',x,.231,z,.35+hash(i+23)*2.6,.009,.045+hash(i*7)*.055);
                }
                // Three distinct boat silhouettes, including sailboats and tiny fishing craft.
                for(const [j,x,z,yaw] of [[0,side*21,-51,side*.16],[1,side*46,-59,-side*.25],[2,side*72,-48,side*.32]]){
                    const boat={x,z,yaw};const P=(u,v)=>transform(boat,u,v);const B=(k,u,y,v,w,h,d)=>{const [X,Z]=P(u,v);box(k,X,y,Z,w,h,d,yaw)};
                    extrude(boat,j===1?'harborBlue':'harborInk',j===1?10:7.8,3.2,.65,.23,1.55);
                    extrude(boat,'harborDeck',j===1?9.5:7.3,2.9,.12,.87,1.3);
                    for(const v of [-1.22,1.22])B('harborCream',0,1.1,v,6.1,.20,.14);
                    if(j===1){
                        extrude(boat,'harborCream',3.6,2.5,1.7,.99,.6,-.6,0);B('harborRoof',-.6,2.73,0,4,.22,2.9);for(const v of [-1.29,1.29])B('harborGlass',-.6,1.95,v,2.9,.66,.08);
                        for(const u of [2.4,3.4])B('wood',u,1.25,0,.68,.5,.75);
                    }else if(j===0){
                        const [X,Z]=P(-.6,0);cyl('harborInk',X,3.4,Z,.15,4.8);
                        const sail=new T.Shape();sail.moveTo(0,0);sail.lineTo(0,4.1);sail.quadraticCurveTo(2.6,2.1,3.2,0);sail.closePath();
                        const geo=new T.ExtrudeGeometry(sail,{depth:.045,bevelEnabled:false});mesh(geo,'harborCream',X,1.5,Z,yaw);
                        B('harborBrass',1,1.45,0,3.3,.12,.14);
                    }else{for(const u of [-2,0,2])B('harborCream',u,1.06,0,.28,.19,2.4);B('harborBlue',2.45,1.4,0,.65,.8,.65);}
                    for(const u of [-2.7,2.7]){const [X,Z]=P(u,0);cyl('harborInk',X,1.22,Z,.15,.55);orb('harborWarm',X,1.52,Z,.20,.22,.20);}
                }
            }

            box('harborStone',0,.14,-54,11.8,.22,32);
            for(let z=-68.5;z<=-39.5;z+=2)for(let x=-4;x<=4;x+=2)box('harborStone',x,.265,z,1.98,.026,1.98);
            for(const x of [-5.7,5.7]) {
                box('harborInk',x,.44,-54,.34,.55,30);
                const rail=[];
                for(let i=0;i<=30;i++){
                    const z=-69+i,y=1.18+1.8*Math.sin(i*Math.PI/30);rail.push(new T.Vector3(x,y,z));
                    if(i%2===0){box('harborBrass',x,(y+.55)/2,z,.17,y-.55,.17);orb('harborWarm',x,y,z,.22,.22,.22);}
                    if(i<30){const y2=1.18+1.8*Math.sin((i+1)*Math.PI/30),g=new T.BoxGeometry(.23,.18,Math.hypot(1,y2-y)+.025);const o=mesh(g,'harborBrass',x,(y+y2)/2,z+.5);o.rotation.x=-Math.atan2(y2-y,1);}
                }
                for(const z of [-69,-39]){box('harborCream',x,.68,z,.8,1.36,.8);cyl('harborInk',x,2.15,z,.22,2.0);orb('harborWarm',x,3.2,z,.48,.61,.48);flat('pool',x,.26,z,5,5);}
            }
            // Lighthouse square: stone compass rose and coastal flower borders.
            box('harborStone',72,.10,-105,29,.19,28);
            for(let i=0;i<36;i++){const a=i*Math.PI/18;box('harborBrass',72+Math.cos(a)*10,.205,-105+Math.sin(a)*10,.24,.025,.66,-a);}
            for(const p of data.harborScenes||[]){
                const {x,z,type}=p;box('harborStone',x,.18,z,3.8,.12,2.7);
                if(type==='cargo'&&assets?.place('cargo',x,.24,z,3.7,2.65,2.4,0))continue;
                if(type==='cafe'&&assets?.place('cafe',x,.24,z,3.7,2.65,3.5,0))continue;
                if(type==='cargo'){for(const dx of [-1.1,.1]){box('wood',x+dx,.65,z,1.05,.82,1);box('harborInk',x+dx,.65,z+.51,.75,.07,.07);}cyl('copper',x+1.2,.72,z,.75,1);}
                else if(type==='cafe'||type==='lookout'){box('harborDeck',x,.85,z+.7,2.9,.16,.65);box('harborBlue',x,1.25,z+1,2.9,.55,.13);for(const dx of [-1,1])box('harborInk',x+dx,.48,z+.7,.15,.72,.56);if(type==='cafe'){cyl('harborInk',x,1.5,z-.5,.10,2.8);mesh(new T.CylinderGeometry(.13,1.4,.65,12),'harborRose',x,3.04,z-.5);}}
                else {box('harborCream',x,.45,z,3.4,.42,2.15);box('soil',x,.70,z,3.1,.10,1.9);for(let i=0;i<9;i++){const dx=(i%3-1)*.86,dz=(Math.floor(i/3)-1)*.5;orb('leaf2',x+dx,.95,z+dz,.75,.65,.62);orb(i%2?'flower':'flower2',x+dx,1.32,z+dz,.35,.32,.35);}}
            }
        }
        if(data.variant==='neon') {
            // Central boulevard and glowing cross-axis plazas.
            box("ink",0,.09,-43,22,.10,138);
            box("towerMetal",0,.11,-43,12,.11,138);
            for(const x of [-15.5,15.5]) box("towerMetal",x,.11,-43,.16,.06,138);
            for(let z=18;z>=-106;z-=4) {
                for(const x of [-10.4,10.4]) box(z%8===0?"pink":"cyan",x,.16,z,.16,.03,3.2);
                if(z>-102) box("towerMetal",0,.12,z,2.6,.02,.18);
            }
            // Portal frames and floating ribbons across the avenue.
            for(const [z,w,c1,c2] of [[14,12,'cyan','pink'],[-18,15,'pink','cyan'],[-56,18,'cyan','pink'],[-84,21,'pink','cyan']]) {
                for(const x of [-w,w]) {cyl('towerMetal',x,4.25,z,.34,8.5);cyl(c1,x,7.9,z,.48,.16);}
                box('towerMetal',0,8.35,z,w*2+.9,.34,.42);box(c2,0,8.65,z,w*2.05,.10,.12);
                mesh(new T.TorusGeometry(w,.26,10,58,Math.PI),c1,0,8.35,z);
                for(const x of [-w*.55,0,w*.55]) orb(x===0?'white':c2,x,7.2,z,.38,.46,.38);
            }
            // Elevated sky-rail above the quarter.
            for(const x of [-18,18]) {
                for(const z of [8,-28,-64,-96]) cyl('towerMetal',x,7.05,z,1.15,14.1);
                box('towerMetal',x,13.7,-43,.56,.64,108);
                box('cyan',x,13.7,-43,.62,.08,108);
            }
            box('towerMetal',0,14.1,-43,7.6,.26,108);box('ink',0,14.55,-43,6.6,.72,108);for(const x of [-3.1,3.1])box('cyan',x,14.25,-43,.14,.10,108);for(const z of [8,-28,-64,-96])box('towerMetal',0,13.85,z,37,.55,.65);
            for(const z of [-8,-36,-64,-92]) {
                box('screenDim',0,14.75,z,6.2,1.0,.36);for(let i=0;i<4;i++) box(i%2?'pink':'cyan',0,14.48+i*.16,z,5.4-i*.6,.05,.09);
            }
            // Side plazas with holographic totems.
            for(const side of [-1,1]) for(const [z,pool] of [[10,'pinkPool'],[-18,'cyanPool'],[-46,'pinkPool'],[-74,'cyanPool'],[-102,'pinkPool']]) {
                const x=side*10.2;flat(pool,x,.16,z,10,10);cyl('towerMetal',x,2.3,z,.42,4.4);box('screenDim',x,5.2,z,1.8,2.4,.22);for(let i=0;i<5;i++) box(i%2?'cyan':'pink',x,4.3+i*.38,z+.14,1.35,.07,.08);
                horizontalRing(1.55,.08,side>0?'cyan':'pink',x,6.35,z);
            }
            // Floor rings for the entertainment core.
            for(const z of [-18,-56,-84]) {flat('cyanPool',0,.16,z,15,15);horizontalRing(5.6,.18,'towerMetal',0,.23,z);horizontalRing(5.6,.08,z===-56?'pink':'cyan',0,.31,z);}
        }
        function windowPane(seed, unlit="glass") {
            const sample=hash(seed+data.seed);
            return sample<.40 ? unlit : sample<.43 && quality.extra ? "glassFlicker"
                : sample<.60 ? "glassIce" : sample<.72 ? "glassRose" : "glassGold";
        }
        for (const b of data.buildings) {
            const { w, d, height: h, kind, palette: k, id } = b;
            const local = (type, x, y, z, sx, sy, sz, a = 0, shape = "box") => { const [X, Z] = transform(b, x, z); add(type, shape, X, y, Z, sx, sy, sz, b.yaw + a); };
            if(isMarket&&b.marketStyle){
                const style=b.marketStyle,F=d/2,shop=!!b.name;
                const wall=style==='ramen'||style==='spices'?'marketBrick':style==='tea'||style==='inn'?'marketTeal':'marketPlaster';
                const roof=style==='ramen'||style==='bakery'||style==='spices'?'marketRedRoof':'marketRoof';
                const beams=style==='arcade'?'marketDark':'marketWood';
                extrude(b,wall,w,d,h,0,b.radius);extrude(b,'marketDark',w+.12,d+.12,.40,0,b.radius);
                // Distinct silhouettes: tiled gables, stepped inn, lantern tea pavilion and neon marquee.
                if(style==='arcade'||style==='records'){
                    extrude(b,'marketDark',w+.6,d+.6,.6,h,.55);extrude(b,'marketRoof',w*.65,d*.7,2.0,h+.5,.8,0,-.8);
                    local('pink',0,h-.3,F+.32,w+.3,.18,.18);local('cyan',0,h-1.0,F+.29,w-.4,.11,.11);
                    local('marketDark',0,h*.64,F+.28,w*.78,3.2,.25);
                    local(marketSign(style==='arcade'?'BYTE ARCADE':'STARDUST','PLAY / LISTEN / DREAM',style),0,h*.64,F+.45,w*.72,2.8,1,0,'sign');
                }else if(style==='inn'){
                    extrude(b,'marketWood',w+.5,d+.5,.40,h-3,.5);pitched(b,roof,w+1,d+1,h,2.8,true);
                    local('marketGold',0,h-3.1,F+.38,w+.4,.22,.35);
                }else{
                    pitched(b,roof,w+1.2,d+1.3,h,style==='tea'?2.4:style==='house'?2.0:1.55,style==='tea'||style==='ramen');
                    local('marketGold',0,h+.10,F+.65,w+1.05,.17,.22);
                    local('marketDark',0,h+(style==='tea'?2.4:style==='house'?2:1.55),0,.26,.24,d+.9);
                }
                // Timber and cornice geometry: separate from the painted wall surface.
                for(const u of [-w/2+.5,w/2-.5])local(beams,u,h/2,F+.12,.32,h,.27);
                for(let y=3.8;y<h-.5;y+=3.0){
                    local(beams,0,y,F+.18,w-.5,.22,.29);
                    const n=style==='inn'?4:3;
                    for(let j=0;j<n;j++){
                        const u=(j-(n-1)/2)*(w-2)/n,wy=y+1.3;
                        if(wy+1.0>h)continue;
                        local(beams,u,wy,F+.16,2.05,2.15,.17);
                        local(windowPane(id*71+j*53+Math.round(y*17)),u,wy,F+.27,1.66,1.77,.10);
                        for(const q of [-1,1]){local('marketWood',u+q*.96,wy,F+.31,.32,1.95,.15);local('marketGold',u+q*.96,wy-.12,F+.42,.23,.09,.08);}
                        local(beams,u,wy,F+.37,.09,1.77,.08);local(beams,u,wy+.1,F+.37,1.65,.09,.08);
                        if(style==='inn'||style==='tea'||style==='house'||style==='books'){
                            local('marketWood',u,wy-1.04,F+.53,2.13,.25,.71);
                            for(let t=0;t<4;t++){local('marketLeaf',u+(t-1.5)*.45,wy-.82,F+.65,.58,.45,.52,0,'sphere');local('marketBlossom',u+(t-1.5)*.45,wy-.57,F+.69,.21,.23,.22,0,'sphere');}
                        }
                    }
                }
                // Side wall windows prevent blank blocks when walking the alley.
                for(const q of [-1,1])for(let y=4.8;y<h-1;y+=3)for(const z of [-d*.24,d*.24]){
                    local(beams,q*(w/2+.07),y,z,1.6,1.9,.16,q*Math.PI/2);
                    local('glass',q*(w/2+.19),y,z,1.28,1.55,.09,q*Math.PI/2);
                    local('marketGold',q*(w/2+.25),y-.95,z,1.7,.15,.28,q*Math.PI/2);
                }
                const sw=w-2.0;
                local('marketDark',0,1.9,F+.14,sw,3.55,.25);
                local('marketWood',0,1.9,F+.30,2.0,3.5,.20);local('marketWarm',0,2.1,F+.43,1.5,2.45,.09);
                for(const q of [-1,1]){
                    const u=q*(sw*.31),ww=sw*.29;
                    local('marketGold',u,1.95,F+.31,ww+.2,2.55,.17);local(style==='arcade'?'screenDim':'glass',u,1.95,F+.43,ww,2.32,.08);
                    // Each display has a deliberately different visual rhythm.
                    for(let j=0;j<3;j++)local('marketWood',u,1.10+j*.68,F+.50,ww,.10,.18);
                    for(let j=0;j<5;j++)for(let r=0;r<3;r++){
                        const xx=u+(j-2)*ww/5;
                        if(style==='books'||style==='records')local(['coral','jade','ochre','lilac','blue'][j],xx,1.37+r*.68,F+.54,.21,.42,.13);
                        else if(style==='spices'||style==='bakery')local(j%2?'fruit':'berry',xx,1.32+r*.68,F+.56,.30,.30,.26,0,'sphere');
                        else if(style==='arcade')local(j%2?'pink':'cyan',xx,1.36+r*.68,F+.55,.18,.26,.10);
                        else local(j%2?'ceramic':'marketWarm',xx,1.30+r*.68,F+.54,.24,.31,.16);
                    }
                }
                if(shop){
                    const subtitle={tea:'TEA HOUSE  •  OPEN LATE',ramen:'NOODLES  •  STEAM  •  SOUL',bakery:'FRESH FROM THE OVEN',books:'BOOKS  •  STORIES  •  DREAMS',arcade:'INSERT COIN',records:'VINYL  •  AFTER HOURS',spices:'NIGHT BAZAAR',inn:'ROOMS  •  REST  •  MOONLIGHT'}[style]||'NIGHT MARKET';
                    local(marketSign(b.name,subtitle,style),0,4.0,F+.38,sw,1.3,1,0,'sign');
                    // Short eaves and decorative brackets stay close to the facade.
                    for(let j=0;j<10;j++){
                        const u=(j-4.5)*sw/10;const awning=style==='ramen'||style==='spices'?'marketRed':style==='tea'?'aqua':style==='arcade'||style==='records'?'marketDark':'marketCream';
                        local(j%2&&style!=='ramen'?'marketCream':awning,u,3.23,F+.61,sw/10+.012,.14,1.15);
                        local(awning,u,3.01,F+1.12,sw/10+.012,.38,.12);
                    }
                    for(const q of [-1,1]){
                        local('marketWood',q*(sw*.43),3.08,F+.52,.16,.62,.65);
                        local('marketWarm',q*(sw*.42),2.75,F+.84,.42,.68,.42,0,'sphere');
                        local('marketGold',q*(sw*.42),3.13,F+.84,.28,.13,.28,0,'cylinder');
                    }
                    if(style==='ramen'){
                        for(let j=0;j<5;j++){local('marketRed',(j-2)*.57,2.78,F+1.13,.54,.73,.08);local('marketCream',(j-2)*.57,2.88,F+1.18,.12,.19,.04);}
                        const [X,Z]=transform(b,w*.35,F+.27);mesh(new T.TorusGeometry(.68,.075,8,28),'marketWarm',X,5.75,Z,b.yaw);local('marketGold',w*.35,5.46,F+.28,1.15,.26,.12);
                    }
                    if(style==='tea'||style==='books'||style==='inn')for(const q of [-1,1])for(let j=0;j<7;j++){
                        const u=q*(w/2-.7)-q*.26*Math.sin(j*1.6);local('marketLeaf',u,3.95+j*.38,F+.35,.64,.64,.45,0,'sphere');if(j%2===0)local('marketBlossom',u,4.1+j*.38,F+.55,.28,.25,.22,0,'sphere');
                    }
                    const [X,Z]=transform(b,0,F+2.6);flat(style==='arcade'?'pinkPool':'pool',X,.21,Z,7,5,b.yaw);
                }
                continue;
            }
            // Custom architectural families: no generic apartment facade in these landmarks.
            if(kind==='conservatory') {
                extrude(b,'trim',w,d,.5,0,b.radius);
                extrude(b,'conservatory',w-.5,d-.5,3.5,.5,b.radius);
                const profile=new T.Shape();profile.moveTo(w/2,0);for(let i=1;i<=20;i++){const a=i*Math.PI/20;profile.lineTo(w/2*Math.cos(a),5*Math.sin(a));}profile.closePath();
                const g=new T.ExtrudeGeometry(profile,{depth:d,bevelEnabled:false,curveSegments:20});g.translate(0,0,-d/2);mesh(g,'glass',b.x,4,b.z,b.yaw);
                for(let z=-d/2+1;z<d/2;z+=3.4) {
                    // Rib follows the curved roof silhouette.
                    for(let i=0;i<20;i++) {
                        const a=i*Math.PI/20,aa=(i+1)*Math.PI/20;
                        const xx=w/2*Math.cos(a),y=4+5*Math.sin(a), x2=w/2*Math.cos(aa),y2=4+5*Math.sin(aa);
                        const points=[new T.Vector3(b.x+xx,y,b.z+z),new T.Vector3(b.x+x2,y2,b.z+z)];group.add(new T.Line(new T.BufferGeometry().setFromPoints(points),m.outline));
                    }
                    local('trim',-w/2,2,z,.17,3.6,.18);local('trim',w/2,2,z,.17,3.6,.18);
                }
                for(const z of [-d/2,d/2]) {local('amber',0,2.0,z,3.6,3.3,.15);local('trim',0,4.1,z,w,.16,.18);}
                local(sign(b.name,'#b5fbe1'),0,5.2,d/2+.1,8,1.3,1,0,'sign');
                for(const side of [-1,1])for(let u=-d/2+2;u<d/2-1;u+=3.4) {
                    local('glass',side*(w/2-.16),2.3,u,.12,2.1,2.6);
                    local('cyan',side*(w/2-.07),.87,u,.10,.08,2.6);
                    local('trim',side*(w/2-.03),2.3,u,.12,2.3,.09);
                }
                continue;
            }
            if(kind==='pavilion') {
                extrude(b,'trim',w,d,.45,0,b.radius);
                extrude(b,'jade',w,d,3.5,.45,b.radius);
                pitched(b,'roof',w+1,d+1,3.95,2.1,true);
                local('amber',0,2,d/2+.1,5,2.6,.12);
                continue;
            }
            if(kind==='wharf') {
                const style=b.harborStyle||'gable',F=d/2,wall={cafe:'harborMint',gable:'harborRose',bakery:'harborCream',fish:'harborBlue',inn:'harborCream',boathouse:'harborBlue'}[style],roof=['gable','bakery','inn'].includes(style)?'harborTile':'harborRoof';
                extrude(b,wall,w,d,h,0,b.radius);extrude(b,'harborInk',w+.12,d+.12,.44,0,b.radius);
                if(style==='inn'){extrude(b,'harborCream',w*.75,d*.74,2.0,h,.65);pitched(b,roof,w*.82,d*.82,h+2,2.2);extrude(b,'harborBrass',w+.35,d+.35,.27,h-.3,.65);}
                else if(style==='boathouse'){pitched(b,roof,w+1.2,d+1.2,h,3.3);local('harborCream',0,h+.25,F+.5,w+.95,.22,.28);}
                else {pitched(b,roof,w+1.1,d+1.1,h,style==='gable'?3.2:1.9);local('harborBrass',0,h+.1,F+.56,w+1,.17,.23);}
                // Window frames, shutters, flowerboxes and maritime shopfronts.
                for(const side of [-1,1]){
                    const z=side*(F+.18);
                    for(let y=5.1;y<h-.8;y+=2.9)for(let j=0;j<Math.max(3,Math.floor(w/4));j++){
                        const n=Math.max(3,Math.floor(w/4)),u=(j-(n-1)/2)*(w-2)/n;
                        local('harborInk',u,y,z,1.95,2.13,.14);local(windowPane(id*79+j*17+Math.round(y*37)+side*19,'harborGlass'),u,y,z+side*.09,1.62,1.80,.08);local('harborCream',u,y,z+side*.16,.07,1.78,.07);local('harborCream',u,y,z+side*.16,1.6,.07,.07);
                        for(const q of [-1,1]){local('harborBlue',u+q*1.05,y,z+side*.17,.32,1.93,.16);for(let l=0;l<4;l++)local('harborInk',u+q*1.05,y-.6+l*.4,z+side*.27,.26,.045,.04);}
                        if(side===1&&style!=='boathouse'){local('harborDeck',u,y-1.11,z+.32,2.1,.23,.55);for(let t=0;t<4;t++){local('leaf2',u+(t-1.5)*.43,y-.92,z+.42,.55,.35,.44,0,'sphere');local('flower',u+(t-1.5)*.43,y-.70,z+.49,.18,.20,.19,0,'sphere');}}
                    }
                    for(const u of [-w/2+.5,w/2-.5])local('harborCream',u,h/2,z,.25,h,.25);
                }
                for(const q of [-1,1])for(let y=4.8;y<h-1;y+=3)for(const z of [-d*.24,d*.24]){local('harborInk',q*(w/2+.1),y,z,1.7,1.95,.16,q*Math.PI/2);local('harborGlass',q*(w/2+.23),y,z,1.4,1.65,.08,q*Math.PI/2);}
                const sw=w-2.4;
                local('harborInk',0,1.9,F+.16,sw,3.45,.22);local('harborWarm',0,2,F+.29,1.65,2.55,.09);
                for(const q of [-1,1]){const u=q*sw*.30;local('harborGlass',u,1.9,F+.30,sw*.31,2.7,.08);local('harborCream',u,1.9,F+.39,.08,2.7,.08);local('harborCream',u,1.9,F+.39,sw*.31,.08,.08);for(let j=0;j<4;j++)local(j%2?'harborWarm':'ceramic',u+(j-1.5)*sw*.068,1.28,F+.44,.32,.42,.13);}
                local(marketSign(b.name,{cafe:'COFFEE  /  SEA BREEZE',gable:'MOON HARBOR',bakery:'BREAD  /  PASTRIES',fish:'FRESH FROM THE HARBOR',inn:'ROOMS  /  WATER VIEWS',boathouse:'SAILS  /  REPAIRS'}[style],'tea'),0,3.96,F+.4,sw,1.05,1,0,'sign');
                if(style!=='boathouse')for(let j=0;j<10;j++){const u=(j-4.5)*sw/10;local(j%2?'harborCream':style==='bakery'?'harborRose':'harborBlue',u,3.18,F+.64,sw/10+.01,.13,1.18);local(j%2?'harborCream':'harborBlue',u,2.96,F+1.20,sw/10+.01,.34,.10);}
                else {local('harborInk',0,1.9,F+.45,4.5,3.5,.15);for(let i=-2;i<=2;i++)local('harborDeck',i*.78,1.9,F+.55,.70,3.3,.08);}
                for(const q of [-1,1]){local('harborBrass',q*sw*.44,3.1,F+.69,.12,.55,.12);local('harborWarm',q*sw*.44,2.78,F+.69,.32,.46,.32,0,'sphere');}
                if(style==='gable'||style==='inn'){const [X,Z]=transform(b,0,F+.18);mesh(new T.TorusGeometry(.7,.085,8,28),'harborCream',X,h-.5,Z,b.yaw);local('harborGlass',0,h-.5,F+.22,1.0,1.0,.07);}
                const [px,pz]=transform(b,0,F+2.6);flat('pool',px,.24,pz,7,5,b.yaw);continue;
            }
            if(kind==='lighthouse') {
                const shaft=h-6;
                mesh(new T.CylinderGeometry(3.0,6.1,shaft,40),'harborCream',b.x,shaft/2,b.z);
                for(let y=3;y<shaft-2;y+=6){const r1=6.1-3.1*(y+1.8)/shaft,r2=6.1-3.1*y/shaft;mesh(new T.CylinderGeometry(r1+.035,r2+.035,1.8,40),'marketRed',b.x,y+.9,b.z);}
                for(let y=4;y<shaft-1;y+=5){const r=6.1-3.1*y/shaft;for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){box('harborInk',b.x+Math.sin(a)*(r+.04),y,b.z+Math.cos(a)*(r+.04),.85,1.38,.10,a);box('harborWarm',b.x+Math.sin(a)*(r+.14),y,b.z+Math.cos(a)*(r+.14),.60,1.08,.06,a);}}
                cyl('harborInk',b.x,shaft+.15,b.z,8.2,.6);cyl('harborBrass',b.x,shaft+.55,b.z,8.0,.20);cyl('harborWarm',b.x,shaft+2.1,b.z,5.6,3.0);
                for(let i=0;i<12;i++){const a=i*Math.PI/6;box('harborInk',b.x+Math.cos(a)*2.85,shaft+2.1,b.z+Math.sin(a)*2.85,.14,3.0,.14);box('harborInk',b.x+Math.cos(a)*3.9,shaft+1.06,b.z+Math.sin(a)*3.9,.12,1.0,.12);}
                horizontalRing(3.9,.11,'harborBrass',b.x,shaft+1.55,b.z);mesh(new T.CylinderGeometry(.25,4.25,3,32),'harborRoof',b.x,shaft+5,b.z);cyl('harborBrass',b.x,shaft+6.8,b.z,.24,.85);orb('harborWarm',b.x,shaft+7.3,b.z,.45,.45,.45);
                flat('pool',b.x,.23,b.z,20,20);continue;
            }
            if(kind==='spire') {
                const radius=w/2, style=b.neonStyle||'needle';
                if(style==='crown') {
                    mesh(new T.CylinderGeometry(radius*.82,radius,h,44),'towerGlass',b.x,h/2,b.z);
                    for(let y=3;y<h-5;y+=5){
                        const r=radius*(1-.12*y/h);mesh(new T.CylinderGeometry(r+.18,r+.18,.26,44),'towerMetal',b.x,y,b.z);
                        mesh(new T.CylinderGeometry(r+.30,r+.30,.12,44),Math.round(y/5)%2?'cyan':'pink',b.x,y+.32,b.z);
                    }
                    for(let i=0;i<8;i++){
                        const a=i*Math.PI*2/8;const rx=Math.sin(a)*(radius*.72),rz=Math.cos(a)*(radius*.72);
                        box(i%2?'cyan':'pink',b.x+rx,h-2.1,b.z+rz,.28,6.0,.28,a);
                    }
                    mesh(new T.CylinderGeometry(radius*.42,radius*.74,4.5,36),'towerMetal',b.x,h+1.9,b.z);
                    horizontalRing(radius*.98,.24,'towerMetal',b.x,h+3.7,b.z);
                    horizontalRing(radius*.98,.10,id%2?'pink':'cyan',b.x,h+3.86,b.z);
                    cyl(id%2?'pink':'cyan',b.x,h+6.0,b.z,.62,2.7);
                    if(b.name) local(sign(b.name,'#ffdaf1'),0,6,radius+.35,9,2,1,0,'sign');
                    continue;
                }
                if(style==='halo') {
                    mesh(new T.CylinderGeometry(radius*.74,radius*.90,h,40),'towerGlass',b.x,h/2,b.z);
                    for(let y=4;y<h;y+=6){mesh(new T.CylinderGeometry(radius*.86,radius*.86,.20,40),'towerMetal',b.x,y,b.z);if(y<h-8)horizontalRing(radius*.86,.12,'cyan',b.x,y+.45,b.z);}
                    mesh(new T.CylinderGeometry(radius*.35,radius*.70,5.5,40),'towerMetal',b.x,h+2.4,b.z);
                    for(const yy of [h*.42,h*.72,h+4.6]){horizontalRing(radius*1.08,.26,'towerMetal',b.x,yy,b.z);horizontalRing(radius*1.08,.08,yy===h+4.6?'pink':'cyan',b.x,yy+.18,b.z);}
                    cyl('white',b.x,h+7.1,b.z,.48,1.8);
                    continue;
                }
                // Needle spires for the central skyline.
                mesh(new T.CylinderGeometry(radius*.70,radius*.94,h,44),'towerGlass',b.x,h/2,b.z);
                for(let y=2;y<h;y+=4) {
                    const r=radius*(1-.22*y/h);
                    mesh(new T.CylinderGeometry(r+.16,r+.16,.23,40),'towerMetal',b.x,y,b.z);
                    if(Math.round(y/4)%2===0)mesh(new T.CylinderGeometry(r+.24,r+.24,.13,40),id%2?'cyan':'pink',b.x,y+.25,b.z);
                    for(let i=0;i<10;i++){const a=i*Math.PI*2/10;if(hash(id*100+i*17+y)>.42)box('amber',b.x+Math.sin(a)*(r+.09),y+1.4,b.z+Math.cos(a)*(r+.09),1.1,1.2,.1,a);}
                }
                for(const [sx,sz] of [[1,1],[-1,1],[1,-1],[-1,-1]]) box('towerMetal',b.x+sx*radius*.42,h*.55,b.z+sz*radius*.42,.22,h*.80,.22,Math.PI/4);
                mesh(new T.CylinderGeometry(radius*.20,radius*.70,5.5,40),'towerMetal',b.x,h+2.6,b.z);
                horizontalRing(radius*.88,.18,'towerMetal',b.x,h+4.0,b.z);horizontalRing(radius*.88,.08,id%2?'pink':'cyan',b.x,h+4.18,b.z);
                cyl('pink',b.x,h+6.8,b.z,.62,2.6);
                if(b.name) local(sign(b.name,'#ffb9ef'),0,6,radius+.35,8,2,1,0,'sign');
                continue;
            }
            if(kind==='tech') {
                const style=b.neonStyle||'screen';
                if(style==='forum') {
                    extrude(b,'ink',w,d,4.2,0,b.radius);
                    extrude(b,'towerGlass',w*.88,d*.88,h-4.2,4.2,b.radius*.9);
                    extrude(b,'towerMetal',w*.62,d*.62,2.2,h,1.8);
                    for(const side of [-1,1]) {
                        local('towerMetal',side*(w/2-.9),5.2,0,.26,6.6,d-.8);
                        local('screenDim',side*(w/2+.22),6.0,0,.20,7.2,d-2,0,'box');
                        for(let j=0;j<7;j++) local(j%2?'cyan':'pink',side*(w/2+.35),3.6+j*.72,0,.08, .12, d-3,0,'box');
                    }
                    local('screenDim',0,6.8,d/2+.34,w-3.2,5.1,.16);
                    for(let j=0;j<5;j++)local(j%2?'pink':'cyan',0,4.8+j*.82,d/2+.42,w-5-j*1.2,.10,.08);
                    local('towerMetal',0,h+2.9,0,.28,2.6,.28);local('cyan',0,h+4.3,0,.55,.18,.55,0,'sphere');
                    if(b.name)local(sign(b.name,'#aefef0'),0,4.9,d/2+.46,Math.min(13,w*.65),1.55,1,0,'sign');
                    continue;
                }
                if(style==='screen') {
                    extrude(b,'towerGlass',w,d,h,0,b.radius);
                    extrude(b,'towerMetal',w*.86,d*.90,.65,h-.65,b.radius*.95);
                    for(const z of [-d/2,d/2]) {
                        for(let y=4;y<h-1;y+=4)local(Math.round(y/4)%2?'cyan':'pink',0,y,z+(z>0?.32:-.32),w-3.4,.12,.12);
                    }
                    for(const side of [-1,1]) {
                        local('towerMetal',side*(w/2-.65),h*.55,0,.22,h*.80,d-.8);
                        local('screenDim',side*(w/2+.24),h*.55,0,.18,h*.60,d-2.2,0,'box');
                        for(let j=0;j<6;j++)local(j%2?'cyan':'pink',side*(w/2+.36),h*.32+j*1.05,0,.07,h*.46-j*.38,d-3.2,0,'box');
                    }
                    extrude(b,'ink',w*.56,d*.66,2.5,h,1.3);
                    local('towerMetal',0,h+3.8,0,.24,1.9,.24);local('pink',0,h+5.1,0,.44,.30,.44,0,'sphere');
                    if(b.name)local(sign(b.name,'#95fff4'),0,5.8,d/2+.42,12,1.7,1,0,'sign');
                    continue;
                }
                extrude(b,'towerGlass',w,d,h,0,b.radius);
                for(const z of [-d/2,d/2]) {
                    for(let x=-w/2+2;x<w/2-1;x+=3.6) local('towerMetal',x,h/2,z+(z>0?.16:-.16),.22,h,.22);
                    for(let y=4;y<h;y+=4)local(id%2?'cyan':'pink',0,y,z+(z>0?.3:-.3),w-4,.14,.15);
                }
                extrude(b,'towerMetal',w*.65,d*.75,3,h,1.6);
                for(const u of [-w*.24,w*.24]) {
                    local('ink',u,7,d/2+.23,4.5,6.6,.18);
                    local('screenDim',u,7,d/2+.34,4.15,6.25,.12);
                    for(let j=0;j<5;j++)local(j%2?'cyan':'pink',u,4.7+j*1.0,d/2+.42,3.6-j*.45,.09,.08);
                }
                local('towerMetal',0,h+4.0,0,.24,2.0,.24);
                local('pink',0,h+5.1,0,.45,.32,.45,0,'sphere');
                if(b.name)local(sign(b.name,'#9bfff2'),0,6,d/2+.4,12,2,1,0,'sign');
                continue;
            }
            const front = d / 2;
            const feature=hash(data.seed+id*173);
            const groundY=localHeightAt(b.x,b.z);
            const roofY=groundY+h+(kind==="apartments"?1.58:kind==="ramen"?2.45:.42);
            if (feature<.46) {
                for (const u of [-.7,.7]) {
                    local("towerMetal",u,roofY+.52,0,1.21,.92,1.55);
                    local("ink",u,roofY+.99,0,1.05,.10,1.37);
                    for(let n=-2;n<=2;n++) local("ink",u+n*.18,roofY+.56,.8,.046,.53,.06);
                }
            } else if (feature<.71) {
                for(const side of [-1,1]) local("ink",side*.66,roofY+.35,0,.19,.77,1.7);
                local("aqua",0,roofY+1.50,0,2.2,1.8,2.2,0,"cylinder");
                local("roof",0,roofY+2.42,0,2.38,.22,2.38,0,"cylinder");
                for(const y of [.87,1.90]) local("towerMetal",0,roofY+y,0,2.25,.085,2.25,0,"cylinder");
            } else {
                local("towerMetal",0,roofY+1.58,0,.13,3.25,.13);
                local("towerMetal",0,roofY+2.70,0,2.2,.085,.11);
                local("pink",0,roofY+3.26,0,.23,.17,.23,0,"sphere");
            }
            if (feature<.32 && front>4) {
                const ventX=-w*.32, ventZ=front+1.32;
                const [vx,vz]=transform(b,ventX,ventZ);
                local("ink",ventX,groundY+.185,ventZ,.91,.32,.78);
                for(let n=-2;n<=2;n++) local("towerMetal",ventX+n*.15,groundY+.355,ventZ,.050,.037,.66);
                vents.push([vx,groundY+.44,vz]);
            }
            flat("shadow", b.x, Math.max(.095, localHeightAt(b.x, b.z) + .02), b.z, w * 1.45, d * 1.5, b.yaw);
            const base = kind === "hotel" ? h * .56 : kind === "arcade" ? h * .68 : kind === "apartments" ? h * .74 : h;
            extrude(b, k, w, d, base, localHeightAt(b.x,b.z), b.radius);
            extrude(b, "ink", w + .12, d + .12, .45, localHeightAt(b.x,b.z), b.radius);
            extrude(b, "trim", w + .35, d + .35, .27, localHeightAt(b.x,b.z) + base - .12, b.radius);
            if (kind === "cafe") { extrude(b, "roof", w + .6, d + .6, .45, localHeightAt(b.x,b.z) + h, b.radius); extrude(b, "jade", w * .50, d * .57, 1.65, localHeightAt(b.x,b.z) + h + .45, 1.2, -1, -1); extrude(b, "trim", w * .53, d * .60, .23, localHeightAt(b.x,b.z) + h + 2.10, 1.2, -1, -1); local("aqua", -w * .24, localHeightAt(b.x,b.z) + h + 1.25, -d * .13, 2.6, 2.4, 2.6, 0, "cylinder"); local("roof", -w * .24, localHeightAt(b.x,b.z) + h + 2.55, -d * .13, 3.05, .22, 3.05, 0, "cylinder"); }
            else if (kind === "ramen") { pitched(b, "roof", w + .95, d + 1.05, localHeightAt(b.x,b.z) + h, 2.6, true); local("rose", 0, localHeightAt(b.x,b.z) + h + 2.53, 0, .35, .23, d + 1.2); for (const z of [-d / 2 - .25, d / 2 + .25]) local("trim", 0, localHeightAt(b.x,b.z) + h + .16, z, w + .9, .25, .18); }
            else if (kind === "hotel") { extrude(b, k, w * .68, d * .72, h - base, localHeightAt(b.x,b.z) + base, .9, -w * .10, -d * .10); extrude(b, "roof", w * .72, d * .76, .45, localHeightAt(b.x,b.z) + h, 1, -w * .10, -d * .10); extrude(b, "roof", w + .5, d + .5, .4, localHeightAt(b.x,b.z) + base, .9); local("cyan", -w * .10, localHeightAt(b.x,b.z) + h + .6, -d * .10, w * .65, .16, .18); local("ink", -w * .10, localHeightAt(b.x,b.z) + h + 2.4, -d * .10, .16, 4, .16); local("pink", -w * .10, localHeightAt(b.x,b.z) + h + 4.4, -d * .10, .28, .24, .28, 0, "sphere"); }
            else if (kind === "arcade") { extrude(b, "ink", w * .77, d * .82, h - base, localHeightAt(b.x,b.z) + base, 1.6, w * .06, -d * .04); extrude(b, "rose", w * .82, d * .87, .35, localHeightAt(b.x,b.z) + h, 1.6, w * .06, -d * .04); local("cyan", w * .06, localHeightAt(b.x,b.z) + h - .7, d * .37, w * .66, .14, .12); local("pink", w * .06, localHeightAt(b.x,b.z) + h - 1.6, d * .37, w * .66, .12, .12); extrude(b, "roof", w + .5, d + .5, .35, localHeightAt(b.x,b.z) + base, 1.5); local("aqua", -w * .31, localHeightAt(b.x,b.z) + base + 1.1, 0, 2.4, 2.2, 2.4, 0, "cylinder"); }
            else if (kind === "apartments") { extrude(b, k, w * .72, d * .75, h - base, localHeightAt(b.x,b.z) + base, .8, w * .10, -d * .07); pitched(b, "roof", w * .76, d * .80, localHeightAt(b.x,b.z) + h, 1.7, false, w * .10, -d * .07); extrude(b, "roof", w + .45, d + .45, .32, localHeightAt(b.x,b.z) + base, .8); }
            else { pitched(b, "roof", w + .75, d + .85, localHeightAt(b.x,b.z) + h, 2.0, kind === "market"); }
            function facade(width, depth, y0, y1, ox, oz, radius) {
                for (const [a, span, dist] of [[0, width, depth / 2], [Math.PI, width, depth / 2], [Math.PI / 2, depth, width / 2], [-Math.PI / 2, depth, width / 2]]) {
                    const c = Math.cos(a), s = Math.sin(a), usable = span - 2 * radius - 1.0; if (usable < 2) continue; const cols = Math.max(1, Math.floor(usable / 3.05)), spacing = usable / cols;
                    function panel(type, u, y, sx, sy, sz, offset = .13) { local(type, ox + s * (dist + offset) + c * u, localHeightAt(b.x,b.z) + y, oz + c * (dist + offset) - s * u, sx, sy, sz, a); }
                    for (let row = 0, y = y0; y + 1.15 < y1; row++, y += 3.0) for (let i = 0; i < cols; i++) {
                        const u = (i - (cols - 1) / 2) * spacing;
                        const pane = windowPane(id*71+i*13+row*23+Math.round(a*10));
                        panel("ink", u, y, 1.65, 2.12, .14); panel(pane, u, y, 1.37, 1.82, .10, .23); panel("ink", u, y, .065, 1.82, .08, .30); panel("trim", u, y - 1.12, 1.85, .15, .38, .28);
                        if (kind === "apartments" && row % 2 === 0 && i % 2 === 0 && a === 0) { panel("roof", u, y - 1.28, 2.4, .22, 1.15, .62); panel("trim", u, y - .83, 2.4, .11, .12, 1.18); panel("trim", u - .98, y - .99, .10, .55, .10, 1.18); panel("trim", u + .98, y - .99, .10, .55, .10, 1.18); panel("leaf", u + .72, y - .85, .46, .43, .45, .90); }
                    }
                }
            }
            facade(w, d, kind === "cafe" ? 5.7 : 4.7, base, 0, 0, b.radius); if (kind === "hotel") facade(w * .68, d * .72, base + 1.65, h, -w * .10, -d * .10, .9); if (kind === "apartments") facade(w * .72, d * .75, base + 1.65, h, w * .10, -d * .07, .8);
            // Painted facade accents: pipes, address plaques, shutters and window boxes.
            const ybase=localHeightAt(b.x,b.z);
            for(const q of [-1,1]) {
                const u=q*(w/2-b.radius-.45);
                local('copper',u,ybase+base*.49,front+.18,.12,base*.86,.13);
                for(let y=1.2;y<base-1;y+=3) local('trim',u,ybase+y,front+.21,.25,.13,.16);
            }
            if(!b.name) {
                for(const u of [-w*.24,w*.24]) {
                    local('darkWood',u,ybase+2.55,front+.24,1.8,.26,.45);
                    for(let j=0;j<3;j++)local('leaf2',u+(j-1)*.52,ybase+2.78,front+.33,.56,.45,.45,0,'sphere');
                    for(let j=0;j<3;j++)local(j%2?'flower':'flower2',u+(j-1)*.52,ybase+3.04,front+.35,.22,.21,.23,0,'sphere');
                }
                local('trim',w*.28,ybase+1.6,front+.13,.45,.35,.10);
            } else {
                const u=w*.32;
                local('ink',u,ybase+2.0,front+.13,1.15,1.75,.10);
                local(sign(b.kind==='ramen'?'OPEN':'WELCOME','#ffdeb4'),u,ybase+2.45,front+.21,1.02,.52,1,0,'sign');
                for(let j=0;j<3;j++)local(j%2?'cyan':'amber',u,ybase+1.55+j*.22,front+.21,.7-j*.1,.065,.04);
            }
            const sw = Math.min(w - 2 * b.radius - 1, 10.5), shop = !!b.name;
            local("ink", 0, localHeightAt(b.x,b.z) + 1.8, front + .10, sw, 3.6, .16); local("glass", 0, localHeightAt(b.x,b.z) + 1.85, front + .21, sw - .45, 3.1, .10); local("amber", 0, localHeightAt(b.x,b.z) + 1.75, front + .31, 1.65, 2.85, .10);
            for (const x of [-sw * .30, sw * .30]) { local("amber", x, localHeightAt(b.x,b.z) + 2.0, front + .32, sw * .25, 2.35, .09); local("ink", x, localHeightAt(b.x,b.z) + 2.0, front + .40, .065, 2.35, .08); }
            if (shop) {
                const neon = id % 2 ? "cyan" : "pink", key = sign(b.name, id % 2 ? "#88f4dd" : "#ffb2da");
                local(key, 0, localHeightAt(b.x,b.z) + 4.2, front + .36, sw, 1.2, 1, 0, "sign"); local(neon, 0, localHeightAt(b.x,b.z) + 3.53, front + .39, sw, .085, .12);
                if (["cafe", "market", "ramen", "books"].includes(kind)) {
                    const n = 10;
                    for (let i = 0; i < n; i++) {
                        const u = (i - (n - 1) / 2) * sw / n, shape = new T.Shape(); shape.moveTo(0, 0); shape.lineTo(1.45, -.58); shape.lineTo(1.45, -.75); shape.lineTo(0, -.18); shape.closePath();
                        const g = new T.ExtrudeGeometry(shape, { depth: sw / n + .01, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(sw / n / 2, 0, 0);
                        const [X, Z] = transform(b, u, front + .08); mesh(g, i % 2 ? "trim" : kind === "ramen" ? "rose" : "aqua", X, localHeightAt(b.x,b.z) + 3.4, Z, b.yaw);
                        local(i % 2 ? "trim" : kind === "ramen" ? "rose" : "aqua", u, localHeightAt(b.x,b.z) + 2.58, front + 1.52, sw / n, .35, .10);
                    }
                } else { local("roof", 0, localHeightAt(b.x,b.z) + 3.3, front + .75, sw + .4, .28, 1.5); local("pink", 0, localHeightAt(b.x,b.z) + 3.32, front + 1.53, sw, .12, .12); }
                const [px,pz]=transform(b,0,front+2.1);
                const y=localHeightAt(px,pz)+.137;
                flat(id%2?"cyanPool":"pinkPool",px,y,pz,8.6,6.9,b.yaw);
                flat(id%2?"reflectCyan":"reflectPink",px,y+.006,pz,sw*.84,8.8,b.yaw);
            }
            if (kind === "ramen") for (const x of [-sw * .38, 0, sw * .38]) { local("ink", x, localHeightAt(b.x,b.z) + 3.05, front + 1.5, .06, .65, .06); local("rose", x, localHeightAt(b.x,b.z) + 2.65, front + 1.5, .52, .65, .52, 0, "sphere"); local("amber", x, localHeightAt(b.x,b.z) + 2.32, front + 1.5, .25, .12, .25, 0, "cylinder"); }
            if (kind === "arcade") { for (const x of [-w * .37, w * .37]) local("pink", x, localHeightAt(b.x,b.z) + base * .57, front + .28, .14, base * .66, .12); local("cyan", 0, localHeightAt(b.x,b.z) + base - .55, front + .25, w * .7, .13, .12); }
        }
        if (isMarket) {
            for (const s of data.stalls || []) {
                // Face the open pedestrian lane. Original stall footprint is unchanged.
                if(assets?.place("stall",s.x,localHeightAt(s.x,s.z),s.z,s.w,s.d,2.7,s.x<0?Math.PI/2:-Math.PI/2)) {
                    importedStalls.add(s.id);
                    // Preserve the shop name on the lane-facing side.
                    const side=s.x<0?1:-1;
                    add(sign(s.name,"#ffe2b5"),"sign",s.x+side*.84,localHeightAt(s.x,s.z)+2.19,s.z,1.75,.40,1,side*Math.PI/2);
                    continue;
                }
                box(s.palette, s.x, localHeightAt(s.x,s.z) + 1.15, s.z, s.w, 1.6, s.d); box("ink", s.x, localHeightAt(s.x,s.z) + .12, s.z, s.w + .2, .15, s.d + .2); box("roof", s.x, localHeightAt(s.x,s.z) + 2.1, s.z, s.w + .45, .26, s.d + .45);
                for (const dx of [-s.w / 2 + .24, s.w / 2 - .24]) for (const dz of [-s.d / 2 + .24, s.d / 2 - .24]) box("ink", s.x + dx, localHeightAt(s.x,s.z) + 1.05, s.z + dz, .16, 2.05, .16);
                const key = sign(s.name, hash(s.id) > .5 ? "#88f4dd" : "#ffd58d"); add(key, "sign", s.x, localHeightAt(s.x,s.z) + 2.7, s.z + s.d / 2 + .08, s.w, .75, 1, 0);
                flat(hash(s.id) > .5 ? "cyanPool" : "pool", s.x, localHeightAt(s.x,s.z) + .12, s.z + .1, 3.7, 3.4);
            }
            // Lanterns hang as a connected canopy, not an isolated string every block.
            for(const [j,z] of [15,8,1,-7,-15,-24,-31,-38,-47,-54,-64,-72,-81,-90,-100].entries()){
                const points=[];for(let i=0;i<=24;i++){const x=-10+i*20/24;points.push(new T.Vector3(x,9.35-1.05*(1-(x/10)**2),z));}
                group.add(new T.Line(new T.BufferGeometry().setFromPoints(points),m.wire));
                for(let i=0;i<9;i++){
                    const x=-8+i*2,y=9.35-1.05*(1-(x/10)**2),k=(i+j)%4===0?'pink':'marketWarm';
                    cyl('marketDark',x,y-.22,z,.055,.44);orb(k,x,y-.98,z,.52,.72,.52);cyl('marketGold',x,y-.48,z,.31,.11);cyl('marketGold',x,y-1.22,z,.29,.09);
                    for(let t=0;t<3;t++)cyl('marketRed',x,y-.76-t*.15,z,.50-.05*Math.abs(t-1),.026);
                }
            }
            // Vermilion gateway. The sign faces the southern spawn and the road stays open.
            for(const z of [22,-58]){
                const side=z===22?7:6.6;
                for(const x of [-side,side]){cyl('marketRed',x,2.65,z,.82,5.3);cyl('marketDark',x,.24,z,1.13,.48);cyl('marketGold',x,4.85,z,.9,.20);}
                box('marketRed',0,5.25,z,side*2+1.4,.48,.68);box('marketRoof',0,5.85,z,side*2+2.5,.55,1.65);box('marketGold',0,5.54,z,side*2+1.6,.12,1.0);
                add(marketSign(z===22?'NIGHT MARKET':'LANTERN COURT',z===22?'FOOD  •  MUSIC  •  STORIES':'FOLLOW THE MOON','ramen'),'sign',0,4.74,z+.40,5.6,1.05,1);
                for(const x of [-side+1.5,side-1.5]){orb('marketWarm',x,4.45,z,.65,.82,.65);cyl('marketGold',x,4.88,z,.42,.12);}
            }
            // Flower court is a visible landmark; all planters have registered collision footprints.
            for(const [x,z] of [[-10,-78],[10,-81],[-10,-87],[10,-87]]){
                box('marketWood',x,.40,z,2.85,.68,2.85);box('soil',x,.78,z,2.62,.12,2.62);
                for(let i=0;i<10;i++){const a=i*Math.PI*2/10;orb('marketLeaf',x+Math.cos(a)*.95,1.02,z+Math.sin(a)*.95,.78,.70,.78);orb(i%2?'marketBlossom':'flower2',x+Math.cos(a)*.95,1.37,z+Math.sin(a)*.95,.36,.33,.36);}
                flat('pool',x,.22,z,5,5);
            }
            // Large moon lantern suspended over the blossom courtyard.
            for(const x of [-10,10]){cyl('marketWood',x,4.35,-87,.30,7.2);cyl('marketGold',x,7.9,-87,.50,.23);}
            const moonWire=[];for(let i=0;i<=24;i++){const x=-10+i*20/24;moonWire.push(new T.Vector3(x,8.0-.65*(1-(x/10)**2),-87));}group.add(new T.Line(new T.BufferGeometry().setFromPoints(moonWire),m.wire));
            orb('marketWarm',0,6.45,-87,2.4,1.9,2.4);cyl('marketGold',0,7.34,-87,.65,.16);cyl('marketGold',0,5.55,-87,.72,.16);
            for(let i=0;i<5;i++){const y=5.8+i*.31;const r=2.4*Math.sqrt(Math.max(.05,1-((y-6.45)/.95)**2));cyl('marketRed',0,y,-87,r+.03,.043);}
            flat('pool',0,.23,-87,10,10);
        } else if (isPromenade) {
            for (const z of [13, -16, -38, -62, -99]) for (const x of [-5.9, 5.9]) { cyl("ink", x, 2.05, z, .18, 4.1); box("ink", x, 4.12, z, .75, .18, .75); orb("amber", x, 3.96, z, .45, .32, .45); flat("pool", x, .11, z, 8, 8); }
            for (const z of [-1, -20, -42, -56]) {
                for (let i = 0; i < 24; i++) { const x = -9 + i * .75, xx = x + .75, y = 6.9 - .9 * Math.cos(x * Math.PI / 18), yy = 6.9 - .9 * Math.cos(xx * Math.PI / 18); const g = new T.BufferGeometry().setFromPoints([new T.Vector3(x, y, z), new T.Vector3(xx, yy, z)]); group.add(new T.Line(g, m.wire)); }
                for (let x = -6; x <= 6; x += 3) { const y = 6.9 - .9 * Math.cos(x * Math.PI / 18); cyl("ink", x, y - .22, z, .055, .44); orb(x === 0 ? "pink" : "amber", x, y - .58, z, .48, .62, .48); }
            }
            for (const x of [-5.7, 5.7]) { cyl("ink", x, 1.9, -67, 1.1, 3.8); cyl("trim", x, .25, -67, 1.45, .5); cyl("amber", x, 3.76, -67, 1.15, .18); }
            mesh(new T.TorusGeometry(5.7, .32, 10, 48, Math.PI), "roof", 0, 3.8, -67); mesh(new T.TorusGeometry(5.7, .085, 8, 48, Math.PI), "cyan", 0, 3.8, -66.70);
            const gate = new T.Mesh(new T.PlaneGeometry(5, 1.15), m[sign("MOON PLAZA", "#a4f5de")]); gate.position.set(0, 8.0, -66.59); group.add(gate);
        }
        if(!isMarket&&!isPromenade) {
            for(const z of [14,-18,-40,-76,-102]) for(const x of [-5.8,5.8]) {cyl("ink",x,2.1,z,.18,4.2);orb("amber",x,4.25,z,.55,.4,.55);flat("pool",x,.11,z,7,7);}
            const name=data.variant==='harbor'?marketSign('MOON HARBOR','WELCOME TO THE WATERFRONT','tea'):sign(data.label,"#a4f5de");
            for(const x of [-6.4,6.4]) cyl("ink",x,2.3,22,.35,4.6);
            box("roof",0,4.6,22,13,.4,.6);
            add(name,"sign",0,4.7,22.35,7,1.15,1);
        }
        for (const [i, t] of data.trees.entries()) {
            const [x, z] = t.pt, y = localHeightAt(x, z), size = isMarket ? .85 + hash(i * 19) * .3 : 1;
            if (!isMarket) { cyl("trim", x, y + .25, z, 2.1, .50); cyl("soil", x, y + .52, z, 1.88, .08); }
            cyl("wood", x, y + 1.75, z, .26, 2.65);
            for (let j = 0; j < 5; j++) { const a = j * Math.PI * 2 / 5; orb((isMarket&&i>=6?["marketBlossom","flower","marketLeaf"]:["leaf", "leaf2", "leaf3"])[j % 3], x + Math.cos(a) * .95 * size, y + 3.25 + hash(i + j) * .85, z + Math.sin(a) * .95 * size, 2.3 * size, 2.7 * size, 2.3 * size); }
        }
        if (isPromenade) {
            const fy = localHeightAt(-5.8, -91) + .105; cyl("trim", -5.8, fy + .37, -91, 7.6, .64); cyl("water", -5.8, fy + .72, -91, 6.8, .12); cyl("roof", -5.8, fy + .94, -91, 1.35, .5); cyl("cyan", -5.8, fy + 1.32, -91, 1.9, .13);
            for (const [x, z] of [[-8.5, -85], [8.5, -85], [-8.5, -100], [8.5, -100]]) { const y = localHeightAt(x, z) + .105; box("wood", x, y + .72, z, 3, .18, .8); box("wood", x, y + 1.18, z + .35, 3, .63, .14); for (const d of [-1, 1]) box("ink", x + d, y + .33, z, .14, .66, .65); }
            for (const side of [-1, 1]) for (let z = -84; z >= -102; z -= 3) { const x = side * 9.5, y = localHeightAt(x, z) + .105; box("ink", x, y + .10, z, .3, .2, 1.9); box("cyan", x, y + .21, z, .12, .045, 1.6); }
            for (const z of [-9, -3]) { cyl("ink", -6.2, .65, z, .14, 1.3); cyl("trim", -6.2, 1.35, z, 1.45, .14); orb("rose", -6.2, 1.5, z, .24, .24, .24); }
            for (const [z, k] of [[-14, "rose"], [-11.8, "jade"]]) { box(k, 7.2, 1.15, z, 1.05, 2.3, 1.55); box("ink", 6.64, 1.42, z, .08, 1.15, 1.25); box("cyan", 6.58, 1.52, z, .05, .79, 1.02); box("amber", 6.58, .44, z, .05, .19, .68); flat("cyanPool", 6.5, .12, z, 3.8, 3); }
        }
        // Street vignettes are batched by material and shape, like the existing architecture.
        for(const p of data.details||[]) {
            const {x,z,w,d,type}=p,y=localHeightAt(x,z);
            const model=detailModels[type];
            const maxHeight=type==='signal'?5:(type==='marketSeat'||type==='cafeSeat'?3.6:3);
            // Preserve the procedural vignette whenever a local model is unavailable.
            if(model && assets?.place(model,x,y,z,w,d,maxHeight,x<0?Math.PI/2:-Math.PI/2)) continue;
            const B=(k,a,b,c,sx,sy,sz,r=0)=>box(k,x+a,y+b,z+c,sx,sy,sz,r);
            const C=(k,a,b,c,sx,sy)=>cyl(k,x+a,y+b,z+c,sx,sy);
            const O=(k,a,b,c,sx,sy,sz)=>orb(k,x+a,y+b,z+c,sx,sy,sz);
            B(type==='cargo'?'wood':'pavement',0,.085,0,w,.14,d);
            const bench=(a,c)=>{B('wood',a,.73,c,2.6,.18,.7);B('wood',a,1.14,c+.28,2.6,.55,.13);for(const q of [-.9,.9])B('ink',a+q,.36,c,.16,.72,.56);};
            const pot=(a,c,color='flower')=>{C('ceramic',a,.35,c,.72,.65);C('soil',a,.68,c,.62,.08);O('leaf',a,.95,c,.75,.70,.75);for(let j=0;j<3;j++)O(color,a+(j-1)*.22,1.3,c,.30,.26,.30);};
            const crate=(a,b,c,k)=>{B(k,a,b,c,1.22,.85,1.1);for(const q of [-.48,.48])B('trim',a+q,b,c+.56,.09,.85,.06);B('darkWood',a,b+.34,c+ .56,1.22,.09,.06);};
            if(type==='cargo') {
                crate(-1.6,.55,0,'wood');crate(-1.6,1.4,0,'wood');crate(-.15,.55,.25,'ochre');
                for(const a of [1.1,1.85]){C('copper',a,.65,-.3,.68,1.18);for(const h of [.28,.96])C('ink',a,h,-.3,.72,.085);}
                B('roof',.5,.20,.9,2.8,.12,.32);
            } else if(type==='dockseat'||type==='gardenSeat'||type==='cafeSeat'||type==='marketSeat') {
                bench(0,.8);pot(-w/2+.5,-.65);pot(w/2-.5,-.65,'flower2');
                C('ink',0,.59,-.60,.19,1.12);C('trim',0,1.18,-.60,1.25,.12);
                C('ceramic',-.22,1.31,-.6,.22,.20);C('rose',.18,1.30,-.65,.18,.16);
                if(type==='cafeSeat'||type==='marketSeat'){C('ink',0,1.8,-.60,.11,3.2);mesh(new T.CylinderGeometry(.13,1.35,.72,12),'fabric',x,y+3.1,z-.60);}
            } else if(type==='botanical') {
                B('trim',0,.30,0,w-.5,.45,d-.6);B('soil',0,.56,0,w-.75,.12,d-.85);
                for(let j=0;j<9;j++){const a=(j%3-1)*1.3,c=(Math.floor(j/3)-1)*.9;O('leaf',a,.96,c,1.1,.95,.9);for(let k=0;k<4;k++)O(j%2?'flower':'flower2',a+Math.cos(k*1.57)*.25,1.46,c+Math.sin(k*1.57)*.25,.36,.33,.36);}
                B('ink',0,1.55,d/2-.3,1.4,.62,.12);add(sign('BOTANICAL LAB','#c1f3a5'),'sign',x,y+1.55,z+d/2-.22,1.35,.55,1);
            } else if(type==='terminal'||type==='signal') {
                C('ink',0,.28,0,2.1,.48);C('towerMetal',0,1.05,0,.95,1.6);C('cyan',0,.55,0,1.08,.12);
                B('ink',0,2.25,0,1.75,1.1,.46);B('screen',0,2.26,.25,1.5,.85,.06);
                for(let j=0;j<3;j++)B('white',-.32,2.06+j*.22,.29,.65-j*.12,.04,.025);
                if(type==='signal'){C('towerMetal',0,3.3,0,.24,1.5);O('pink',0,4.27,0,.65,.65,.65);mesh(new T.TorusGeometry(.85,.055,8,24),'cyan',x,y+4.25,z);}
                flat('cyanPool',x,y+.17,z,3,3);
            } else if(type==='display') {
                B('wood',0,.6,0,w-.2,1.05,d-.4);B('trim',0,1.16,0,w,.12,d-.25);
                for(let a=-.8;a<=.81;a+=.4)for(let c=-.45;c<=.46;c+=.45)O(a>0?'fruit':'berry',a,1.38,c,.29,.30,.29);
            } else if(type==='courtyard') {
                bench(0,1.15);for(const a of [-1.6,1.6])pot(a,-.75);
                C('trim',0,.34,-.6,1.6,.5);C('water',0,.63,-.6,1.35,.09);C('ceramic',0,.92,-.6,.23,.55);
            } else if(type==='cycle') {
                for(const a of [-1,1]){for(const q of [-.65,.65]){mesh(new T.TorusGeometry(.45,.065,8,20),'ink',x+a+q,y+.50,z);C('towerMetal',a+q,.5,0,.12,.14);}
                    B('jade',a,.72,0,1.1,.14,.12);B('roof',a-.3,1.04,0,.42,.12,.25);B('ink',a+.55,.85,0,.11,.73,.11);B('ink',a+.55,1.25,0,.13,.12,.65);}
            } else if(type==='mail') {
                C('ink',0,.65,0,.22,1.2);B('coral',0,1.35,0,1.3,.75,.85);B('ink',0,1.5,.44,.7,.10,.045);B('trim',0,1.16,.45,.60,.27,.04);pot(.65,-.6);
            }
        }
        // Small street-level details on the existing market stalls; all contained within their footprint.
        if(isMarket) for(const s of data.stalls||[]) {
            if(importedStalls.has(s.id)) continue;
            const y=localHeightAt(s.x,s.z);
            box('ink',s.x,y+1.36,s.z+s.d/2+.015,s.w-.32,.66,.06);
            for(let i=0;i<5;i++) {const x=s.x+(i-2)*.48;orb(i%2?'fruit':'berry',x,y+1.43,s.z+s.d/2+.06,.28,.28,.13);}
            for(let i=0;i<8;i++)box(i%2?'trim':'fabric',s.x+(i-3.5)*s.w/8,y+2.30,s.z+s.d/2+.15,s.w/8,.29,.16);
        }
        // A silhouette band only at the city's exterior, avoiding buildings inside other chunks.
        const col=data.col,row=data.row;
        for(const side of [-1,1]) {
            if(col===side) for(let i=0;i<7;i++) {
                const x=side*(114+hash(i+data.seed)*8),z=-130+i*28,h=20+hash(i*31+data.seed)*30;
                box("far",x,h/2,z,14,h,21);box("roof",x,h+.2,z,14.4,.4,21.4);
                for(let k=0;k<Math.floor(h/5);k++) if(k%2===0) box("amber",x-side*7.1,3+k*4,z,.10,1.2,2.2);
            }
            if(row===side) for(let i=0;i<7;i++) {
                const x=-90+i*30,z=side<0?-161:73,h=20+hash(i*13+data.seed)*27;
                box("far",x,h/2,z,19,h,13);box("roof",x,h+.2,z,19.5,.4,13.4);
            }
        }
        if (merge) mergeStatic(T,group,merge);
        const dummy = new T.Object3D();
        const ground = new Set(["road","plaza","pavement","soil","line","far","marketStone","curb","roadJoint","harborStone"]);
        for (const {k,shape,items} of batches.values()) {
            if (!geometry.has(shape)) {
                let g;
                if (shape==="cylinder") g=new T.CylinderGeometry(.5,.5,1,12);
                else if (shape==="sphere") g=new T.IcosahedronGeometry(.5,1);
                else if (shape==="sign" || shape==="flat") {
                    g=new T.PlaneGeometry(1,1);
                    if (shape==="flat") g.rotateX(-Math.PI/2);
                } else g=new T.BoxGeometry(1,1,1);
                geometry.set(shape,g);
            }
            // Keep instance bounds local so pavement and distant facades cull independently.
            const cells=new Map();
            for (const item of items) {
                const cell=shape==="flat" || ground.has(k) ? "surface" : Math.floor(item.x/90)+","+Math.floor(item.z/90);
                if (!cells.has(cell)) cells.set(cell,[]);
                cells.get(cell).push(item);
            }
            for (const instances of cells.values()) {
                const mesh = new T.InstancedMesh(geometry.get(shape),m[k],instances.length);
                instances.forEach((p,i)=>{
                    dummy.position.set(p.x,p.y,p.z);
                    dummy.scale.set(p.w,p.h,p.d);
                    dummy.rotation.set(0,p.yaw,0);
                    dummy.updateMatrix();
                    mesh.setMatrixAt(i,dummy.matrix);
                });
                mesh.computeBoundingSphere();
                mesh.userData.cyberAssetShared=true;
                const solid=shape!=="flat" && shape!=="sign";
                mesh.castShadow=m.visual.shadows && solid && !ground.has(k) && !m[k].userData.cyberGlow &&
                    (shape==="box" ? instances.some(p=>p.h>1.3 && (p.d>.25 || p.w>.25)) : k==="wood" || k==="ink");
                mesh.receiveShadow=m.visual.shadows && solid && !m[k].userData.cyberGlow;
                if (shape==="flat") mesh.renderOrder=2;
                group.add(mesh);
            }
        }
        assets?.flush(group,m.visual.shadows);
        return group;
    }
    function mergeStatic(T,group,merge) {
        const sets=new Map();
        group.updateMatrixWorld(true);
        group.traverse(object=>{
            if (!(object.isMesh || object.isLine) || !object.geometry || object.material.transparent && object.isMesh) return;
            const position=object.geometry.getAttribute("position");
            if (!position || position.count<2) return;
            const id=object.isLine ? "line"+object.material.id :
                [object.material.id,object.castShadow,object.receiveShadow,Math.floor(object.position.x/70),Math.floor(object.position.z/70),
                    Object.keys(object.geometry.attributes).sort().join(",")].join("/");
            if (!sets.has(id)) sets.set(id,[]);
            sets.get(id).push(object);
        });
        // Collect the children before removing their source meshes so edge transforms are baked correctly.
        const removed=[];
        for (const objects of sets.values()) {
            if (objects.length<2 && !objects[0].isLine) continue;
            const source=objects[0];
            const geometries=objects.map(object=>{
                const g=object.geometry;
                if (object.isLine && !object.isLineSegments) {
                    const p=g.getAttribute("position"), coords=[];
                    for(let i=1;i<p.count;i++) coords.push(p.getX(i-1),p.getY(i-1),p.getZ(i-1),p.getX(i),p.getY(i),p.getZ(i));
                    return new T.BufferGeometry().setAttribute("position",new T.Float32BufferAttribute(coords,3))
                        .applyMatrix4(object.matrixWorld);
                }
                return (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(object.matrixWorld);
            });
            const combined=merge(geometries);
            geometries.forEach(g=>g.dispose());
            if (!combined) continue;
            const mesh=source.isLine ? new T.LineSegments(combined,source.material) : new T.Mesh(combined,source.material);
            mesh.castShadow=source.castShadow;
            mesh.receiveShadow=source.receiveShadow;
            group.add(mesh);
            removed.push(...objects);
        }
        const discard=new Set(removed);
        for (const item of removed) {
            for (const child of [...item.children]) if (!discard.has(child)) group.attach(child);
            item.removeFromParent();
            item.geometry.dispose();
        }
    }
    return { BOUNDS, heightAt, insideOrNear, createCity, zoneAt, gemPosition, createMaterials, buildDistrict };
})();