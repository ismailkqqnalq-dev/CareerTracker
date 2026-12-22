# CareerTracker Constitution

`CLAUDE.md` dosyasındaki kuralların özetidir. Çelişki olursa `CLAUDE.md` geçerlidir.

## Core Principles

### I. Kullanıcı verisi korunur
Kullanıcıya ait kayıtlar her zaman `user_id` ile süzülür. Şifre, oturum bilgisi ve gizli anahtarlar koda, commit'e veya üçüncü tarafa gitmez.

### II. Çalıştırarak doğrula
Değişiklik testle ve gerçekten çalıştırılarak doğrulanır. Doğrulanamayan şey açıkça söylenir. Test, geçsin diye değiştirilmez veya atlanmaz.

### III. Önce sadelik
İstenmeyen özellik ve tek kullanımlık soyutlama eklenmez. Yalnızca gereken satırlara dokunulur.

### IV. Şema değişikliği migration ile gelir
Veritabanı şemasını değiştiren iş bir Alembic migration'ı içerir ve `alembic check` temiz kalır.

### V. Öğreten geliştirme
Büyük değişiklikten önce plan sade dille anlatılır ve kullanıcının onayı alınır. Bitince neyin neden yapıldığı özetlenir.

## Governance

Her özellik ayrı dalda yapılır; birleştirmeyi PR ile kullanıcı yapar. Commit mesajları Conventional Commits biçimindedir ve `Verified-by` satırı içerir.

**Version**: 1.0.0 | **Ratified**: 2026-12-22 | **Last Amended**: 2026-12-22
