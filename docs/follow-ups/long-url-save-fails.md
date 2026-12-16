# 약 2,700바이트를 넘는 URL의 글은 다시 시도해도 저장되지 않는다

**Symptom**: 아주 긴 URL(서명된 주소 등)을 변환해 저장하면 "저장하지 못했습니다. 다시 시도해 주세요"가 뜨고, 다시 눌러도 같은 결과가 나온다.

**Observed evidence**: PGlite에서 `saved_articles`와 같은 `unique (uuid, text)` 제약에 무작위 URL을 넣었다. 2,500자는 들어갔고 3,000자는 `54000 index row size 3048 exceeds btree version 4 maximum 2704`로 실패했다. 실제 앱에서는 재현하지 않았다.

**Suspected cause**: `supabase/migrations/20261216080407_create_saved_articles.sql`의 `unique (user_id, url)` B-tree 인덱스가 URL 전체를 담는다. Postgres의 인덱스 항목 크기 한도를 넘으면 insert가 거부된다.

**What was tried**: 우회책을 적용하지 않았다. 보통 길이의 URL은 정상으로 저장되므로 그대로 두었다.

**Proposed next step**: URL 해시를 생성 열로 두고 `unique (user_id, url_hash)`로 바꾸는 마이그레이션을 쓴다. `supabase/saved-articles.test.ts`에 3,000자 URL 저장 테스트를 먼저 추가해 실패를 확인한다.
