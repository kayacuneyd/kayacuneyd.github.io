# data/ — proje verisi nasıl çalışır?

Portfolyo sayfası (`index.html`) içindeki tüm canlı proje kartları ve açık
kaynak satırları `projects.json` dosyasından render edilir. Bu dosya **elle
düzenlenmez**; `scripts/sync-projects.mjs` tarafından üretilir.

## Senkron nasıl tetiklenir?

- **Yeni proje deploy ettikten sonra:** GitHub → Actions → *Sync live
  projects* → **Run workflow** (manuel tetikleme, ~30 saniye sürer).
- Script/meta dosyalarından birini değiştirip push'layınca da otomatik çalışır.
- Periyodik otomatik güncelleme istersen `.github/workflows/sync-projects.yml`
  içindeki yorum satırındaki `schedule` bloğunu aç.

Script şu kaynaklardan çeker:

| Kaynak    | API                                | Liste kriteri                    |
| --------- | ---------------------------------- | -------------------------------- |
| Vercel    | `api.vercel.com/v9/projects`       | READY durumda deployment'ı olan  |
| Netlify   | `api.netlify.com/api/v1/sites`     | yayınlanmış (published)          |
| GitHub    | `api.github.com/users/kayacuneyd/repos` | fork olmayan, açıklamalı, arşivlenmemiş |

Token'lar GitHub repo **Secrets**'ta tutulur (`VERCEL_TOKEN`,
`NETLIFY_TOKEN`), kodda veya bu klasörde asla saklanmaz. Netlify token'ı
hesap geneli yetkilidir; düzenli aralıklarla yenilemeyi (rotate) düşünebilirsin.

## Dosyalar

### `projects.json` (otomatik, elle dokunma)
Senkron çıktısı. Bir sağlayıcının API çağrısı başarısız olursa (token yok,
API hatası) o sağlayıcın önceki kayıtları korunur — liste asla boşalmaz.

### `meta.json` (isteğe bağlı cila)
API'ler güzel başlık/açıklama döndürmez. Anahtar = Vercel proje adı veya
Netlify site adı (küçük harf). Tanımsız projeler varsayılan metinle listelenir:

```json
"kissler": {
  "title": "Kissler",
  "category": "KURUMSAL",
  "description": "Marka için modern web deneyimi."
}
```

### `exclude.json` (gizleme listesi)
Listede görünmesini istemediğin öğeleri buraya yaz; yeni isim ekleyip
workflow'u çalıştırman yeterli:

```json
{
  "sites": ["gizli-proje-adi", "sitenin-netlify-slug-i"],
  "repos": ["arşivlik-repo"]
}
```

## Notlar

- Bir GitHub reposu zaten canlı proje kartının "Kaynak" bağlantısı olarak
  görünüyorsa, açık kaynak bölümünde ikinci kez listelenmez.
- GitHub Pages yanıtları ~10 dakika önbelleğe alır; senkron sonrası tarayıcıda
  değişiklik hâlihazırda eski olabilir — sert yenile (Ctrl+Shift+R) yap.
