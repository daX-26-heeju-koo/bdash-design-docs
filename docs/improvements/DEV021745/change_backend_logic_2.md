## 1. 変更概要
<!-- サーバサイドで行っている処理の変更内容を記載 -->
release-stg[0-9][0-9] ブランチでのアセットデプロイ時に、S3アップロードパスから環境変数 $RAILS_ENV を削除し、他の環境と同様のパス構造に統一する。

## 2. 詳細

### 2-1. 変更内容
<!-- 必要に応じて項目を増やす -->

**変更対象ファイルや処理の役割**
<!-- ここに役割を記載 -->
CircleCIでのデプロイ時に、コンパイル済みのアセット(CSS/JS等)をS3バケットにアップロードするシェルスクリプト。ブランチ名に応じて異なる環境(production/releasec/staging)へデプロイする。

**変更箇所（リポジトリ名/ファイルパス）**
<!-- ここにファイルパスを記載 -->
zelda-clerk4th/.circleci/deployassets2s3.sh

※ 書かれている処理内容は zelda-cms4th/.circleci/deployassets2s3.sh と全く同様

**変更前**
<!-- ここに変更前の内容を記載 -->
```bash
elif [[ "$CIRCLE_BRANCH" =~ release-stg[0-9][0-9] ]]; then
  export RAILS_ENV=staging$(echo $CIRCLE_BRANCH | cut -c 12-14)
  export S3_BUCKET="bdash4-cdn-assets-bdash-works"
  export WEBPACKER_ASSET_HOST="https://cdn.assets.bdash.works"

  WEBPACKER_PRECOMPILE=false bundle exec rake assets:clobber assets:precompile
  ./node_modules/.bin/webpack --config config/webpack/production.js
  aws s3 sync public/assets s3://$S3_BUCKET/${_content_name}/$RAILS_ENV/assets
  aws s3 cp public/assets/.sprockets-manifest-*.json s3://$S3_BUCKET/${_content_name}-$RAILS_ENV-manifests/
  rm -rf public/assets/*
  aws s3 sync ./public/packs s3://$S3_BUCKET/${_content_name}/$RAILS_ENV/packs
  ls -d ./public/packs/* | cut -d' ' -f 9 | grep -vE 'manifest.json$' | xargs rm -rf
```

**変更後**
<!-- ここに変更後の内容を記載 -->
```bash
elif [[ "$CIRCLE_BRANCH" =~ release-stg[0-9][0-9] ]]; then
  export RAILS_ENV=staging$(echo $CIRCLE_BRANCH | cut -c 12-14)
  export S3_BUCKET="bdash4-cdn-assets-bdash-works"
  export WEBPACKER_ASSET_HOST="https://cdn.assets.bdash.works"

  WEBPACKER_PRECOMPILE=false bundle exec rake assets:clobber assets:precompile
  ./node_modules/.bin/webpack --config config/webpack/production.js
  aws s3 sync public/assets s3://$S3_BUCKET/${_content_name}/assets # remove $RAILS_ENV
  aws s3 cp public/assets/.sprockets-manifest-*.json s3://$S3_BUCKET/${_content_name}-$RAILS_ENV-manifests/
  rm -rf public/assets/*
  aws s3 sync ./public/packs s3://$S3_BUCKET/${_content_name}/packs # remove $RAILS_ENV
  ls -d ./public/packs/* | cut -d' ' -f 9 | grep -vE 'manifest.json$' | xargs rm -rf
```

※マニフェストファイルのパス(40行目)は $RAILS_ENV を含んだままとする(他環境と同様)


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
  S3へのアップロードパスの変更のみであり、パフォーマンスへの影響はない。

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
  S3へのアップロードパスの変更のみであり、権限制御には影響を与えない。