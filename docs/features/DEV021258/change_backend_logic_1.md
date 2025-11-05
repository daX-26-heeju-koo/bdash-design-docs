## 1. 変更概要
<!-- サーバサイドで行っている処理の変更内容を記載 -->
アプリ接客バナー表示APIのレスポンスに pxWidth/pxHeight を追加し、DBの mobile_banners の px_width/px_height を参照する。

## 2. 詳細

### 2-1. 変更内容
<!-- 必要に応じて項目を増やす -->

**変更対象ファイルや処理の役割**
<!-- ここに役割を記載 -->
- mobile_banners テーブルから、px_width, px_height カラムの値を読み取る
- レスポンスパラメータに pxWidth, pxHeight を含めて返す

**変更箇所（リポジトリ名/ファイルパス）**
<!-- ここにファイルパスを記載 -->
- f-scratch/zelda-receptions4th
  - /src/main/java/com/fromscratch/dao/impl/JdbcMobileReceptionDao.java
  - /src/main/java/com/fromscratch/model/mobile/MobileBanner.java
  - /src/main/java/com/fromscratch/model/mobile/MobileResponseReception.java

**変更前**
<!-- ここに変更前の内容を記載 -->
レスポンスに pxWidth/pxHeight は含まれない

**変更後**
<!-- ここに変更後の内容を記載 -->
レスポンスに pxWidth/pxHeight を追加

---

## 3. 考慮事項

### 3-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  不要

- **理由 / 対応内容**  
  追加のフィールド読込/シリアライズのみで影響は軽微。

---

### 3-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  不要

- **理由 / 対応内容**  
  既存のバナー情報に付随するサイズ情報の追加のみで、新規の権限制御は不要。

---

### 3-3. 互換性

- **検討要否**  
  要

- **理由 / 対応内容**  
  追加フィールドのみのため後方互換。

## 4. 参考リンク
- PR: https://github.com/f-scratch/zelda-receptions4th/pull/550
