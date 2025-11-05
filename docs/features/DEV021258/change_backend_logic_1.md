## 1. 変更概要
<!-- サーバサイドで行っている処理の変更内容を記載 -->
アプリ接客バナー表示APIのレスポンスに、px単位のサイズ(pxWidth/pxHeight)を追加して返却する。

## 2. 詳細

### 2-1. 変更内容
<!-- 必要に応じて項目を増やす -->

**変更対象ファイルや処理の役割**
<!-- ここに役割を記載 -->
- **zelda-receptions4th/src/main/java/com/fromscratch/dao/impl/JdbcMobileReceptionDao.java**
  - structBanner() にて ResultSet から px_width/px_height を読み取り、MobileBanner にマッピング（rs.wasNull() でNULL判定）。

- **zelda-receptions4th/src/main/java/com/fromscratch/model/mobile/MobileBanner.java**
  - 定数 PX_WIDTH/PX_HEIGHT を追加。
  - フィールド pxWidth/pxHeight (Integer, NULL許容) と getter/setter を追加。

- **zelda-receptions4th/src/main/java/com/fromscratch/model/mobile/MobileResponseReception.java**
  - generate() で MobileBanner から pxWidth/pxHeight をセット。
  - Jackson アノテーションでシリアライズ制御を追加：
    - @JsonIgnore: フィールドの直接シリアライズを抑止
    - @JsonProperty("pxWidth"/"pxHeight"): ゲッター経由でキー名を明示
    - @JsonInclude(ALWAYS): 値が null の場合でもキーをレスポンスに含める
    - @JsonPropertyOrder: レスポンスキー順序の固定化（既存互換/検証便宜のため）

- **テスト**
  - MobileBannerTest: pxWidth/pxHeight の getter/setter テストを追加。
  - MobileResponseReceptionTest: generate()/toJson() に pxWidth/pxHeight の検証を追加（null含めAlways出力を確認）。

**変更箇所（リポジトリ名/ファイルパス）**
<!-- ここにファイルパスを記載 -->
- f-scratch/zelda-receptions4th
  - /src/main/java/com/fromscratch/dao/impl/JdbcMobileReceptionDao.java
  - /src/main/java/com/fromscratch/model/mobile/MobileBanner.java
  - /src/main/java/com/fromscratch/model/mobile/MobileResponseReception.java
  - /src/test/java/com/fromscratch/model/mobile/MobileBannerTest.java
  - /src/test/java/com/fromscratch/model/mobile/MobileResponseReceptionTest.java

**変更前**
<!-- ここに変更前の内容を記載 -->
- レスポンスには width(int), height(float: width比) のみで、pxWidth/pxHeight は含まれない。
- DAO は px_width/px_height をマッピングしていない。
- MobileBanner モデルに pxWidth/pxHeight フィールドは存在しない。

**変更後**
<!-- ここに変更後の内容を記載 -->
- レスポンスに "pxWidth", "pxHeight" を追加。型は JSON では String として返却。
- 値がDBに存在しない場合でも、@JsonInclude(ALWAYS) により "pxWidth": null, "pxHeight": null を常に含める。
- DAO で DB カラム(px_width/px_height)を安全に読込（NULL の場合は setter を呼ばない）。
- 既存の width/height の仕様は維持（height は width 比率のfloat）。

**レスポンス例**
```json
{
  "receptions": [{
    "width": "85",
    "height": "0.3647059",
    "pxWidth": "320",
    "pxHeight": "119",
    "closeButtonWidth": "9",
    "closeButtonHeight": "1.0"
  }]
}
```
既存項目は従来通り、pxWidth/pxHeight が追加されるのみ。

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
  - 追加フィールドのみのため後方互換。クライアント側が未知フィールドを無視できる前提。
  - 一部クライアントがキー順序やnull/空文字の扱いに依存している可能性があるため注意。

---

### 3-4. 備考/TODO

- レビュアコメントで「null ではなく空文字で返したい」要望があるため、最終仕様決定に応じて @JsonInclude/ゲッターの戻り値を再検討する必要がある。
- DBカラムの追加は zelda-clerk4th 側で実施。実DBの反映状況は環境ごとに確認が必要。

## 4. 参考リンク
- PR: https://github.com/f-scratch/zelda-receptions4th/pull/550
- DAO差分: https://github.com/f-scratch/zelda-receptions4th/pull/550/files#diff-9f0b8e9c58e48b0d9444411c58e48b0d
- モデル差分: https://github.com/f-scratch/zelda-receptions4th/pull/550/files#diff-f591b1ea5a935a78
- レスポンス差分: https://github.com/f-scratch/zelda-receptions4th/pull/550/files#diff-99b6c4e470b62907
