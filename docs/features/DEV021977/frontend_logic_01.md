# 【詳細設計書】DEV021977_FANSHIP Push通知行動ログ追加 - フロントエンドロジック変更

## 1. 変更概要
FANSHIPのPush通知行動ログをUIで表示するため、削除不可データタイプの配列に追加し、多言語リソースにラベルを追加する。

## 2. 詳細

### 2-1. 変更内容

**変更対象ファイルや処理の役割**
データファイル詳細画面のヘッダーコンポーネント。データファイルの削除可否判定を行っている。

**変更箇所（リポジトリ名/ファイルパス）**
zelda-preparation4th/app/javascript/src/components/headers/DataFileDetailHeader.vue

**変更前**
```javascript
[
  'activities_yappli',
  'cms_form_records',
  'recep_form_records',
  'line_sync_records',
  'optout_mail',
  'unsubscribed_addresses'
].includes(internalDataType.value)
```

**変更後**
```javascript
[
  'activities_yappli',
  'cms_form_records',
  'recep_form_records',
  'line_sync_records',
  'optout_mail',
  'unsubscribed_addresses',
  'activities_push_fanship'
].includes(internalDataType.value)
```

---

**変更対象ファイルや処理の役割**
多言語リソースファイル。データファイル詳細画面で使用される日本語・英語のラベル定義を管理している。

**変更箇所（リポジトリ名/ファイルパス）**
zelda-preparation4th/app/javascript/src/locales/resources/data_file_detail.yml

**変更前**
```yaml
ja:
  data_file_detail:
    record_expiration_setting:
      column_label:
        activities_web: PV/Click日時
        activities_sdk: ログ発生時刻
        activities_mail: 行動日時
        activities_line: 行動日時
        activities_sms: 行動日時
        activities_push: 行動日時
        activities_web_reception: 行動日時
        activities_mobile_reception: 行動日時
        activities_recommend: 行動日時
        activities_yappli: 行動日時
        cms_form_records: 回答日時
        recep_form_records: 回答日時
```

**変更後**
```yaml
ja:
  data_file_detail:
    record_expiration_setting:
      column_label:
        activities_web: PV/Click日時
        activities_sdk: ログ発生時刻
        activities_mail: 行動日時
        activities_line: 行動日時
        activities_sms: 行動日時
        activities_push: 行動日時
        activities_push_fanship: イベント発生時刻
        activities_web_reception: 行動日時
        activities_mobile_reception: 行動日時
        activities_recommend: 行動日時
        activities_yappli: 行動日時
        cms_form_records: 回答日時
        recep_form_records: 回答日時
```

同様に英語リソースにも対応するラベルが追加される。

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
  配列への要素追加と多言語リソースの追加のみで、パフォーマンスへの影響はない。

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
  既存のPush通知行動ログと同様の権限制御が適用される。UIの表示制御のみの変更で、新たな権限制御は不要。
