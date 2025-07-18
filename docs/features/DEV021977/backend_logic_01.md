# 【詳細設計書】DEV021977_FANSHIP Push通知行動ログ追加 - バックエンドロジック変更

## 1. 変更概要
FANSHIPのPush通知行動ログを追加するため、内部データ定義とレコード保持期間設定にactivities_push_fanshipを追加する。

## 2. 詳細

### 2-1. 変更内容

**変更対象ファイルや処理の役割**
内部データタイプの定義を管理するモデルクラス。データファイルの種別を識別するためのenumを定義している。

**変更箇所（リポジトリ名/ファイルパス）**
zelda-preparation4th/app/models/vortex/internal_datum.rb

**変更前**
```ruby
enum internal_data_type: {
  activities_web: 1,
  conversions: 2,
  query_parameters: 3,
  activities_sdk: 4,
  cart_items: 5,
  favorites: 6,
  browse_items: 7,
  line_sync_records: 8,
  cms_form_records: 9,
  recep_form_records: 10,
  activities_mail: 11,
  optout_mail: 12,
  unreachable_addresses: 13,
  activities_line: 14,
  activities_sms: 15,
  activities_push: 16,
  activities_web_reception: 17,
  activities_mobile_reception: 18,
  activities_recommend: 19,
  bi_reports: 20,
  scoring_stages: 21,
  segments: 22,
  customer_watch_records: 23,
  app_conversions: 24,
  activities_yappli: 25,
  scenario_result_list: 26,
  unsubscribed_addresses: 27,
  activities_web_relative: 28,
  activities_sdk_relative: 29,
  conversions_relative: 30,
  app_conversions_relative: 31,
  activities_ai_recommend: 32,
  ai_recommend_item_performances: 33,
  activities_realtime_mail: 34,
  unreachable_addresses_realtime: 35
}
```

**変更後**
```ruby
enum internal_data_type: {
  activities_web: 1,
  conversions: 2,
  query_parameters: 3,
  activities_sdk: 4,
  cart_items: 5,
  favorites: 6,
  browse_items: 7,
  line_sync_records: 8,
  cms_form_records: 9,
  recep_form_records: 10,
  activities_mail: 11,
  optout_mail: 12,
  unreachable_addresses: 13,
  activities_line: 14,
  activities_sms: 15,
  activities_push: 16,
  activities_web_reception: 17,
  activities_mobile_reception: 18,
  activities_recommend: 19,
  bi_reports: 20,
  scoring_stages: 21,
  segments: 22,
  customer_watch_records: 23,
  app_conversions: 24,
  activities_yappli: 25,
  scenario_result_list: 26,
  unsubscribed_addresses: 27,
  activities_web_relative: 28,
  activities_sdk_relative: 29,
  conversions_relative: 30,
  app_conversions_relative: 31,
  activities_ai_recommend: 32,
  ai_recommend_item_performances: 33,
  activities_realtime_mail: 34,
  unreachable_addresses_realtime: 35,
  activities_push_fanship: 36
}
```

---

**変更対象ファイルや処理の役割**
レコード保持期間設定のユースケースクラス。内部データタイプごとの期間指定カラムマッピングを管理している。

**変更箇所（リポジトリ名/ファイルパス）**
zelda-preparation4th/app/usecases/vortex/record_expiration_settings/submit_usecase.rb

**変更前**
```ruby
INTERNAL_DATA_DUE_COLUMNS_MAP = {
  activities_web: 'ACTION_TIME',
  activities_sdk: 'ACTION_TIME',
  activities_mail: 'ACTION_TIME',
  activities_line: 'ACTION_TIME',
  activities_sms: 'ACTION_TIME',
  activities_push: 'ACTION_TIME',
  activities_web_reception: 'TIMESTAMP',
  activities_mobile_reception: 'TIMESTAMP',
  activities_recommend: 'ACTION_TIME',
  activities_yappli: 'ACTION_TIME',
  cms_form_records: 'ANSWERED_AT',
  recep_form_records: 'ANSWERED_AT'
}.freeze
```

**変更後**
```ruby
INTERNAL_DATA_DUE_COLUMNS_MAP = {
  activities_web: 'ACTION_TIME',
  activities_sdk: 'ACTION_TIME',
  activities_mail: 'ACTION_TIME',
  activities_line: 'ACTION_TIME',
  activities_sms: 'ACTION_TIME',
  activities_push: 'ACTION_TIME',
  activities_push_fanship: 'ACTION_TIME',
  activities_web_reception: 'TIMESTAMP',
  activities_mobile_reception: 'TIMESTAMP',
  activities_recommend: 'ACTION_TIME',
  activities_yappli: 'ACTION_TIME',
  cms_form_records: 'ANSWERED_AT',
  recep_form_records: 'ANSWERED_AT'
}.freeze
```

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
  既存のactivities_pushと同様の設定追加のみで、新たなパフォーマンス影響はない。レコード保持期間設定により、データの無制限増加は防がれている。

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
  既存のPush通知行動ログと同様の権限制御が適用される。新たな権限制御の実装は不要。
