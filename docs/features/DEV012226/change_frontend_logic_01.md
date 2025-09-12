# 【詳細設計書】フロントエンドIF挿入処理改修

## 1. 変更概要
ネスト対応のIF挿入置換処理の新規実装と、既存のIF挿入処理をネスト対応に改修する。また、関連するエラーメッセージリソースの追加も行う。

## 2. 詳細

### 2-1. ネスト対応置換処理の新規追加

**変更対象ファイルや処理の役割**  
ネスト構造に対応した軽量なIF挿入置換処理を提供する新規ファイル

**変更箇所（リポジトリ名/ファイルパス）**  
zelda-action4th/app/javascript/src/composables/if_insert/unstyled_replacer.ts

**変更前**  
- ファイルが存在しない

**変更後**  
- ネスト対応の軽量IF挿入置換処理を新規追加
- 3階層までの入れ子構造に対応
- パフォーマンスを考慮した軽量な実装

---

### 2-2. ネストIF挿入パース処理の共通化

**変更対象ファイルや処理の役割**  
サイドパネルでのIF挿入処理を行う基盤クラス。ネスト構造のパース処理を強化・共通化する。

**変更箇所（リポジトリ名/ファイルパス）**  
zelda-action4th/app/javascript/src/composables/mail/side_panel/insertions/baseInsertions.ts

**変更前**  
- 単層IF文のパース処理のみ
- ネスト構造への対応が不十分

**変更後**  
- ネストIF挿入パース処理を共通化し強化
- 3階層までの入れ子構造に対応
- パース処理の最適化とリファクタリング

---

### 2-3. テキストメールGUI版IF挿入のネスト対応

**変更対象ファイルや処理の役割**  
テキストメールのGUIエディターでのIF挿入処理（テキストメールのみ対応）

**変更箇所（リポジトリ名/ファイルパス）**  
zelda-action4th/app/javascript/src/composables/mail/gui/if_insert.js

**変更前**  
- 従来の単層IF挿入処理のみ

**変更後**  
- テキストメール用GUI版IF挿入にネスト対応置換処理を適用
- unstyled_replacer.tsを活用した軽量化

---

### 2-4. HTMLエディタIF挿入のネスト対応

**変更対象ファイルや処理の役割**  
HTMLエディターでのIF挿入処理

**変更箇所（リポジトリ名/ファイルパス）**  
zelda-action4th/app/javascript/src/composables/mail/html/if_insert.js

**変更前**  
- 従来の単層IF挿入処理のみ

**変更後**  
- HTMLエディタIF挿入にネスト対応置換処理を適用
- unstyled_replacer.tsを活用したパフォーマンス改善

---

### 2-5. テキストメールエディタの条件判定改修

**変更対象ファイルや処理の役割**  
テキストメールエディターのIF挿入条件判定処理

**変更箇所（リポジトリ名/ファイルパス）**  
zelda-action4th/app/javascript/src/composables/mail/gui/elements.js

**変更前**  
- 複雑な条件判定ロジック

**変更後**  
- テキストエディタIF挿入条件判定の簡素化
- ネスト対応に伴う条件判定の最適化

---

### 2-6. テキストメールIF挿入開始条件の修正

**変更対象ファイルや処理の役割**  
テキストメールエディターのメインコンポーネント

**変更箇所（リポジトリ名/ファイルパス）**  
zelda-action4th/app/javascript/src/pages/mails/contents/Editor/index.vue

**変更前**  
- 従来のIF挿入開始条件

**変更後**  
- テキストメールIF挿入開始条件の修正
- ネスト対応に伴う条件の調整

---

### 2-7. エラーメッセージ追加

**変更対象ファイルや処理の役割**  
IF挿入関連のエラーメッセージリソースファイル

**変更箇所（リポジトリ名/ファイルパス）**  
- zelda-action4th/app/javascript/src/locales/common.yml
- zelda-action4th/app/javascript/src/locales/resources/mail_contents.yml

**変更前**  
- ネスト関連のエラーメッセージが不足
- エラー理由の詳細が不十分

**変更後**  
- IF挿入入れ子上限超過のエラーメッセージ追加
- IF挿入関連のエラー理由メッセージを拡充

---

### 2-8. エラーメッセージ定数追加

**変更対象ファイルや処理の役割**  
IF挿入のエラー時に使用される定数定義

**変更箇所（リポジトリ名/ファイルパス）**  
zelda-action4th/app/javascript/src/composables/mail/common_consts.js

**変更前**  
- ネスト関連のエラーメッセージ定数が存在しない

**変更後**  
- IF挿入の入れ子エラー時のエラーメッセージ定数を追加

---

### 2-9. ストア関数の追加

**変更対象ファイルや処理の役割**  
HTMLエディター用のストア（状態管理）

**変更箇所（リポジトリ名/ファイルパス）**  
- zelda-action4th/app/javascript/src/store/modules/pages/mails/editor/cui.js
- zelda-action4th/app/javascript/src/composables/stores/mail/html_editor.js

**変更前**  
- dataFileColumns更新機能が不足

**変更後**  
- dataFileColumnsの個別更新ミューテーション追加
- htmlEditorストアに更新関数を追加

---

### 2-10. 検証失敗モーダルの改善

**変更対象ファイルや処理の役割**  
IF挿入の検証失敗時に表示されるモーダルコンポーネント

**変更箇所（リポジトリ名/ファイルパス）**  
zelda-action4th/app/javascript/src/components/common/modal/insert/InspectionFailedModal.vue

**変更前**  
- 不整合データ表示にrevision情報が不足

**変更後**  
- 不整合データ表示にrevision情報を追加
- ユーザーへの情報提供の向上

---

## 3. 考慮事項

### 3-1. パフォーマンス

- **チェック内容**  
  - ネスト処理によるフロントエンドの応答性への影響は許容範囲内か？  
  - unstyled_replacer.tsの軽量化により、従来より高速化されているか？  
  - テキストメール専用のGUI処理は最適化されているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  unstyled_replacer.tsは従来の重い処理を軽量化することでパフォーマンスを改善している。テキストメール専用のネスト処理も効率的なアルゴリズムを使用し、大量のIF文でもスムーズな編集操作を実現する。

---

### 3-2. 権限

- **チェック内容**  
  - フロントエンドでの権限制御に変更はないか？  
  - テキストメール専用機能追加により新たな権限制御が必要か？

- **検討要否**  
  不要

- **理由 / 対応内容**  
  既存のIF挿入機能の権限制御はそのまま維持され、ネスト機能は機能の拡張であるため新たな権限制御は不要。テキストメール専用機能も既存の権限体系内で動作する。