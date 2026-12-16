// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, test } from "vitest";

const MIGRATIONS = join(process.cwd(), "supabase/migrations");
const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";

let db: PGlite;

// Supabase가 미리 만들어 두는 역할, auth 스키마, 기본 권한만 흉내 낸다.
// 새 테이블이 anon과 authenticated에 모두 열리는 클라우드 기본값을 그대로 둬서 revoke까지 검증한다.
const SUPABASE_BASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;

/** Data API처럼 역할과 사용자 신원을 정한 트랜잭션 안에서 한 문장을 실행한다. */
function as(user: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ""]);
    await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return tx.query<Record<string, unknown>>(sql, params);
  });
}

function save(user: string | null, url: string, title = "제목") {
  return as(
    user,
    "insert into saved_articles (url, title, author, markdown) values ($1, $2, '', '본문') returning id, user_id, saved_at",
    [url, title],
  );
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_BASE);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
}, 60_000);

beforeEach(async () => {
  await db.exec("delete from auth.users");
  await db.query("insert into auth.users (id, email) values ($1, 'a@example.com'), ($2, 'b@example.com')", [ALICE, BOB]);
});

describe("저장한 글의 접근 범위", () => {
  test("저장한 글은 저장한 사용자의 것이 되고 본인만 읽는다", async () => {
    const saved = await save(ALICE, "https://example.com/a");
    expect(saved.rows[0].user_id).toBe(ALICE);

    expect((await as(ALICE, "select title from saved_articles")).rows).toEqual([{ title: "제목" }]);
    expect((await as(BOB, "select title from saved_articles")).rows).toEqual([]);
    expect(
      (await as(BOB, "select title from saved_articles where id = $1", [saved.rows[0].id])).rows,
    ).toEqual([]);
  });

  test("다른 사용자의 글은 갱신하거나 지울 수 없다", async () => {
    await save(ALICE, "https://example.com/a");
    expect((await as(BOB, "update saved_articles set title = '바꿈' returning id")).rows).toEqual([]);
    expect((await as(BOB, "delete from saved_articles returning id")).rows).toEqual([]);
    expect((await as(ALICE, "select title from saved_articles")).rows).toEqual([{ title: "제목" }]);
  });

  test("다른 사용자 이름으로 저장하거나 글의 주인을 바꿀 수 없다", async () => {
    await expect(
      as(BOB, "insert into saved_articles (user_id, url, title, markdown) values ($1, 'https://example.com/x', 't', 'm')", [ALICE]),
    ).rejects.toThrow(/permission denied|row-level security/);
    await save(BOB, "https://example.com/b");
    await expect(as(BOB, "update saved_articles set user_id = $1", [ALICE])).rejects.toThrow(
      /permission denied|row-level security/,
    );
  });

  test("로그인하지 않은 요청은 읽기, 저장, 갱신, 삭제가 모두 거부된다", async () => {
    await save(ALICE, "https://example.com/a");
    await expect(as(null, "select title from saved_articles")).rejects.toThrow(/permission denied/);
    await expect(save(null, "https://example.com/b")).rejects.toThrow(/permission denied/);
    await expect(as(null, "update saved_articles set title = 'x'")).rejects.toThrow(/permission denied/);
    await expect(as(null, "delete from saved_articles")).rejects.toThrow(/permission denied/);
  });

  test("본인은 자기 글을 지울 수 있다", async () => {
    await save(ALICE, "https://example.com/a");
    expect((await as(ALICE, "delete from saved_articles returning title")).rows).toHaveLength(1);
    expect((await as(ALICE, "select id from saved_articles")).rows).toEqual([]);
  });

  test("계정을 지우면 그 사용자의 글만 함께 사라진다", async () => {
    await save(ALICE, "https://example.com/a");
    await save(BOB, "https://example.com/b");
    await db.query("delete from auth.users where id = $1", [ALICE]);
    expect((await db.query("select url from saved_articles")).rows).toEqual([{ url: "https://example.com/b" }]);
  });
});

describe("같은 URL 다시 저장", () => {
  test("한 사용자는 같은 URL을 한 건만 가진다. 다른 사용자는 같은 URL을 따로 저장한다", async () => {
    await save(ALICE, "https://example.com/a");
    await expect(save(ALICE, "https://example.com/a")).rejects.toMatchObject({ code: "23505" });
    await expect(save(BOB, "https://example.com/a")).resolves.toBeDefined();
  });

  test("내용을 갱신하면 저장한 시각이 그때로 바뀐다", async () => {
    const first = (await save(ALICE, "https://example.com/a")).rows[0].saved_at as Date;
    await new Promise((resolve) => setTimeout(resolve, 10));
    const updated = await as(ALICE, "update saved_articles set title = '새 제목' where url = $1 returning title, saved_at", [
      "https://example.com/a",
    ]);
    expect(updated.rows[0].title).toBe("새 제목");
    expect((updated.rows[0].saved_at as Date).getTime()).toBeGreaterThan(first.getTime());
  });

  test("http와 https가 아닌 주소는 저장하지 않는다", async () => {
    await expect(save(ALICE, "javascript:alert(1)")).rejects.toMatchObject({ code: "23514" });
  });
});
