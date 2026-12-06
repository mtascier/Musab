# Işık Mantık Laboratuvarı

Elektrik yerine ışıkla 0 ve 1. Tarayıcıda çalışan, adım adım ilerleyen bir optik mantık simülatörü.

Işık dalgalarının birbirini güçlendirmesi (yapıcı girişim) ve söndürmesi (yıkıcı girişim) kullanılarak mantık kapıları kuruluyor, sonra bu kapılardan bir toplama makinesi yapılıyor.

## Dersler

1. **Işık = bit:** Işık varsa 1, yoksa 0. Işıkla mesaj gönderme.
2. **Dalga ve girişim:** İki ışık birleşince parlaklık 4 kat da olabilir, sıfır da.
3. **VEYA:** Aynı fazda birleştirme ve düşük eşikli dedektör.
4. **VE:** Aynı düzenek, yüksek eşikli dedektör.
5. **XOR:** π plakasıyla yıkıcı girişim.
6. **DEĞİL:** Sabit lazer ile yıkıcı girişim.
7. **Yarım toplayıcı:** Ayırıcılar, XOR ve VE ile bir bitlik toplama.
8. **4 bitlik toplayıcı:** Tam toplayıcılar ve ışıklı bilgisayarın asıl problemi olan O-E-O (optik-elektrik-optik) dönüşümü.

## Çalıştırma

Kurulum gerekmiyor. `index.html` dosyasını tarayıcıda açmak yeterli.

## Model

Her ışın karmaşık bir genlik olarak tutulur (dalga yüksekliği ve faz):

- **Birleştirici:** gelen genlikleri toplar.
- **π plakası:** genliği −1 ile çarpar (yarım dalga gecikme).
- **Dedektör:** parlaklığı |genlik|² olarak ölçer ve bir eşikle 0 veya 1 kararı verir.

Basitleştirmeler: ayırıcılarda ve birleştiricilerde güç kaybı yok sayıldı, tüm ışınlar aynı dalga boyunda ve tam uyumlu (koherent) kabul edildi.

## Dosyalar

- `index.html`: sayfa iskeleti
- `style.css`: görünüm
- `app.js`: optik model, çizim ve dersler
