## 1. 変更概要
IF置換処理をネスト構造対応に全面改修し、階層レベル管理と効率的なブロック処理アルゴリズムを実装する。従来の単一パスによる処理から、ブロック収集→階層計算→内側から順に処理する方式に変更し、複雑なIF入れ子構造を正確に処理する。

## 2. 詳細

### 2-1. 変更内容

**変更対象ファイルや処理の役割**
IF置換処理の中核となるサービスクラスで、ネスト構造の検出・解析・処理を実装

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/services/previews/if_replacer_service.rb

**変更前**
```ruby
# 既存の正規表現（ネスト非対応）
DATA_REGEX = /##__IF_DF(\d+)-(\d+)@.+?__##.+?##__IF_END__##/m.freeze

class Replacer < BaseIfReplacer
  attr_reader :policy, :reason, :content

  def initialize(options = {})
    @policy = options[:policy]
    @reason = options[:reason]
    @content = options[:content]
  end
end

# 単一パスでの置換処理
def replace(text, to_span: false)
  style = ''
  
  text.gsub(REPLACER_REGEX) do |txt|
    file_id, col_id, operator, arguments, content = Regexp.last_match[1, 5]
    # ... 単一ブロック処理 ...
    replacer = Replacer.new(rep_args)
    replacer.to_span if to_span
  end + style
end
```

**変更後**
```ruby
# ネスト対応正規表現（開始・終了タグを分離）
DATA_REGEX = /##__IF_DF(\d+)-(\d+)|##__IF_END__##/m.freeze

class Replacer < BaseIfReplacer
  attr_reader :policy, :reason, :content, :level

  def initialize(options = {})
    @policy = options[:policy]
    @reason = options[:reason]
    @content = options[:content]
    @level = options[:level]  # 階層レベル情報を追加
  end

  # レベルに応じたCSSクラス名を返す
  def area_class_name
    "level-#{level}"
  end
end

# ネスト対応の複数パス処理
def replace(text, to_span: false)
  @to_span = to_span
  @style_rendered = false

  # 一度のパスで全ブロックを収集し、内側から処理
  result = process_nested_if_areas(text)

  # HTMLメールの場合、スタイルを追加
  result += @style_template.render if to_span && @style_rendered

  result
end
```

---

### 2-2. 変更内容

**変更対象ファイルや処理の役割**
ネストしたIFブロックの効率的な処理アルゴリズム実装

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/services/previews/if_replacer_service.rb（ネスト処理メソッド群）

**変更前**
ネスト処理機能なし

**変更後**
```ruby
# ネストしたIFブロックを効率的に処理
def process_nested_if_areas(text)
  areas = collect_all_areas(text)
  return text if areas.empty?

  # 並び替えてブロックの情報を作成
  area_info = build_area_info(areas)

  # indexが大きく、階層が深い方から順に処理
  result = text.dup
  processed_map = {}
  area_info.each do |info|
    area = info[:area]
    depth = info[:depth_level]

    offset_adjustment = calculate_offset_adjustment(processed_map, info[:children])

    start_pos, end_pos = area
    # オフセット調整を適用
    adjusted_start = start_pos
    adjusted_end = end_pos + offset_adjustment

    area_text = result[adjusted_start...adjusted_end]
    replacement = process_single_area(area_text, depth)

    # 置換を実行
    result[adjusted_start...adjusted_end] = replacement

    # 後続のブロックのためにオフセットを調整
    length_diff = replacement.length - (adjusted_end - adjusted_start)
    processed_map[area] = { length_diff: length_diff }
  end

  result
end
```

---

### 2-3. 変更内容

**変更対象ファイルや処理の役割**
全ブロック収集とスタック処理による階層構造解析

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/services/previews/if_replacer_service.rb（ブロック収集・解析メソッド）

**変更前**
階層構造解析機能なし

**変更後**
```ruby
# 全ブロックを一度のパスで収集（スタック処理）
def collect_all_areas(text)
  stack = []
  areas = []
  offset = 0

  while offset < text.length
    idx_if = text.index('##__IF_DF', offset)
    idx_end = text.index('##__IF_END__##', offset)

    break if idx_if.nil? && idx_end.nil?

    if !idx_if.nil? && (idx_end.nil? || idx_if < idx_end)
      stack << idx_if
      offset = idx_if + '##__IF_DF'.length
    elsif !idx_end.nil?
      start_pos = stack.pop
      if start_pos
        end_pos = idx_end + '##__IF_END__##'.length
        areas << [start_pos, end_pos]
      end
      offset = idx_end + '##__IF_END__##'.length
    end
  end

  areas
end

# ブロックの情報を作成（階層計算・ソート）
def build_area_info(areas)
  area_info = areas.map do |area|
    start_pos, end_pos = area

    parents = []
    children = []
    areas.each do |other|
      parents << other if other[0] < start_pos && other[1] > end_pos
      children << other if other[0] > start_pos && other[1] < end_pos
    end

    depth = parents.length
    {
      area: area,
      depth_level: depth + 1, # rootのdepth_levelが1になるように調整
      children: children
    }
  end

  # 開始位置（降順）→ 深さ（降順）でソート
  area_info.sort_by { |info| [-info[:area][0], -info[:depth_level]] }
end
```

---

### 2-4. 変更内容

**変更対象ファイルや処理の役割**
オフセット調整とReplacerクラスを使用した単一ブロック処理

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/services/previews/if_replacer_service.rb（オフセット・単一処理メソッド）

**変更前**
オフセット管理機能なし

**変更後**
```ruby
# オフセット調整を計算（子ブロック処理による文字数変更に対応）
def calculate_offset_adjustment(processed_map, children)
  return 0 if children.empty?

  # 全ての子ブロックが処理済みかチェック
  return 0 unless children.all? { |child| processed_map.key?(child) }

  # 子ブロックのlength_diffの合計
  children.sum { |child| processed_map[child][:length_diff] }
end

# 単一ブロックの処理（既存のReplacerクラスを使用）
def process_single_area(area_text, depth)
  return area_text unless area_text =~ REPLACER_REGEX

  file_id, col_id, ope, arguments, content = Regexp.last_match[1, 5]
  column = id_columns[col_id.to_i]
  
  rep_args = {
    data_file_id: file_id.to_i,
    column: column,
    operator: ope,
    arguments: arguments,
    content: content,
    level: depth,  # 階層レベルを追加
    timezone: @timezone
  }

  # 権限処理やテストデータ処理は従来通り
  # ...権限・テストデータ処理...

  replacer = Replacer.new(rep_args)
  
  if @to_span
    replaced = replacer.to_span
    @style_rendered = true if replaced.present?
    replaced || area_text
  else
    next area_text unless rep_args.key?(:test_data)
    replacer.evaluate ? content : ''
  end
end
```

---

### 2-5. 変更内容

**変更対象ファイルや処理の役割**
データ挿入可能モジュールのネスト対応IF文解析機能

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/models/concerns/contents/data_insertable.rb

**変更前**
```ruby
# ネスト非対応の正規表現
IF_REGEX = /##__IF_DF(?<data_file_id>\d+)-(?<data_file_column_id>\d+).*?##__IF_END__##/m.freeze

# 従来のID取得処理
def if_insert_data_file_ids
  get_ids(IF_REGEX, :data_file_id)
end

def if_insert_data_file_column_ids
  get_ids(IF_REGEX, :data_file_column_id)
end

def if_insertion_count
  captured_keys_count(IF_REGEX, :data_file_id)
end
```

**変更後**
```ruby
# ネスト対応の正規表現（開始・終了タグ分離）
IF_REGEX = /##__IF_DF(\d+)-(\d+)|##__IF_END__##/m.freeze

# ネスト対応のID取得処理
def if_insert_data_file_ids
  get_if_ids(:data_file_id)
end

def if_insert_data_file_column_ids
  get_if_ids(:data_file_column_id)
end

def if_insertion_count
  if_captured_keys_count(:data_file_id)
end

# IF文挿入で使用するIDを取得（ネスト対応）
def get_if_ids(capture_name)
  if_ids = []
  scan_targets.each do |target|
    next if target.blank?
    if_ids |= get_if_pairs(target).map { |id| id[capture_name] }.uniq
  end
  if_ids
end

# IF文挿入で使用するIDのペアを取得（スタック処理）
def get_if_pairs(target)
  result = []
  stack = []

  target.scan(IF_REGEX) do |match|
    if match[0] && match[1] # ##__IF_DF の場合
      stack << { data_file_id: match[0].to_i, data_file_column_id: match[1].to_i }
    elsif stack.any? # ##__IF_END__## の場合 かつ 対応する開始タグがある場合のみ
      result << stack.pop
    end
  end

  result
end

# IF文の数をカウント（ネスト対応）
def if_captured_keys_count(capture_name, unique: false)
  keys = []
  scan_targets.each do |target|
    keys |= get_if_pairs(target).map { |id| id[capture_name] }
  end
  unique ? keys.uniq.size : keys.size
end
```

---

### 2-6. 変更内容

**変更対象ファイルや処理の役割**
IF置換テンプレートでの階層クラス付与とギアアイコン追加

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/services/previews/templates/if_replacer.slim

**変更前**
```slim
span.if-replacer.replacer-label
  span.if-insert-area
    span.if-insert-content
      == content
  span.if-insert-display
    span.if-insert-label
      = label
    span.if-insert-condition-container
      span.if-insert-condition
        = condition
```

**変更後**
```slim
span.if-replacer.replacer-label
  span.if-insert-area class=area_class_name
    span.if-insert-content
      == content
  span.gear-wrapper
    == File.read(Rails.root.join('app/assets/images/common/icon_ifsetting.svg'))
    span.if-insert-display
      span.if-insert-label
        = label
      span.if-insert-condition-container
        span.if-insert-condition
          = condition
```

---

### 2-7. 変更内容

**変更対象ファイルや処理の役割**
IF置換スタイルテンプレートでの階層別スタイル定義

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/services/previews/templates/if_replacer_style.slim

**変更前**
```scss
.if-replacer
  text-align: center
  pointer-events: auto
```

**変更後**
```scss
.if-replacer
  text-align: center
  pointer-events: auto
  // 強制的に色をリセット
  color: #333 !important

  .if-insert-area
    // 階層レベル別のスタイル
    &.level-1
      border-left: 4px solid #fcbd00
      background-color: rgba(252, 189, 0, 0.1)
    
    &.level-2
      border-left: 4px solid #61aef2
      background-color: rgba(97, 174, 242, 0.1)
    
    &.level-3
      border-left: 4px solid #b1cc00
      background-color: rgba(177, 204, 0, 0.1)

  .gear-wrapper
    position: relative
    display: inline-block
    
    svg
      width: 16px
      height: 16px
      opacity: 0.7
      transition: opacity 0.2s ease
      
    &:hover svg
      opacity: 1
```

---

## 3. 考慮事項

### 3-1. パフォーマンス

- **チェック内容**  
  - ネスト処理での複数パス処理が性能に影響しないか？  
  - 大量のIFブロックでの処理時間は許容範囲か？  
  - オフセット調整計算が効率的に行われているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  `collect_all_areas`メソッドでは一度のスキャンで全ブロックを収集し、O(n)の計算量を実現している。`build_area_info`では各ブロックの親子関係計算でO(n²)となるが、実際のIFブロック数は限定的であり許容範囲内。`calculate_offset_adjustment`では子ブロックの処理済み状態をMapで管理し、効率的なオフセット調整を実現する。

---

### 3-2. 正確性とエラーハンドリング

- **チェック内容**  
  - スタック処理での開始・終了タグの整合性は保たれるか？  
  - 不正なネスト構造に対する適切な処理があるか？  
  - オフセット調整での文字位置ずれは発生しないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  `collect_all_areas`と`get_if_pairs`の両メソッドでスタック処理を使用し、開始・終了タグの対応関係を正確に管理する。`stack.pop`時の`nil`チェックにより不正な構造を検出し、対応するタグがない場合は処理をスキップする。`processed_map`によるlength_diffの累積計算で、複数ブロック処理時の文字位置ずれを防ぐ。

---

### 3-3. メモリ使用量とリソース管理

- **チェック内容**  
  - areas配列やarea_info配列の大きさは適切に制限されるか？  
  - processed_mapのメモリリークは発生しないか？  
  - 文字列操作での無駄なコピーは避けられているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  IFブロックの数は実用的な範囲内に自然に制限され、配列サイズは問題にならない。`processed_map`はメソッド内のローカル変数として適切にスコープ管理される。`result = text.dup`で初期コピーを行い、その後は`result[range] = replacement`による部分置換で効率的な文字列操作を実現する。

---

### 3-4. 後方互換性と拡張性

- **チェック内容**  
  - 既存の単一レベルIF文は正常に動作するか？  
  - 新しい正規表現での従来機能への影響はないか？  
  - 将来の階層拡張に対応できる設計か？

- **検討要否**  
  要

- **理由 / 対応内容**  
  単一レベルIF文は`depth_level: 1`として処理され、既存の`Replacer`クラスとの互換性を保つ。`DATA_REGEX`の変更は`IF_REGEX`にも同様に適用し、全体的な一貫性を確保する。`area_class_name`メソッドで`level-#{level}`形式のクラス名を生成し、CSS側での階層拡張に柔軟に対応する設計とする。