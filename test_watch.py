import unittest
from watch import Links,update,safe,SOURCES
class SourceTests(unittest.TestCase):
    def test_recognizes_notices(self):
        p=Links(SOURCES['วช.'][0])
        p.feed('''<a href="/news/detail/1"><b>เปิดรับข้อเสนอ</b>โครงการวิจัย 2570</a>
        <a href="/news/detail/1#x">ประกาศเปิดรับข้อเสนอโครงการวิจัย 2570</a>
        <a href="/news/detail/2">ประกาศผลการพิจารณาทุนวิจัย</a>
        <a href="https://example.org/">เปิดรับข้อเสนอทุนวิจัยและนวัตกรรม</a>''')
        self.assertEqual(list(p.items),['https://nrct.go.th/news/detail/1'])
    def test_no_untrusted_links(self):
        for url in ['javascript:alert(1)','https://nrct.go.th.example.org/','https://user@nrct.go.th/','http://nrct.go.th/']:
            self.assertFalse(safe(url,SOURCES['วช.'][0]))
    def test_changes_and_failures(self):
        url='https://nrct.go.th/news/detail/1'
        db={}
        catalog={'rows':[{'link':url}]}
        def run(t,day):update([('วช.',{url:t},None)],db,day,catalog)
        run('ประกาศเปิดรับข้อเสนอการวิจัย','2026-12-10')
        item=next(iter(db.values()))
        self.assertFalse(item['review'])
        run('ประกาศเปิดรับข้อเสนอการวิจัย','2026-12-11')
        self.assertEqual(next(iter(db.values()))['seen'],'2026-12-10')
        run('ประกาศขยายเวลาเปิดรับข้อเสนอการวิจัย','2026-12-12')
        self.assertTrue(next(iter(db.values()))['review'])
        update([('วช.',{},'timeout')],db,'2026-12-13',catalog)
        self.assertEqual(next(iter(db.values()))['seen'],'2026-12-12')
if __name__=='__main__':unittest.main()
