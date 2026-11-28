// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fetIceAktar, fetZamanCizelgesiCsv, fetDosyasiYaz } from './fet';
import { bosVeri } from './varsayilan';
import { programOlustur } from './scheduler';
import { ornekVeri } from './ornek';

// e-Okul'un IOK09008 ekranından gelen dosyaya benzer küçük bir örnek
const ORNEK = `<?xml version="1.0" encoding="UTF-8"?>
<fet version="5.18.0">
<Institution_Name>DENEME ORTAOKULU</Institution_Name>
<Days_List><Number_of_Days>5</Number_of_Days>
<Day><Name>PAZARTESİ</Name></Day><Day><Name>SALI</Name></Day><Day><Name>ÇARŞAMBA</Name></Day><Day><Name>PERŞEMBE</Name></Day><Day><Name>CUMA</Name></Day>
</Days_List>
<Hours_List><Number_of_Hours>6</Number_of_Hours>
<Hour><Name>08:30-09:10</Name></Hour><Hour><Name>09:20-10:00</Name></Hour><Hour><Name>10:10-10:50</Name></Hour><Hour><Name>11:00-11:40</Name></Hour><Hour><Name>11:50-12:30</Name></Hour><Hour><Name>13:10-13:50</Name></Hour>
</Hours_List>
<Subjects_List><Subject><Name>MATEMATİK</Name></Subject><Subject><Name>TÜRKÇE</Name></Subject></Subjects_List>
<Teachers_List><Teacher><Name>AHMET YILMAZ</Name></Teacher><Teacher><Name>AYŞE KAYA</Name></Teacher></Teachers_List>
<Students_List>
<Year><Name>5</Name><Number_of_Students>0</Number_of_Students>
<Group><Name>5-A</Name><Number_of_Students>28</Number_of_Students></Group>
<Group><Name>5-B</Name><Number_of_Students>27</Number_of_Students></Group>
</Year>
</Students_List>
<Activities_List>
<Activity><Teacher>AHMET YILMAZ</Teacher><Subject>MATEMATİK</Subject><Students>5-A</Students><Duration>2</Duration><Total_Duration>5</Total_Duration><Id>101</Id><Activity_Group_Id>101</Activity_Group_Id><Active>true</Active></Activity>
<Activity><Teacher>AHMET YILMAZ</Teacher><Subject>MATEMATİK</Subject><Students>5-A</Students><Duration>2</Duration><Total_Duration>5</Total_Duration><Id>102</Id><Activity_Group_Id>101</Activity_Group_Id><Active>true</Active></Activity>
<Activity><Teacher>AHMET YILMAZ</Teacher><Subject>MATEMATİK</Subject><Students>5-A</Students><Duration>1</Duration><Total_Duration>5</Total_Duration><Id>103</Id><Activity_Group_Id>101</Activity_Group_Id><Active>true</Active></Activity>
<Activity><Teacher>AYŞE KAYA</Teacher><Subject>TÜRKÇE</Subject><Students>5-B</Students><Duration>2</Duration><Total_Duration>2</Total_Duration><Id>104</Id><Activity_Group_Id>0</Activity_Group_Id><Active>true</Active></Activity>
</Activities_List>
<Time_Constraints_List>
<ConstraintTeacherNotAvailableTimes><Weight_Percentage>100</Weight_Percentage><Teacher>AYŞE KAYA</Teacher><Number_of_Not_Available_Times>1</Number_of_Not_Available_Times><Not_Available_Time><Day>PAZARTESİ</Day><Hour>08:30-09:10</Hour></Not_Available_Time></ConstraintTeacherNotAvailableTimes>
</Time_Constraints_List>
</fet>`;

describe('e-Okul FET köprüsü', () => {
  it('e-Okul dosyasını içe aktarır', () => {
    const v = bosVeri();
    const r = fetIceAktar(v, ORNEK);
    expect(r).toMatchObject({ ogretmen: 2, sinif: 2, atama: 2, kisit: 1 });
    expect(v.okul.gunlukDersSayisi).toBe(6);
    expect(v.okul.gunler[0]).toBe('Pazartesi');
    expect(v.okul.dersSaatleri[0]).toEqual({ baslangic: '08:30', bitis: '09:10' });
    const mat = v.atamalar.find((a) => a.haftalikSaat === 5)!;
    expect(mat.bloklar).toEqual([2, 2, 1]);
    expect(mat.fetIdler).toEqual([101, 102, 103]);
    expect(v.ogretmenler.find((t) => t.fetAd === 'AYŞE KAYA')!.kisit[0][0]).toBe(true);
  });

  it('programı e-Okul\'a geri yüklenecek CSV olarak yazar (orijinal kimlik ve adlarla)', () => {
    const v = bosVeri();
    fetIceAktar(v, ORNEK);
    v.yerlesimler = programOlustur(v, { sureMs: 500, tohum: 1, mevcutuKoru: false }).yerlesimler;
    const { csv, eksikKimlik, satir } = fetZamanCizelgesiCsv(v);
    expect(eksikKimlik).toBe(0);
    expect(satir).toBe(7);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('"Activity Id","Day","Hour","Students Sets","Subject","Teachers","Activity Tags","Room","Comments"');
    expect(lines.some((l) => l.startsWith('101,"') && l.includes('"5-A","MATEMATİK","AHMET YILMAZ"'))).toBe(true);
    expect(lines.every((l, i) => i === 0 || /"(PAZARTESİ|SALI|ÇARŞAMBA|PERŞEMBE|CUMA)","\d\d:\d\d-\d\d:\d\d"/.test(l))).toBe(true);
    // Ayşe Kaya pazartesi 1. saat müsait değil
    expect(lines.some((l) => l.includes('"PAZARTESİ","08:30-09:10"') && l.includes('AYŞE KAYA'))).toBe(false);
  });

  it('.fet dosyası yazıp tekrar okuyabilir', () => {
    const v = ornekVeri(2);
    v.yerlesimler = programOlustur(v, { sureMs: 1500, tohum: 2, mevcutuKoru: false }).yerlesimler;
    const xml = fetDosyasiYaz(v);
    const w = bosVeri();
    const r = fetIceAktar(w, xml);
    expect(r.atama).toBe(v.atamalar.length);
    expect(r.kilitli).toBe(v.yerlesimler.length);
    expect(w.atamalar.reduce((x, a) => x + a.haftalikSaat, 0)).toBe(v.atamalar.reduce((x, a) => x + a.haftalikSaat, 0));
  }, 20000);
});
