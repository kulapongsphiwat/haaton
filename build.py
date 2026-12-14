"""สร้างเว็บหาทุนแบบไฟล์เดียวด้วย Python 3.9 ขึ้นไป"""
import base64,json,re,os
from datetime import date,time,datetime,timedelta,timezone
from pathlib import Path
from urllib.parse import urlsplit
BASE=Path(__file__).resolve().parent
read=lambda name:(BASE/name).read_text(encoding='utf-8')
BUSINESS_ENTRY = {
    'registered': 'ต้องจดทะเบียนนิติบุคคล',
    'forming': 'ยื่นได้ระหว่างจดทะเบียน',
    'individual': 'บุคคลหรือทีมยื่นได้',
}

def directory():
    data=json.loads(read('catalog.json'))
    data['businessEntryLabels']=BUSINESS_ENTRY
    for path in ('scholarships.json','discovery.json'):
        new=json.loads(read(path))
        assert not set(data['org']).intersection(new['org'])
        data['org'].update(new['org'])
        data['rows'].extend(new['rows'])
        data['schools'].extend(new.get('schools',[]))
        data.setdefault('directories',[]).extend(new.get('directories',[]))
        data.setdefault('directoryIssues',{}).update(new.get('directoryIssues',{}))
    assert set(data['directoryIssues'])<={url for _,url in data['directories']}
    assert len(set(data['schools']))==len(data['schools']) and set(data['schools'])<=data['org'].keys()
    for label,link in data['directories']:
        u=urlsplit(link)
        assert label.strip() and u.scheme=='https' and u.hostname and not u.username
    return data

def validate(data):
    ids=set()
    for key,org in data['org'].items():
        assert re.fullmatch(r'[a-z0-9-]+',key) and re.fullmatch('#[a-fA-F0-9]{6}',org[4])
    for row in data['rows']:
        assert row['id'] not in ids and re.fullmatch(r'[a-z0-9-]+',row['id'])
        ids.add(row['id'])
        assert row['org'] in data['org'] and row['who'] and (row['year'] is None or isinstance(row['year'],int))
        assert row['cap'] is None or (isinstance(row['cap'],int) and row['cap']>0)
        for k in ('name','type','forWhom','nat','aid','link','purpose','eligibility','checked'):
            assert row[k].strip(),(row['id'],k)
        date.fromisoformat(row['checked'])
        for tag in ('corporate','isSchool','announced','alsoDomestic'):
            assert isinstance(row.get(tag,False),bool),row['id']
        if 'earlyClose' in row: assert row['earlyClose'].strip() and row['rounds'],row['id']
        if 'sourceNotice' in row: assert row['sourceNotice'].strip() and row.get('evidenceLabel') and row.get('evidence'),row['id']
        if 'businessEntry' in row:
            assert row['businessEntry'] in BUSINESS_ENTRY,row['id']
        if row.get('announced'): assert row['rounds'] and not row['rounds'][0][0],row['id']
        if 'destinations' in row: assert row.get('country') and all(row['destinations'])
        for field,options in (('roles',{'นักศึกษา','ผู้ประกอบการ','เอกชน','อาจารย์'}),
                              ('tracks',{'วิจัย','พัฒนาต้นแบบ'})):
            labels=row.get(field,[])
            assert isinstance(labels,list) and len(labels)==len(set(labels)),(row['id'],field)
            assert set(labels)<=options,(row['id'],field)
        assert isinstance(row.get('marketExpansion',False),bool),row['id']
        if 'destination' in row:
            assert row['destination'].strip() and not row.get('country'),row['id']
        if row.get('country'):
            for k in ('basis','funding','access','level','capText'):
                assert row.get(k,'').strip(),(row['id'],k)
            if row['rounds']: assert row['local'] and row['dueFor']
            assert row['cap'] is None, 'THB filters cannot compare foreign awards'
        for k in ('link','apply','pdf','amendment','evidence'):
            if k in row:
                url=urlsplit(row[k])
                assert url.scheme=='https' and url.hostname and not url.username
        prev=''
        assert bool(row['rounds']) != bool(row.get('kind'))
        if row.get('kind'): assert row['kind'] in ('source_only','recheck','rolling')
        if row.get('reference'): date.fromisoformat(row['reference'])
        if row.get('forward'): assert row['forward'] >= row['rounds'][0][1]
        for start,end,*clock in row['rounds']:
            if start: assert date.fromisoformat(start)<=date.fromisoformat(end)
            date.fromisoformat(end)
            assert (not prev or prev<start) and len(clock)<=1
            if clock: time.fromisoformat(clock[0])
            prev=end
    return len(ids)
def logo_styles(data):
    """Keep one embedded copy per organization across every view, including offline."""
    logos=json.loads(read('logos.json'))
    assert logos.keys()<=data['org'].keys()
    rules=[]
    for key,item in logos.items():
        for field in ('page','asset'):
            url=urlsplit(item[field])
            assert url.scheme=='https' and url.hostname and not url.username,key
        match=re.fullmatch(r'data:image/(png|webp|svg\+xml);base64,([A-Za-z0-9+/]+=*)',item['data'])
        assert match,key
        mime,encoded=match.groups()
        raw=base64.b64decode(encoded,validate=True)
        if mime=='png':
            assert raw.startswith(b'\x89PNG\r\n\x1a\n'),key
        elif mime=='webp':
            assert raw[:4]==b'RIFF' and raw[8:12]==b'WEBP',key
        else:
            assert b'<svg ' in raw and b'</svg>' in raw,key
            assert not re.search(rb'<(?:script|foreignObject|image)\b|\bon\w+\s*=|href\s*=|@import|url\((?!#)',raw,re.I),key
        rules.append(f'.badge.hasLogo[data-org="{key}"]{{--logo:url("{item["data"]}")}}')
    data['logoOrgs']=list(logos)
    return '\n'.join(rules)

def initial_page(data,html):
    """Readable first page and source links for readers with scripts disabled."""
    from html import escape as e
    stamp=max(g['checked'] for g in data['rows'])
    def short(day):
        year,month,d=map(int,day.split('-'))
        month_name='ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.'.split()[month-1]
        return f'{d} {month_name} {year+543}'
    active=[]
    for g in data['rows']:
        if g.get('announced'): continue
        if g.get('kind')=='rolling':
            active.append(('9999-12-31','',g))
            continue
        for start,end,*clock in g['rounds']:
            if start<=stamp<=end:
                active.append((end,clock[0] if clock else '',g))
                break
    def static_row(day,clock,g):
        org=data['org'][g['org']]
        date_text='รับตลอดปี' if day=='9999-12-31' else short(day)
        year=' · ปี '+str(g['year']) if g['year'] else ''
        money=f'{g["cap"]:,} บาท' if g['cap'] else g.get('capText','ไม่ระบุ')
        sector=g.get('sector',org[2])
        place=(g['country']+' · ') if g.get('country') else ''
        entry=BUSINESS_ENTRY.get(g.get('businessEntry'))
        category='ธุรกิจ' if entry and g['type']=='นวัตกรรม' else g['type']
        subtype=f'<small>{e(g["type"])}</small>' if category!=g['type'] else ''
        requirement=f'<strong class="entry">{e(entry)}</strong>' if entry else ''
        nat=g['nat'] if g['nat']!='ไม่ระบุ' else 'ไม่ระบุสัญชาติ'
        key=g['org']
        url=g['evidence'] if g.get('sourceNotice') else g['link']
        notice='<small>ประกาศขัดข้อง · เปิดเว็บไซต์หน่วยงาน</small>' if g.get('sourceNotice') else ''
        early=f'<small class="urgent">{e(g["earlyClose"])}</small>' if g.get('earlyClose') else ''
        stage=f'<small class="stage">{e(g["dueFor"])}</small>' if g.get('dueFor') else ''
        badge=(f'<span class="badge hasLogo" aria-hidden="true" data-org="{key}"></span>'
               if key in data['logoOrgs'] else
               f'<span class="badge" aria-hidden="true" data-org="{key}" style="color:{org[4]}">{e(org[3])}</span>')
        return (f'<tr class="{g.get("kind","")}"><td><div class="grant">{badge}'
                f'<div><a class="title" target="_blank" rel="noopener noreferrer" href="{e(url)}">{e(g["name"])}</a>{notice}'
                f'<div class="meta">{e(place)}{e(org[0])} · {e(sector)}{year}</div></div></div></td>'
                f'<td><span class="tag" data-type="{e(category)}">{e(category)}</span>{subtype}</td>'
                f'<td>{requirement}{e(g["forWhom"])}<small>{e(nat)}</small></td>'
                f'<td><span class="amt">{e(money)}</span><small>{e(g["aid"])}</small></td>'
                f'<td>{date_text}<small>{clock}</small>{early}{stage}</td><td></td></tr>')
    preview=''.join(static_row(*g) for g in sorted(active,key=lambda x:(x[0],x[1] or '23:59'))[:10])
    return (html.replace('<tbody id="body"></tbody>','<tbody id="body">'+preview+'</tbody>')
            .replace('id="result" role="status"></h2>',f'id="result" role="status">พบ <strong>{len(active)}</strong> รายการ</h2>')
            .replace('id="stamp"></span>','id="stamp">อัปเดตรายการล่าสุด '+short(stamp)+'</span>'))
def build():
    data=directory()
    count=validate(data)
    if (BASE/'watch-state.json').exists():
        from watch import SOURCES,safe
        today=datetime.now(timezone(timedelta(hours=7))).date()
        news=[]
        for item in json.loads(read('watch-state.json')).values():
            if not item.get('review') or (today-date.fromisoformat(item['seen'])).days>14:continue
            if not any(safe(item['url'],u) for u in SOURCES.get(item['source'],[])):continue
            news.append({k:item[k] for k in ('title','url','source','seen')})
        data['news']=sorted(news,key=lambda x:x['seen'],reverse=True)[:40]
    style=read('style.css')+'\n'+logo_styles(data)
    html=read('index.tpl').replace('/*STYLE*/',style).replace('/*APP*/',read('app.js'))
    html=html.replace('__DATA__',json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'))
    html=initial_page(data,html)
    out=BASE/'dist'
    out.mkdir(exist_ok=True)
    temp=out/'index.html.tmp'
    temp.write_bytes(html.encode('utf-8'))
    os.replace(temp,out/'index.html')
    print(f'{count} entries, {len(data["org"])} agencies, {len(html.encode())} bytes')
if __name__=='__main__':build()
