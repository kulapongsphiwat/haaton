'use strict';
const $=id=>document.getElementById(id), {org,logoOrgs,rows,news=[],schools,directories=[],directoryIssues={},businessEntryLabels}=JSON.parse($('catalog').textContent);
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(id,cls='')=>'<svg class="ic '+cls+'" aria-hidden="true"><use href="#'+id+'"/></svg>';
const correctionMail=name=>'mailto:me@wirisr.com?subject='+encodeURIComponent('หาทุน — แจ้งแก้ไข '+name);
const ext=(href,label,cls='link')=>'<a class="'+cls+'" href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
const formatTH=s=>{if(!s)return 'ไม่ระบุ';const [y,m,d]=s.split('-').map(Number);return d+' '+['','ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'][m]+' '+(y+543)};
const thaiClock=()=>new Date(Date.now()+25200000).toISOString().slice(0,16);
let now=thaiClock();
function period(g){
 if(g.kind)return {state:({rolling:'เปิดรับ',recheck:'รอตรวจสอบ',source_only:'แหล่งติดตาม'})[g.kind],days:Infinity,start:'',end:g.reference||'',kind:g.kind};
 const idx=g.rounds.findIndex(([,end,t])=>t?now<end+'T'+t:now.slice(0,10)<=end);
 const [start,end,time]=g.rounds.at(idx);
 const state=idx<0?'ปิดรับแล้ว':start&&start>now.slice(0,10)?'เร็ว ๆ นี้':g.announced?'แจ้งกำหนด':'เปิดรับ';
 return {start,end,time,state,days:(Date.parse(end)-Date.parse(now.slice(0,10)))/86400000}
}
const yearLabel=g=>g.year?' · ปี '+g.year:'';
const isUni=g=>schools.includes(g.org);
const hasAll=scope=>['abroad','research','schools','corporate'].includes(scope);
const isSchool=g=>Boolean(g.isSchool||!g.country&&/[ปมว]/.test(g.level||''));
const isCorporate=g=>Boolean(g.corporate);
const isSource=g=>['recheck','source_only'].includes(g.kind);
const abroad=g=>Boolean(g.country);
const locationOf=g=>g.country||g.destination||'ไทย';
const levels={'ป':'ประถมศึกษา','ม':'มัธยมศึกษา','ว':'สายอาชีพ','ร':'ฝึกอบรม','ต':'ปริญญาตรี','ท':'ปริญญาโท','อ':'ปริญญาเอก','บ':'อาจารย์และบุคลากร'};
const dept=g=>[g.unit,g.sponsor,g.campus,g.fields?.join(' '),org[g.org][3],...(g.study||[]).map(y=>'ปี'+y),...[...(g.level||'')].map(c=>levels[c]),({'ku':'มก เกษตร KU','psu':'มอ ม.สงขลานครินทร์ PSU','ssru':'สวนสุนันทา','kmitl':'KMITL ลาดกระบัง','kmutt':'บางมด มจธ','swu':'มศว SWU','tu':'มธ ธรรมศาสตร์','mu':'มมหิดล','cu':'จุฬาลงกรณ์ จุฬา'})[g.org]].filter(Boolean).join('|');
const sector=g=>g.sector||org[g.org][2];
const amount=g=>g.cap?g.cap.toLocaleString('en-US')+' บาท':g.capText||'ไม่ระบุ';
const norm=t=>String(t).normalize('NFC').toLowerCase().replace(/[\s.\-–_(),/​]/g,'');
const aliases=new Map([['มอ','psu'],['มธ','tu'],['มก','ku']]);
// Purpose and applicant group are independent. One grant may support several purposes.
const goals={
 domestic:{label:'ทุนการศึกษาในประเทศ',icon:'graduate',view:'all',title:'ทุนการศึกษา<span>ในประเทศ</span>',intro:'ทุนเรียนดี ทุนช่วยเหลือ และค่าเล่าเรียนสำหรับการศึกษาในไทย'},
 overseas:{label:'ทุนการศึกษาต่างประเทศ',icon:'globeIcon',view:'abroad',title:'ทุนการศึกษา<span>ต่างประเทศ</span>',intro:'เลือกประเทศและระดับการศึกษาที่ต้องการไปเรียน'},
 research:{label:'ทุนวิจัย',icon:'labIcon',view:'research',track:'วิจัย',title:'ทุน<span>วิจัย</span>',intro:'ทุนทำวิจัยสำหรับนักศึกษา นักวิจัย อาจารย์ และผู้ประกอบการ'},
 prototype:{label:'ทุนสำหรับพัฒนาต้นแบบผลิตภัณฑ์/บริการ',icon:'modelIcon',view:'research',track:'พัฒนาต้นแบบ',title:'ทุนพัฒนา<span>ต้นแบบ</span>',intro:'ทุนสร้างและทดสอบต้นแบบผลิตภัณฑ์หรือบริการ'},
 business:{label:'ทุนธุรกิจและสตาร์ทอัพ',icon:'caseIcon',view:'all',title:'ทุนธุรกิจ<wbr><span>และสตาร์ทอัพ</span>',intro:'กรองทุนตามสถานะการจดทะเบียน ณ วันสมัคร'},
 market:{label:'ทุนขยายตลาด',icon:'shopIcon',view:'all',title:'ทุน<span>ขยายตลาด</span>',intro:'ทุนสำหรับธุรกิจที่พร้อมนำสินค้าหรือบริการไปสู่ตลาดใหม่'},
 other:{label:'ทุนอื่นๆ',icon:'shapesIcon',view:'all',title:'ทุน<span>อื่นๆ</span>',intro:'ทุนพัฒนาทักษะ การประกวด และโครงการเพื่อสังคม'}
};
const goalEntries=Object.entries(goals);
function grantGoals(g){
 const list=[];
 if(abroad(g)||g.destination)list.push('overseas');
 if(g.alsoDomestic||(!abroad(g)&&!g.destination&&g.type==='การศึกษา'))list.push('domestic');
 for(const [key,goal] of goalEntries)if(goal.track&&g.tracks.includes(goal.track))list.push(key);
 // A business applicant can receive an innovation, research or social grant.
 if(g.type==='ธุรกิจ'||g.businessEntry)list.push('business');
 if(g.marketExpansion)list.push('market');
 return list.length?list:['other'];
}
const audiences={
 students:['นักเรียน/นักศึกษา','graduate',['นักเรียน','นักศึกษา']],
 entrepreneurs:['ผู้ประกอบการ','caseIcon',['ผู้ประกอบการ','สตาร์ทอัพ']],
 private:['เอกชน','officeIcon',['เอกชน']],
 faculty:['อาจารย์','teachIcon',['อาจารย์']]
};
for(const g of rows){
 const roles=new Set([...g.who,...(g.roles||[])]);
 g.audiences=Object.keys(audiences).filter(k=>audiences[k][2].some(role=>roles.has(role)));
 g.tracks=[...new Set([...(g.type==='วิจัย'?['วิจัย']:[]),...(g.tracks||[])])];
 g.goals=grantGoals(g);
}
const textIndex=new Map(rows.map(g=>[g.id,norm([g.name,...g.goals.map(k=>goals[k].label),...g.tracks.map(x=>'ทุน'+x),...g.audiences.map(k=>'ทุนสำหรับ'+audiences[k][0]),...org[g.org].slice(0,4),g.org,g.type,businessEntryLabels[g.businessEntry],g.goals.includes('business')?'ทุนธุรกิจ SME เอสเอ็มอี startup สตาร์ทอัพ':'',g.who.join(' '),g.forWhom,g.nat,g.year||"",g.year?g.year-543:"",dept(g),g.purpose,g.eligibility,g.note,g.keywords,g.aid,sector(g),locationOf(g),g.destinations?.join(" "),g.funding,g.access,g.country?'ทุนต่างประเทศ เรียนต่อต่างประเทศ คนไทย Thai':''].join('|'))]));
const uniq=list=>[...new Set(list)];
const choices=list=>uniq(list).filter(Boolean).map(x=>[String(x),String(x)]);
const alpha=(a,b)=>a.localeCompare(b,'th');
const orgOptions=Object.keys(org).sort((a,b)=>alpha(org[a][0],org[b][0])).map(k=>[k,org[k][0]]);
const overseas=rows.filter(abroad);
const countries=uniq(overseas.flatMap(g=>[locationOf(g),...(g.destinations||[])])).filter(c=>c!=='ไทย').sort(alpha);
const keys={
 goal:['ประเภทที่สนใจ','grid',goalEntries.map(([k,g])=>[k,g.label])],
 audience:['กลุ่มผู้สมัคร','people',Object.entries(audiences).map(([k,[label]])=>[k,label])],
 track:['ลักษณะงาน','grid',[['วิจัย','ทุนวิจัย'],['พัฒนาต้นแบบ','ทุนพัฒนาต้นแบบ']]],
 country:['ประเทศ / พื้นที่','',choices(['ไทย',...countries])],
 funding:['รูปแบบทุน','coin',choices(overseas.map(g=>g.funding))],
 access:['เกณฑ์สัญชาติ','people',choices(overseas.map(g=>g.access))],
 registration:['การจดทะเบียน','officeIcon',Object.entries(businessEntryLabels)],
 who:['สถานะผู้สมัคร','people',choices(rows.flatMap(g=>g.who))],
 type:['ประเภททุน','grid',choices(rows.map(g=>g.type))],
 sector:['แหล่งทุน','bank',choices(rows.map(sector))],
 amount:['วงเงิน','coin',[['small','ไม่เกิน 50,000 บาท'],['mid','50,001–500,000 บาท'],['large','500,001–1,000,000 บาท'],['xl','มากกว่า 1,000,000 บาท'],['fees','ค่าเรียน / ค่าหน่วยกิต'],['fx','สิทธิ์ทุนต่างประเทศ'],['na','ไม่ระบุวงเงินรายคน']]],
 org:['หน่วยงาน','',orgOptions],
 school:['มหาวิทยาลัย','graduate',orgOptions.filter(([id])=>schools.includes(id))],
 field:['คณะ / สาขา','',choices(rows.flatMap(g=>g.fields||[]).sort(alpha))],
 campus:['วิทยาเขต','',choices(rows.map(g=>g.campus).filter(Boolean).sort(alpha))],
 level:['ระดับการศึกษา','',Object.entries(levels)],
 study:['ชั้นปี','',[1,2,3,4,5,6,7,8].map(n=>[String(n),'ปี '+n])],
 nat:['สัญชาติ / การถือหุ้น','',[['thai','บุคคลสัญชาติไทย'],['foreign','เปิดรับชาวต่างชาติ'],['shares','หุ้นไทยอย่างน้อย 51%'],['company','นิติบุคคลจดไทย'],['na','ไม่ระบุ']]],
 year:['ปีทุน (พ.ศ.)','',choices(rows.map(g=>g.year).sort((a,b)=>b-a))],
 deadline:['วันปิดรับ','',[['7','ภายใน 7 วัน'],['15','ภายใน 15 วัน'],['30','ภายใน 30 วัน'],['90','ภายใน 90 วัน']]],
 status:['สถานะ','',choices(['เปิดรับ','เร็ว ๆ นี้','ปิดรับแล้ว','แจ้งกำหนด','แหล่งติดตาม','รอตรวจสอบ'])]
};
let mode='all';
let filters={status:'เปิดรับ'},savedOnly=false,page=1,storeOK=true,saves=new Set(),timer;
try{saves=new Set(JSON.parse(localStorage.getItem('hatun:v1')||'[]').filter(id=>rows.some(g=>g.id===id)))}catch{storeOK=false}
const primary=['who','type','sector','amount'], researchFields=['track','type','sector','amount'], travel=['country','level','funding','access'], secondary=['country','funding','access','nat','org','year','deadline','status','school','field','level','study','campus'], university=['school','field','level','study'], perPage=10;
const businessFields=['registration','type','sector','amount'];
const businessView=()=>filters.goal==='business';
const extraKeys=()=>mode==='abroad'?['type','sector','org','year','deadline','status']:[mode==='research'?'who':'track',...(businessView()?['who']:mode==='all'?['registration']:[]),...(mode==='schools'?['who',...secondary.filter(x=>x!=='level')]:secondary)].filter(k=>!(mode==='uni'&&['country','funding','access'].includes(k))&&!(mode==='uni'&&(university.includes(k)||k==='org'))&&!(mode==='sources'&&['deadline','status'].includes(k)));

function combo(k,full=false){
 const [label,icon,baseOptions]=keys[k];
 const opts=k==='status' && !hasAll(mode) && !savedOnly ? baseOptions.slice(0,4)
   :mode==='abroad'&&k==='country'?baseOptions.filter(([id])=>id!=='ไทย')
   :mode==='abroad'&&['type','org','level','sector'].includes(k)?baseOptions.filter(([id])=>overseas.some(g=>k==='level'?g.level.includes(id):k==='sector'?sector(g)===id:g[k]===id))
   :businessView()&&k==='type'?baseOptions.filter(([id])=>rows.some(g=>g.goals.includes('business')&&g.type===id))
   :baseOptions;
 const value=filters[k]||'',current=opts.find(x=>x[0]===value)?.[1]||(full?'ทั้งหมด':label);
 return '<div class="combo '+(value?'active':'')+'">'+(icon?ic(icon):'')+'<span>'+esc(current)+'</span>'+ic('down','chev')+'<select data-key="'+k+'" aria-label="'+label+'"><option value="">'+(full?'ทั้งหมด':label+'ทั้งหมด')+'</option>'+opts.map(([key,name])=>'<option value="'+esc(key)+'" '+(key===value?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></div>'
}
function showControls(){
 const sources=mode==='sources';
 const catalogText={
 all:['ค้นหา<span>ทุน</span>','ทุนการศึกษา วิจัย และธุรกิจในไทย พร้อมทุนเรียนต่อต่างประเทศ'],
 abroad:['ทุน<span>ต่างประเทศ</span>','สำหรับคนไทยใน '+countries.filter(s=>s!=='หลายประเทศ').length+' ประเทศและพื้นที่ รวมถึงทุนหลายประเทศ'],
 uni:['ทุน<span>มหาวิทยาลัย</span>','ค้นหาทุนจากมหาวิทยาลัย คณะ และภาควิชาทั่วไทย'],
 schools:['ทุนโรงเรียน<span>และอาชีวะ</span>','ทุนระดับประถม มัธยม และอาชีวศึกษา รวมทุนที่โรงเรียนเสนอชื่อ'],
 corporate:['ทุนจาก<span>บริษัท</span>','ทุนของบริษัท ธนาคาร และมูลนิธิภาคธุรกิจ รวมช่องทางที่ยื่นผ่านสถานศึกษา'],
 research:['ทุนวิจัย<span>และต้นแบบ</span>','ค้นหาทุนทำวิจัย สร้างต้นแบบ และทดสอบผลิตภัณฑ์'],
 sources:['ติดตาม<span>ประกาศ</span>','รวมข่าวที่รอตรวจสอบและแหล่งทุนที่ยังไม่ยืนยันรอบรับสมัคร'],
 saved:['ทุนที่<span>บันทึก</span>','รายการที่คุณเก็บไว้ในเบราว์เซอร์นี้ รวมรอบที่ปิดรับแล้ว']
 }[savedOnly?'saved':mode];
 const selected=currentGoal(),choice=goals[selected];
 $('headline').innerHTML=choice?.title||catalogText[0];$('intro').textContent=choice?.intro||catalogText[1];
 $('goalLaunch').hidden=false;
 $('goalAction').textContent=choice?'เปลี่ยนประเภททุน':'เลือกประเภททุน';
 $('q').placeholder=mode==='abroad'?'ค้นหาประเทศ ชื่อทุน หรือมหาวิทยาลัย':mode==='uni'?'ค้นหามหาวิทยาลัย คณะ หรือสาขา':sources?'ค้นหาแหล่งทุนหรือประกาศ':'ค้นหาชื่อทุน หน่วยงาน หรือสาขาวิชา';
 const foreign=mode==='abroad';
 for(const name of ['largest','smallest']){
   const option=$('order').querySelector('option[value="'+name+'"]');
   if(option)option.hidden=foreign;
 }
 const fields=mode==='uni'?university:[];
 $('academics').hidden=!fields.length;
 $('academics').innerHTML=fields.map(k=>combo(k)).join('');
 $('abroadNote').hidden=!foreign;
 if(foreign)$('abroadNote').textContent='เวลาที่แสดงเป็นเวลาไทย (UTC+7) หากไม่ระบุเวลา โปรดตรวจวันที่และเขตเวลาจากประกาศต้นทาง';
 $('available').parentElement.hidden=sources;
 $('dateHead').textContent=sources?'สถานะ':savedOnly?'กำหนด / สถานะ':'ปิดรับสมัคร';
 $('order').parentElement.hidden=sources;
 const more=extraKeys().filter(k=>filters[k]&&!(k==='status'&&filters.status==='เปิดรับ')).length;
 $('filters').innerHTML=(foreign?travel:mode==='research'?researchFields:businessView()?businessFields:mode==='schools'?['level','type','sector','amount']:primary).map(k=>combo(k)).join('')+'<button class="control '+(more?'active':'')+'" data-do="more">'+ic('filter')+'ตัวกรองเพิ่มเติม'+(more?' ('+more+')':'')+'</button>';
 $('available').checked=filters.status==='เปิดรับ';
 const active=Object.keys(filters).filter(k=>k!=='audience'&&filters[k]&&!(k==='status'&&filters[k]==='เปิดรับ'));
 $('chips').innerHTML=active.map(k=>'<button class="chip" data-remove="'+k+'">'+esc(keys[k][2].find(x=>x[0]===filters[k])?.[1])+ic('close')+'</button>').join('')+(active.length?'<button class="link" data-do="reset">ล้างตัวกรอง</button>':'');
 $('saved').setAttribute('aria-pressed',savedOnly);
 document.querySelectorAll('[data-mode]').forEach(e=>{e.classList.toggle('current',!savedOnly&&mode===e.dataset.mode);if(!savedOnly&&mode===e.dataset.mode)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current')})
}
function matching(ignoreStatus=false, scope=mode,skipAudience=false){
 const q=$('q').value.trim().split(/\s+/).map(norm).filter(Boolean),f=filters;
 const hits=rows.filter(g=>{
  if(savedOnly&&!saves.has(g.id))return false;
  if(!savedOnly&&(scope==='schools'?!isSchool(g):scope==='corporate'?!isCorporate(g):scope==='research'?!g.tracks.length:scope==='abroad'?!abroad(g)&&!(f.goal==='overseas'&&g.destination):scope==='sources'?!isSource(g):isSource(g)||scope==='uni'&&!isUni(g)))return false;
  if(f.goal&&!g.goals.includes(f.goal))return false;
  if(f.registration&&g.businessEntry!==f.registration)return false;
  if(f.track&&!g.tracks.includes(f.track))return false;
  if(!skipAudience&&f.audience&&!g.audiences.includes(f.audience))return false;
  if(f.country&&locationOf(g)!==f.country&&!g.destinations?.includes(f.country)&&!(g.alsoDomestic&&f.country==='ไทย')||f.funding&&g.funding!==f.funding||f.access&&g.access!==f.access)return false;
  if(f.school&&g.org!==f.school||f.campus&&g.campus!==f.campus||f.field&&!g.fields?.includes(f.field)||f.level&&!g.level?.includes(f.level))return false;
  if(f.study&&!g.allYears&&!g.study?.includes(+f.study))return false;
  if(!q.every(x=>{const exact=aliases.get(x);return exact?g.org===exact:textIndex.get(g.id).includes(x)}))return false;
  if(f.who&&!g.who.includes(f.who)||f.type&&g.type!==f.type&&!(f.type==='ธุรกิจ'&&g.goals.includes('business'))||f.org&&g.org!==f.org||f.sector&&sector(g)!==f.sector||f.year&&String(g.year)!==f.year)return false;
  if(f.amount==='fees'?!/ค่าเรียน|ค่าเล่าเรียน|ค่าหน่วยกิต|ค่าลงทะเบียน|100%/.test(g.capText+' '+g.aid):f.amount&&(g.cap==null?(g.country&&g.capText?'fx':'na'):g.cap<=50000?'small':g.cap<=500000?'mid':g.cap<=1000000?'large':'xl')!==f.amount)return false;
  if(f.nat&&!({thai:abroad(g)||g.nat.startsWith('สัญชาติไทย')||['คนไทยสมัครได้','ไทยและผู้มีสถานะพิเศษตามเกณฑ์','ไทยอยู่ในกลุ่มที่รับ'].includes(g.nat)||g.nat.startsWith('บุคคลไทย')||['ทุกสัญชาติ','ไทยและต่างชาติแยกแบบฟอร์ม','สัญชาติในเอเชีย รวมไทย'].includes(g.nat),foreign:abroad(g)&&g.nat!=='สัญชาติไทย'||['ทุกสัญชาติ','ชาวต่างชาติ','ไทยและต่างชาติแยกแบบฟอร์ม','สัญชาติในเอเชีย รวมไทย'].includes(g.nat),shares:g.nat.includes('หุ้นไทย'),company:['องค์กรจดทะเบียนในไทยสมัครได้','นิติบุคคลจดไทย'].includes(g.nat)||g.businessEntry==='registered'||g.id==='ted-youth-27-1-psru',na:g.nat==='ไม่ระบุ'})[f.nat])return false;
  const p=period(g);
  return (ignoreStatus||!f.status||f.status===p.state)&&(!f.deadline||p.state==='เปิดรับ'&&p.days<=Number(f.deadline))
 });
 const byDate=(a,b)=>{const pa=period(a),pb=period(b),order={'เปิดรับ':0,'เร็ว ๆ นี้':1,'แจ้งกำหนด':1.5,'ปิดรับแล้ว':2,'รอตรวจสอบ':3,'แหล่งติดตาม':4};return order[pa.state]-order[pb.state]||Number(pa.kind==='rolling')-Number(pb.kind==='rolling')||(pa.state==='ปิดรับแล้ว'?-1:1)*(pa.end+(pa.time||'23:59')).localeCompare(pb.end+(pb.time||'23:59'))};
 const sort=$('order').value;
 return hits.sort((a,b)=>{
  if(sort==='name')return a.name.localeCompare(b.name,'th');
  if(sort==='recent')return (period(b).start||'').localeCompare(period(a).start||'')||byDate(a,b);
  if(sort==='largest'||sort==='smallest')return Number(!a.cap)-Number(!b.cap)||(sort==='largest'?b.cap-a.cap:a.cap-b.cap)||byDate(a,b);
  return byDate(a,b)
 })
}
const branded=new Set(logoOrgs);
function badge(k){
 if(branded.has(k))return '<span class="badge hasLogo" aria-hidden="true" data-org="'+k+'"></span>';
 return '<span class="badge" aria-hidden="true" data-org="'+k+'" style="color:'+org[k][4]+'">'+esc(org[k][3])+'</span>'
}
function tag(g){
 const business=g.businessEntry&&(g.type==='นวัตกรรม'||filters.type==='ธุรกิจ');
 const label=mode==='research'?g.tracks.join(' / '):business?'ธุรกิจ':g.type;
 const sub=mode==='research'?!g.tracks.includes(g.type):label!==g.type;
 return '<span class="tag'+(mode==='research'?' track':'')+'" data-type="'+esc(label)+'">'+esc(label)+'</span>'+(sub?'<small>'+esc(g.type)+'</small>':'')
}
function due(p){return p.kind==='rolling'?'รับตลอดปี':p.kind==='recheck'?'รอตรวจสอบ':p.kind==='source_only'?'แหล่งติดตาม':formatTH(p.end)}
function deadline(p){
 if(p.kind)return '<small class="stateHint">'+({rolling:'ตามเงื่อนไขหลักสูตร',recheck:'ตรวจประกาศก่อนยื่น',source_only:'ยังไม่ยืนยันรอบ'})[p.kind]+'</small>';
 if(p.state==='แจ้งกำหนด')return '<small class="closed">ตรวจวันเปิดรับ</small>';
 if(p.state!=='เปิดรับ')return '<small class="closed">'+(p.state==='เร็ว ๆ นี้'?'เปิด '+formatTH(p.start):'ปิดรับแล้ว')+'</small>';
 const rem=p.days===0?'ปิดวันนี้':p.days===1?'ปิดพรุ่งนี้':'เหลือ '+p.days+' วัน';
 return '<small class="'+(p.days<=14?'urgent':'')+'">'+(p.days<=14?ic('clock'):'')+rem+(p.time?' · '+p.time:'')+'</small>'
}
function saveButton(g,detail=false){const hit=saves.has(g.id),txt=hit?'ยกเลิกบันทึก':'บันทึกทุน';return '<button class="'+(detail?'control saveDetail':'save')+'" data-save="'+g.id+'" aria-pressed="'+hit+'" aria-label="'+txt+' '+esc(g.name)+'" title="'+txt+'">'+ic('book')+(detail?hit?'บันทึกแล้ว':'บันทึกทุน':'')+'</button>'}
const place=g=>g.country||g.destination?'<span class="destination">'+esc(locationOf(g))+'</span>':'';
function entryLabel(g){
 return g.businessEntry?'<strong class="entry">'+esc(businessEntryLabels[g.businessEntry])+'</strong>':'';
}
function earlyWarning(g,p){
 return g.earlyClose&&p.state==='เปิดรับ'?'<small class="urgent">'+esc(g.earlyClose)+'</small>':''
}
function row(g){const p=period(g);return '<tr data-id="'+g.id+'" class="'+(p.kind||'')+'"><td><div class="grant">'+badge(g.org)+'<div><button class="title" data-detail="'+g.id+'">'+esc(g.name)+'</button><div class="meta">'+place(g)+ext(g.sourceNotice?g.evidence:g.link,esc(org[g.org][0])+ic('link'),'agency')+(g.sourceNotice?' · <b class="urgent">ประกาศขัดข้อง</b>':'')+' · '+esc(sector(g))+yearLabel(g)+(g.amendment?' · <b class="urgent">ขยายเวลา</b>':'')+'</div></div></div></td><td>'+tag(g)+(g.funding?'<small>'+esc(g.funding)+'</small>':'')+'</td><td>'+entryLabel(g)+esc(g.forWhom)+'<small>'+esc(g.nat==='ไม่ระบุ'?'ไม่ระบุสัญชาติ':g.nat)+'</small></td><td><span class="amt">'+esc(amount(g))+'</span><small>'+esc(g.aid)+'</small></td><td>'+due(p)+deadline(p)+earlyWarning(g,p)+(g.dueFor?'<small class="stage">'+esc(g.dueFor)+'</small>':'')+'</td><td>'+saveButton(g)+'</td></tr>'}
function drawAudiences(candidates){
 const bar=$('audiences');
 bar.hidden=mode==='abroad';
 if(bar.hidden)return;
 const groups=[['all',['ทั้งหมด','']],...Object.entries(audiences)];
 const active=filters.audience||'all';
 const html='<strong>ทุนสำหรับ</strong>'+groups.map(([key,[label,icon]])=>{
  const count=key==='all'?candidates.length:candidates.filter(g=>g.audiences.includes(key)).length;
  return '<button data-audience="'+key+'" aria-pressed="'+(key===active)+'" aria-label="ทุนสำหรับ'+(key==='all'?'ทุกกลุ่ม':label)+'" title="'+count+' รายการ">'+(icon?ic(icon):'')+label+'<span>'+count+'</span></button>';
 }).join('');
 if(bar.innerHTML!==html)bar.innerHTML=html;
}
function currentGoal(){
 return filters.goal||(mode==='research'&&filters.track?goalEntries.find(([,item])=>item.track===filters.track)?.[0]:'');
}
function goalFilters(key){
 const goal=goals[key],f=goal.track?{track:goal.track}:{goal:key};
 if(openCount(key))f.status='เปิดรับ';
 return f;
}
function openCount(key){return rows.filter(g=>g.goals.includes(key)&&period(g).state==='เปิดรับ').length}
// Only suppress the welcome dialog for this tab. Saved grants remain in localStorage.
const visitKey='hatun:chooser:session';
function firstVisit(){
 const route=window.location?.hash||'';
 if(route&&route!=='#home'&&route!=='#')return false;
 try{return !sessionStorage.getItem(visitKey)}catch{return true}
}
function rememberVisit(){
 try{sessionStorage.setItem(visitKey,'seen')}catch{/* Storage is optional. */}
}
function chooseGoal(){
 const current=currentGoal();
 $('goalList').innerHTML=goalEntries.map(([key,goal])=>{
  const count=openCount(key);
  const caption=count?'เปิดรับ '+count+' ทุน':'ดูรอบอื่นและแหล่งทุน';
  const title=goal.label.replace('ต้นแบบผลิตภัณฑ์','ต้นแบบ<br>ผลิตภัณฑ์');
  return '<button data-goal="'+key+'" aria-label="'+goal.label+'" aria-describedby="count-'+key+'"'+(key===current?' aria-current="true"':'')+'><span class="goalIcon">'+ic(goal.icon)+'</span><span class="goalText">'+title+'<small id="count-'+key+'">'+caption+'</small></span></button>';
 }).join('');
 if(!$('chooser').open)$('chooser').showModal();
 $('chooser').scrollTop=0;
}
function closeChooser(){
 rememberVisit();
 $('chooser').close();
 $('goalLaunch').focus?.({preventScroll:true});
}
function applyGoal(key){
 if(!Object.hasOwn(goals,key))return;
 savedOnly=false;
 mode=goals[key].view;filters=goalFilters(key);
 $('q').value='';$('order').value='soon';
 refresh();closeChooser();window.scrollTo(0,0);
}
function syncHash(){
 if(!window.history?.replaceState||!/^https?:$/.test(window.location?.protocol))return;
 const view=savedOnly?'saved':mode==='all'?'home':mode;
 const params=[mode==='abroad'&&filters.country&&'country='+encodeURIComponent(filters.country),currentGoal()&&'goal='+currentGoal(),filters.registration&&'registration='+filters.registration,filters.audience&&'audience='+filters.audience].filter(Boolean);
 const hash='#'+view+(params.length?'?'+params.join('&'):'');
 if(window.location.hash!==hash&&(window.location.hash||hash!=='#home'))window.history.replaceState(null,'',hash);
}
function render(){
 const candidates=matching(false,mode,true);
 drawAudiences(candidates);
 const hits=filters.audience?candidates.filter(g=>g.audiences.includes(filters.audience)):candidates,n=hits.length,limit=Math.ceil(n/perPage);
 page=Math.min(page,limit||1);
 const begin=(page-1)*perPage;
 $('count').textContent=saves.size;
 $('orderLabel').textContent=$('order').selectedOptions[0].text;
 $('result').innerHTML=(savedOnly?'บันทึกไว้':mode==='sources'?'แหล่งประกาศ':'พบ')+' <strong>'+n+'</strong> รายการ';
 $('body').innerHTML=hits.slice(begin,begin+perPage).map(row).join('');
 $('empty').hidden=n>0;
 const noSaves=savedOnly&&!saves.size;
 $('empty').innerHTML=!n?'<h3>'+(noSaves?'ยังไม่มีทุนที่บันทึก':'ไม่พบทุนที่ตรงกับเงื่อนไข')+'</h3><p>'+(noSaves?'กดรูปที่คั่นหนังสือข้างทุนที่สนใจเพื่อเก็บไว้ดูในอุปกรณ์นี้':'ลองเปลี่ยนคำค้นหาหรือลดตัวกรอง')+'</p><button class="primary" data-do="'+(noSaves?'home':'clear')+'">'+(noSaves?'ค้นหาทุน':'ดูทุนทั้งหมด')+'</button>':'';
 let related=[];
 const query=$('q').value.trim();
 if(!savedOnly&&mode!=='sources'&&mode!=='abroad'&&(hasAll(mode)||filters.goal||filters.audience||filters.track||filters.country||filters.access||filters.funding||query||!n||filters.school||filters.org||filters.field)){
   if(filters.status==='เปิดรับ'){const hidden=matching(true).length-n;if(hidden>0)related.push('<button class="link" data-do="history">'+(hasAll(mode)?'ดูรอบอื่นและแหล่งติดตามอีก ':'ดูรอบอื่นอีก ')+hidden+' รายการ</button>')}
   const extra=hasAll(mode)?0:matching(true,'sources').length;
   if(extra)related.push('<button class="link" data-do="follow">ดูประกาศที่เกี่ยวข้อง '+extra+' รายการ</button>')
 }
 $('related').innerHTML=related.join('');$('related').hidden=!related.length;
 $('range').textContent=n?'แสดง '+(begin+1)+'–'+Math.min(n,begin+perPage)+' จาก '+n+' รายการ':'';
 $('pages').innerHTML=limit>1?Array.from({length:limit},(_,i)=>'<button data-page="'+(i+1)+'" aria-label="หน้า '+(i+1)+'" '+(page===i+1?'class="here" aria-current="page"':'')+'>'+(i+1)+'</button>').join(''):''
}
function refresh(){page=1;syncHash();showControls();render()}
function focusResults(){document.querySelector('.summary').scrollIntoView({block:'start'})}
function reset(showAll=false){filters=showAll||mode==='sources'||mode==='abroad'||savedOnly?{}:{status:'เปิดรับ'};$('q').value='';$('order').value='soon';refresh()}
function modal(title,body){$('dialogTitle').textContent=title;$('content').innerHTML=body;if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0}
function selectView(view,keep=false){
 savedOnly=view==='saved';mode=savedOnly?'all':view;
 if(keep){delete filters.status;delete filters.deadline;$('order').value='soon';refresh()}else reset();

 window.scrollTo(0,0)
}
function details(g){
 const p=period(g);
 const field=(t,v)=>'<dt>'+t+'</dt><dd>'+v+'</dd>';
 const others=rows.filter(x=>x.id!==g.id&&x.group&&x.group===g.group);
 const dates=g.rounds.map(([start,end,t])=>(start?formatTH(start)+' – ':'ถึง ')+formatTH(end)+(t?' ปิด '+t+' น.':'')).join('<br>');
 const html='<div class="grant">'+badge(g.org)+'<div>'+esc(org[g.org][1])+(g.unit?'<small>'+esc(g.unit)+'</small>':'')+'<small>'+esc(sector(g))+yearLabel(g)+' · '+esc(g.type)+'</small></div></div>'+
  (g.sourceNotice?'<p class="caution">'+esc(g.sourceNotice)+'</p>':'')+
  (isSource(g)?'<p class="caution">'+(g.reason?esc(g.reason)+' · ':'')+'ยังไม่ยืนยันการเปิดรับ กรุณาตรวจสอบกับหน่วยงาน</p>':'')+
 '<dl>'+(g.country?field('ประเทศ / พื้นที่',esc(g.country))+field('รูปแบบทุน',esc(g.funding))+field('สิทธิ์คนไทย',esc(g.access)+' · '+esc(g.basis)):'')+field('วงเงินสูงสุด / สิทธิ์',esc(amount(g))+'<small>'+esc(g.aid)+'</small>')+(g.goals.includes('business')?field('หมวดทุน',goals.business.label):'')+field('ผู้สมัคร',esc(g.forWhom))+(g.businessEntry?field('การจดทะเบียน',entryLabel(g)):'')+(g.audiences.length?field('กลุ่มผู้สมัคร / ผู้ร่วมโครงการ',esc(g.audiences.map(k=>audiences[k][0]).join(' · '))):'')+(g.tracks.length?field('ลักษณะงาน',esc(g.tracks.join(' · '))):'')+field('สัญชาติ / หุ้น',esc(g.nat))+(g.sponsor?field('ผู้ให้ทุน',esc(g.sponsor)):'')+field('สถานะ',g.kind==='rolling'?'เปิดรับตลอดปี':p.state)+
 (!p.kind?field(g.dueFor?esc(g.dueFor):'กำหนดตามประกาศ',formatTH(p.end)+(p.time?' เวลา '+p.time+' น. (ไทย)':' (ไม่ระบุเวลา)')+earlyWarning(g,p)):g.reference?field('วันที่เกี่ยวข้อง',formatTH(g.reference)+'<small>โปรดตรวจสอบกำหนดส่งจริง</small>'):'')+
 (g.local?field('กำหนดของต้นทาง',esc(g.local)):'')+(g.forward?field('ภาควิชาส่งต่อ',formatTH(g.forward)):'')+'</dl>'+
 '<div class="actions">'+(g.sourceNotice?ext(g.evidence,ic('link')+esc(g.evidenceLabel),'primary'):ext(g.link,ic('link')+'ดูประกาศต้นทาง','primary'))+(g.apply&&p.state==='เปิดรับ'?ext(g.apply,'ระบบรับสมัคร','control'):'')+saveButton(g,true)+'</div>'+
 '<h3>'+(g.unit?'ชื่อโครงการ':'ทุนนี้ใช้ทำอะไร')+'</h3><p>'+esc(g.purpose)+'</p><h3>คุณสมบัติและวิธีสมัคร</h3><p>'+esc(g.eligibility)+'</p>'+
 (g.note&&g.note!==g.aid?'<h3>เงื่อนไขสำคัญ</h3><p>'+esc(g.note)+'</p>':'')+
 (dates?'<h3>ช่วงรับสมัคร'+(g.rounds.some(([,,clock])=>clock)?' (เวลาไทย)':'')+'</h3><p>'+dates+'</p>':'')+
 (g.amendment?'<p>'+ext(g.amendment,'ช่องทางประกาศขยายเวลา')+'</p>':'')+
 (g.evidence&&!g.sourceNotice?'<p>'+ext(g.evidence,esc(g.evidenceLabel||'ตรวจสอบเกณฑ์และกำหนดการเพิ่มเติม'))+'</p>':'')+
  (g.pdf?'<p>'+ext(g.pdf,'อ่านรายละเอียดจากหน่วยงาน')+'</p>':'')+
 (others.length?'<h3>โครงการเดียวกัน ช่องทางอื่น</h3>'+others.map(x=>'<button class="alt" data-detail="'+x.id+'">'+esc(org[x.org][0])+' · '+esc(x.unit||x.name)+'<small>'+period(x).state+' · '+due(period(x))+'</small></button>').join(''):'')+
 '<small>ตรวจข้อมูล '+formatTH(g.checked)+' · ยืนยันรายละเอียดกับผู้ให้ทุนก่อนยื่น</small><br>'+
  '<a class="correct" href="'+correctionMail(g.name)+'">แจ้งข้อมูลผิดพลาดหรือลิงก์เสียทางอีเมล</a>';
 modal(g.name,html)
}
function more(){
 const keysToShow=extraKeys();
 modal('ตัวกรองเพิ่มเติม','<form id="extraForm"><div class="advanced">'+keysToShow.map(k=>'<label>'+keys[k][0]+combo(k,true)+'</label>').join('')+'</div><small>เลือกเฉพาะเงื่อนไขที่สนใจ ระบบจะแสดงทุนที่ตรงกับทุกข้อ</small><div class="actions"><button class="primary" id="useExtra">แสดงผล</button><button type="button" data-do="reset" class="control">ล้างตัวกรอง</button></div></form>');
 $('extraForm').onsubmit=e=>{e.preventDefault();$('content').querySelectorAll('select').forEach(el=>filters[el.dataset.key]=el.value);$('modal').close();refresh()}
}
function portals(){
 modal('ค้นหาเว็บสถานศึกษา','<p>รวมรายชื่อสถานศึกษาและหน้าแจ้งทุนของมหาวิทยาลัยและคณะ ลิงก์เหล่านี้ไม่นับเป็นทุนที่เปิดรับ</p><p>ค้นตามรายชื่อสถาบันของ อว. และค้นทุนโรงเรียนใน 77 จังหวัด ยังตรวจไม่ครบทุกโรงเรียนและประกาศภายใน</p><input id="portalQuery" type="search" placeholder="ค้นหาชื่อสถาบัน คณะ หรือหน่วยงาน" aria-label="ค้นหาเว็บสถานศึกษา"><div id="portalList"></div>');
 const display=()=>{
  const q=norm($('portalQuery').value);
  $('portalList').innerHTML=directories.filter(([label,url])=>norm(label+' '+url.split('/')[2]).includes(q)).map(([label,url])=>directoryIssues[url]
    ?'<div class="portal paused"><span>'+esc(label)+'</span><small>'+esc(directoryIssues[url])+'</small></div>'
    :ext(url,esc(label)+ic('link'),'portal')).join('')||'<p>ไม่พบสถาบัน ลองค้นด้วยชื่อย่อหรือจังหวัด</p>';
 };
 $('portalQuery').oninput=display;display();
}
function agencies(){
 modal('หน่วยงานและสถาบัน','<div class="direct"><a href="#schools" data-mode="schools">ทุนโรงเรียนและอาชีวะ</a><a href="#corporate" data-mode="corporate">ทุนจากบริษัท</a><button data-do="portals">ค้นหาเว็บสถานศึกษา</button></div><p>เลือกชื่อเพื่อดูรายการของหน่วยงาน รวมรอบที่ผ่านมา</p><input id="agencyQuery" type="search" placeholder="ค้นหาหน่วยงานหรือมหาวิทยาลัย" aria-label="ค้นหาหน่วยงาน"><div class="agencylist" id="agencyList"></div>');
 const display=()=>{
 const q=norm($('agencyQuery').value);
 $('agencyList').innerHTML=orgOptions.filter(([id])=>norm(org[id].slice(0,4).join(' ')).includes(q)).map(([id])=>{
 const o=org[id],found=rows.filter(g=>g.org===id),active=found.filter(g=>period(g).state==='เปิดรับ').length,normal=found.filter(g=>!isSource(g)).length;
 return '<button data-agency="'+id+'">'+badge(id)+'<span><b>'+esc(o[0])+'</b><small>'+esc(o[1])+' · '+(normal?'เปิดรับ '+active+' จาก '+normal+' รายการ':'แหล่งติดตาม')+'</small></span></button>'
 }).join('')||'<p>ไม่พบหน่วยงานที่ค้นหา</p>'
 };$('agencyQuery').oninput=display;display()
}
// Keep policy text in the HTML so the same links work offline and without JavaScript.
const policies=new Set(['about','disclaimer','privacy','copyright']);
function showPolicy(key){
 if(!policies.has(key))return;
 const article=$(key);
 modal(article.querySelector('h2').textContent,article.querySelector('.policyText').outerHTML);
 if(/^https?:$/.test(window.location?.protocol))window.history?.replaceState(null,'','#'+key);
}
$('modal').onclose=()=>{
 if(!$('modal').open&&policies.has(window.location?.hash?.slice(1)))syncHash()
};
function save(id){
 saves.has(id)?saves.delete(id):saves.add(id);
 try{localStorage.setItem('hatun:v1',JSON.stringify([...saves]));storeOK=true}catch{storeOK=false}
 render();
 const b=$('content').querySelector('[data-save]');if(b){b.outerHTML=saveButton(rows.find(g=>g.id===id),true)}
 if(!$('modal').open){$('notice').textContent=(saves.has(id)?'บันทึกทุนแล้ว':'นำออกจากทุนที่บันทึกแล้ว')+(storeOK?'':' · เก็บได้เฉพาะหน้านี้');$('notice').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,2100)}
}
function menu(open){$('nav').classList.toggle('open',open);$('mobile').setAttribute('aria-expanded',open)}
$('mobile').onclick=()=>menu(!$('nav').classList.contains('open'));
$('chooser').oncancel=rememberVisit;
$('chooser').onclick=e=>{if(e.target===$('chooser')&&outsideDialog(e))closeChooser()};
function outsideDialog(e){
 const b=e.target.getBoundingClientRect();
 return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom;
}
$('saved').onclick=()=>selectView(savedOnly?'all':'saved');
$('q').oninput=()=>{page=1;render()};
$('searchbar').onsubmit=e=>{e.preventDefault();page=1;render();$('q').blur();focusResults()};
$('order').onchange=()=>{page=1;render()};
$('available').onchange=e=>{filters.status=e.target.checked?'เปิดรับ':'';refresh()};
$('dismiss').onclick=()=>$('modal').close();
$('modal').onclick=e=>{if(e.target===$('modal')&&outsideDialog(e))$('modal').close()};
document.addEventListener('change',e=>{
 const el=e.target,key=el.dataset.key;if(!key)return;
 if(!el.closest('#extraForm')){filters[key]=el.value;if(key==='school')delete filters.org;refresh();document.querySelector('#filters select[data-key="'+key+'"], #academics select[data-key="'+key+'"]')?.focus?.({preventScroll:true})}
 else{if((key==='school'||key==='org')&&el.value){const other=$('content').querySelector('[data-key="'+(key==='org'?'school':'org')+'"]');if(other){other.value='';other.parentElement.querySelector('span').textContent='ทั้งหมด';other.parentElement.classList.remove('active')}}el.parentElement.querySelector('span').textContent=el.selectedOptions[0].text;el.parentElement.classList.toggle('active',Boolean(el.value))}
});
document.addEventListener('click',e=>{
 if(!e.target.closest('#mobile'))menu(false);
 const btn=e.target.closest('button,a'),d=btn?.dataset||{},tr=e.target.closest('tr[data-id]');
 if(d.policy){e.preventDefault();showPolicy(d.policy);return}
 if(d.do==='choose'){chooseGoal();return}
 if(d.do==='skip'){closeChooser();return}
 if(d.do==='browse'){closeChooser();selectView('all');return}
 if(d.goal){applyGoal(d.goal);return}
 if(d.mode||d.do==='home'){e.preventDefault();if($('modal').open)$('modal').close();selectView(d.mode||'all');return}
 if(d.audience){
  if(d.audience==='all'||filters.audience===d.audience)delete filters.audience;
  else if(Object.hasOwn(audiences,d.audience))filters.audience=d.audience;
  refresh();$('audiences').querySelector('[data-audience="'+d.audience+'"]')?.focus({preventScroll:true});return
 }
 if(d.do==='history'){delete filters.status;refresh();return}
 if(d.do==='follow'){selectView('sources',true);return}
 if(d.detail||tr&&!btn){details(rows.find(g=>g.id===(d.detail||tr.dataset.id)));return}
 if(d.save){save(d.save);return}
 if(d.remove){delete filters[d.remove];refresh()}
 if(d.page){page=Number(d.page);render();focusResults()}
 if(d.agency){$('modal').close();selectView(rows.some(g=>g.org===d.agency&&!isSource(g))?'all':'sources');filters={org:d.agency};refresh()}
 if(d.do==='more')more();if(d.do==='orgs')agencies();if(d.do==='portals')portals();
 if(d.do==='reset'){filters=savedOnly||mode==='sources'||mode==='abroad'?{}:{status:'เปิดรับ'};$('modal').close();refresh()}
 if(d.do==='clear'){if(!hasAll(mode))selectView('all');reset(true)}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
function tick(){
 const clock=thaiClock();
 if(clock===now)return;
 now=clock;
 render();
 if($('modal').open){
  const saved=$('content').querySelector('[data-save]');
  if(saved){const pos=$('modal').scrollTop;details(rows.find(g=>g.id===saved.dataset.save));$('modal').scrollTop=pos}
 }
}
if(news.length){
 $('updates').hidden=false;
 $('updates').innerHTML='<button class="link">'+ic('link')+' ประกาศจากหน่วยงานที่รอตรวจสอบ ('+news.length+')</button>';
 $('updates').onclick=()=>modal('ประกาศที่รอตรวจสอบ','<p>ระบบพบลิงก์เหล่านี้จากหน้าเว็บของหน่วยงาน ยังไม่ได้ยืนยันวงเงิน คุณสมบัติ หรือสถานะเปิดรับ จึงแยกไว้จากตารางทุน</p><div class="incoming">'+news.map(x=>ext(x.url,esc(x.title)+'<small>'+esc(x.source)+' · พบเมื่อ '+formatTH(x.seen)+'</small>','newitem')).join('')+'</div>')
}
document.addEventListener('visibilitychange',tick);setInterval(tick,15000);
$('stamp').textContent='อัปเดตรายการล่าสุด '+formatTH(rows.map(g=>g.checked).sort().at(-1));
function loadView(){
 const [view,query='']=(window.location?.hash||'').slice(1).split('?');
 const audience=query.match(/(?:^|&)audience=([a-z]+)(?:&|$)/)?.[1];
 const key=query.match(/(?:^|&)goal=([a-z]+)(?:&|$)/)?.[1];
 savedOnly=view==='saved';
 mode=['abroad','uni','research','sources','schools','corporate'].includes(view)?view:'all';
 filters=savedOnly||mode==='abroad'||mode==='sources'?{}:{status:'เปิดรับ'};
 if(!savedOnly&&Object.hasOwn(goals,key)&&(goals[key].view===mode||mode==='sources')){
  filters=goalFilters(key);
  if(mode==='sources')delete filters.status;
 }
 if(mode==='abroad'){
  const code=query.match(/(?:^|&)country=([^&]+)/)?.[1];
  if(code)try{const dest=decodeURIComponent(code);if(countries.includes(dest))filters.country=dest}catch{/* Ignore malformed links. */}
 }
 const registration=query.match(/(?:^|&)registration=([a-z]+)(?:&|$)/)?.[1];
 if(mode==='all'&&Object.hasOwn(businessEntryLabels,registration))filters.registration=registration;
 if(mode!=='abroad'&&Object.hasOwn(audiences,audience))filters.audience=audience;
 $('q').value='';$('order').value='soon';refresh();
}
function enterView(initial=false){
 // Check the incoming URL before loadView normalizes it. A shared filter opens straight to results.
 const section=window.location?.hash?.slice(1);
 const prompt=section==='choose'||(initial&&firstVisit());
 if(!initial){
  if($('modal').open)$('modal').close();
  if($('chooser').open&&!prompt)$('chooser').close();
 }
 if(policies.has(section)){
  if(initial)loadView();
  showPolicy(section);return
 }
 loadView();
 if(prompt&&typeof $('chooser').showModal==='function')chooseGoal();
}
window.addEventListener?.('hashchange',()=>enterView());
enterView(true);
