## 1. 変更概要
<!-- サーバサイドで行っている処理の変更内容を記載 -->
recommend系（recommend4th/recommendmail4th/recommendproducer4th/recommendworker4th）のデプロイ方式を、CIで出力された.tgzアーティファクトを用いる方式へ切替えるため、サービス単位のgroup_varsに変数を追加する。<br>
IT環境は従来通り「git pull方式」を継続する。

## 2. 詳細

### 2-1. 環境共通の設定変更（本番/RC/ステージング等の共通group_vars）
<!-- 必要に応じて項目を増やす -->

**変更対象ファイルや処理の役割**
<!-- ここに役割を記載 -->
recommend4th / recommendmail4th / recommendproducer4th / recommendworker4th サービスに**共通で**適用する変数を定義する

**変更箇所（リポジトリ名/ファイルパス）**
<!-- ここにファイルパスを記載 -->
- darunia-terraformar/ansible/inventory/common/group_vars/recommend4th.yml
- darunia-terraformar/ansible/inventory/common/group_vars/recommendmail4th.yml
- darunia-terraformar/ansible/inventory/common/group_vars/recommendproducer4th.yml
- darunia-terraformar/ansible/inventory/common/group_vars/recommendworker4th.yml

**変更前**
- `deploy_type`: 未指定（各環境 `group_vars/all.yml`の"git-pull"が適用）
- `deploy_service`: 未設定

**変更後（両ファイルとも同様の変更）**
以下を追記する
```yaml
deploy_type: "ci"
deploy_service: "{{ first_repo.name }}"
```

### 2-2. IT環境の設定変更（環境別group_vars）
<!-- 必要に応じて項目を増やす -->

**変更対象ファイルや処理の役割**
<!-- ここに役割を記載 -->

IT環境での recommend4th / recommendmail4th / recommendproducer4th / recommendworker4th サービスに適用する変数を定義する。<br>
`/common/group_vars/` 配下で同変数が定義されていた場合、環境別の変数設定が優先され、上書きする。

**変更箇所（リポジトリ名/ファイルパス）**
- darunia-terraformar/ansible/inventory/it/group_vars/recommend4th.yml
- darunia-terraformar/ansible/inventory/it/group_vars/recommendmail4th.yml
- darunia-terraformar/ansible/inventory/it/group_vars/recommendproducer4th.yml
- darunia-terraformar/ansible/inventory/it/group_vars/recommendworker4th.yml

**変更前**
- `deploy_type`: 未設定

**変更後（両ファイルとも同様の変更）**

以下を追記する
```yaml
deploy_type: "git-pull"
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
  <!-- 例）レポート数には上限が無いため、一度の読込件数を絞り、追加読込を入れる。 -->

パフォーマンス要件の確認はデプロイ後のIT/STG環境のテストにて行う。<br>
リソースが作成される処理は含まれていない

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
  <!-- 例）データファイルの閲覧権限が無い場合は、usecaseの処理の開始時に403を返す。  
  レコメンドアプリ未契約の場合は、アカウント別DBへのアクセスを行わない。 -->

本改修は、権限の変更は含まれていない。<br>
S3から tgz ファイルを取得/展開する処理は、既存の権限設定を維持する。