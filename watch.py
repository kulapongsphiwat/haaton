"""Read public grant indexes. Keep candidate links separate from verified grants."""
import hashlib,json,re,sys,os
from datetime import datetime,timedelta,timezone,date
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit,urlunsplit
from urllib.request import Request,urlopen
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from build import BASE,build,read,directory

SOURCES={
 'วช.':['https://nrct.go.th/news/list/299'],
 'สกสว.':['https://tsri.or.th/'],
 'NRIIS':['https://nriis.go.th/'],
 'บพค.':['https://pmu-hr.or.th/'],
 'บพข.':['https://pmuc.or.th/'],
 'บพท.':['https://pmua.or.th/'],
 'สนช.':['https://fininno.nia.or.th/'],
 'TED Fund':['https://tedfund.mhesi.go.th/'],
 'ดีป้า':['https://depa.or.th/th/all-news/fund/1'],
 'มรภ.เชียงราย':['https://rdi.crru.ac.th/'],
 'ม.ทักษิณ':['https://grad.tsu.ac.th/'],
 'ม.รังสิต':['https://rri.rsu.ac.th/'],
 'มูลนิธิ TDI':['https://www.tdi.or.th/scholarship']
}
SOURCES.update({
 'ม.อ. เภสัชศาสตร์':['https://research.pharmacy.psu.ac.th/'],
 'ม.อ. ภูเก็ต':['https://computing.psu.ac.th/th/scholarship/'],
 'สจล.':['https://scholarship.kmitl.ac.th/'],
 'มศว วิทยาศาสตร์':['https://science.swu.ac.th/'],
 'เกษตรศาสตร์ วิทยาศาสตร์':['https://sci.ku.ac.th/web2024/personnel/scholarship-policy-2569/'],
 'เกษตรศาสตร์ สถิติ':['https://stat.sci.ku.ac.th/'],
 'สวนสุนันทา วิจัย':['https://ird.ssru.ac.th/'],
 'สวนสุนันทา นักศึกษา':['https://sdd.ssru.ac.th/'],
 'ราชภัฏมหาสารคาม':['https://research.rmu.ac.th/'],
 'รามคำแหง':['https://scholarship.ru.ac.th/'],
 'มจธ.':['https://ripo.kmutt.ac.th/'],
 'มหาวิทยาลัยทักษิณ กิจกรรม':['https://event.tsu.ac.th/'],
 'พิบูลสงคราม':['https://scipark.psru.ac.th/'],
 'จุฬาฯ วิศวกรรมคอมพิวเตอร์':['https://www.cp.eng.chula.ac.th/news/category/scholarship'],
 'ธรรมศาสตร์ สถาปัตยกรรมศาสตร์':['https://tds.tu.ac.th/Scholarship/'],
 'ม.บูรพา อุทยานวิทยาศาสตร์':['https://eastpark.buu.ac.th/'],
 'แม่ฟ้าหลวง นวัตกรรม':['https://mfii.mfu.ac.th/']
})
# Weekly review only. Include official scholarship pages, skipping duplicate pages and documents.
for row in json.loads(read('scholarships.json'))['rows']:
    if not row.get('country') or urlsplit(row['link']).path.lower().endswith(('.pdf','.ashx')):continue
    if not any(row['link'] in links for links in SOURCES.values()):
        SOURCES[row['country']+' · '+row['id']]=[row['link']]
CALL=re.compile(r'รับข้อเสนอ|รับสมัคร.{0,80}ทุน|ทุน.{0,80}รับสมัคร|สมัคร.{0,20}โครงการ|ขยายเวลา|ทุนวิจัย|ทุนการศึกษา|ทุนสนับสนุน|ทุนอุดหนุน|ทุนให้เปล่า|call for proposals|scholarship|fellowship|tuition waiver|bursary|application deadline|startup fund|ทุนประกวด|บ่มเพาะธุรกิจ|TED Youth|startup thailand league|IRTC',re.I)
SKIP=re.compile(r'ประกาศผล|ผลการพิจารณา|จัดซื้อ|รับสมัครงาน|รายชื่อผู้|ผู้ผ่านการ|ประกาศผู้ชนะ|ประกวดราคา|สมัครสมาชิก|สมัครพนักงาน')
def host(url):
    return (urlsplit(url).hostname or '').lower().removeprefix('www.')
def clean(url):
    s=urlsplit(url)
    return urlunsplit((s.scheme,s.netloc,s.path.rstrip('/'),s.query,''))
def key(url):
    p=urlsplit(url)
    return host(url)+p.path.rstrip('/')+('?'+p.query if p.query else '')
def safe(url,source):
    try:
        p=urlsplit(url)
        return p.scheme=='https' and host(url)==host(source) and not p.username and p.port in (None,443) and not re.search(r'[\s\\]',url)
    except ValueError: return False
class Links(HTMLParser):
    def __init__(self,base):
        super().__init__()
        self.base=base
        self.items={}
        self.href=''
        self.parts=[]
        self.count=0
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='a':
            self.href=(a.get('href') or '').strip()
            self.parts=[a.get('title') or '']
        if tag=='img' and self.href:self.parts.append(a.get('alt') or '')
    def handle_data(self,data):
        if self.href:self.parts.append(data)
    def handle_endtag(self,tag):
        if tag!='a' or not self.href:return
        href,self.href=self.href,''
        if href.startswith('#'):return
        url=clean(urljoin(self.base,href))
        if not safe(url,self.base) or key(url)==key(self.base):return
        self.count+=1
        title=' '.join(' '.join(dict.fromkeys(self.parts)).split())
        if len(title)<16 or SKIP.search(title) or not CALL.search(title):return
        self.items[url]=title[:220]
def scan(pair):
    label,base=pair
    try:
        req=Request(base,headers={'User-Agent':'Hatun-GrantMonitor/1.0 (+public funding notices)','Accept':'text/html'})
        with urlopen(req,timeout=15) as r:
            if not safe(r.url,base) or 'html' not in r.headers.get_content_type():raise ValueError('unexpected response')
            html=r.read(2_500_000).decode(r.headers.get_content_charset() or 'utf-8',errors='replace')
            parser=Links(r.url)
            parser.feed(html)
            parser.close()
            if not parser.count:raise ValueError('no readable links, check manually')
            return label,parser.items,None
    except Exception as e:return label,{},str(e)[:180]
def update(results,db,today,catalog):
    known={key(g['link']) for g in catalog['rows']}
    audit={}
    for label,items,error in results:
        audit[label]={'checked':today,'matches':len(items),'error':error}
        if error:continue
        for url,title in items.items():
            k=key(url)
            digest=hashlib.sha256(title.encode()).hexdigest()
            old=db.get(k)
            if old and old['hash']==digest:continue
            db[k]=dict(source=label,url=url,title=title,seen=today,hash=digest,
                       review=bool((old and old['hash']!=digest) or k not in known or 'ขยายเวลา' in title))
    return audit
def atomic(filename,obj):
    file=BASE/filename
    tmp=file.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8')
    os.replace(tmp,file)
def main():
    today=datetime.now(timezone(timedelta(hours=7))).date().isoformat()
    db=json.loads(read('watch-state.json')) if (BASE/'watch-state.json').exists() else {}
    with ThreadPoolExecutor(max_workers=3) as pool:
        audit=update(pool.map(scan,[(k,u) for k,urls in SOURCES.items() for u in urls]),db,today,directory())
    atomic('watch-audit.json',audit)
    good=sum(not a['error'] for a in audit.values())
    print('Readable sources:',good,'of',len(audit))
    if not good:sys.exit('No source available. Existing site unchanged.')
    atomic('watch-state.json',db)
    build()
    if good!=len(audit):sys.exit('Some pages need manual review. See watch-audit.json.')
if __name__=='__main__':main()
