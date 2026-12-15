# Schedule Sheet (일정 조율 시트)

안 되는 날만 칠하면, 모두 되는 날이 보이는 일정 조율 웹앱입니다.
정기적으로 모이는 소규모 모임(동아리, 스터디, 팀 프로젝트 등)이 시트 하나를 만들어 두고, 각자 안 되는 날짜와 시간대를 칠해 두면 한 달력에서 겹쳐 볼 수 있습니다.

- 웹앱 시연: https://session-sheet-seven.vercel.app
- 기획서: https://hnu-20261326-schedule-sheet.netlify.app
- 작성자: 이정민 (경영정보학과, 20261326)

## 주요 기능

- 아이디로 가입과 로그인
- 시트 만들기, 6자리 코드와 초대 링크로 참여 (시트당 최대 10명)
- 월간 달력에서 불가능한 날짜와 시간대(새벽, 낮, 밤, 종일) 입력
- 여러 날짜 한꺼번에 선택해서 입력
- 참여자별 색과 표시로 겹쳐 보기, 종일 불가인 날 표시
- 월간 메모, 확정 일정 핀, 시트 안 닉네임 변경
- 다른 시트에서 일정 가져오기, 다른 시트에서 초대
- 개인 일정 탭: 내 일정과 시트 일정을 한 달력에서 보기
- 테마, 색 팔레트, 글자 크기 설정과 고대비 모드

## 기술 스택

| 구분 | 사용 기술 |
|---|---|
| 화면 | Next.js (App Router), React, TypeScript, Tailwind CSS |
| 로그인, 데이터베이스 | Supabase (Auth, PostgreSQL, 행 단위 보안 RLS) |
| 배포 | GitHub 저장소 연결 Vercel 자동 배포 |

## 실행 방법

1. 저장소를 내려받고 패키지를 설치합니다.

```
npm install
```

2. 프로젝트 폴더에 `.env.local` 파일을 만들고 Supabase 값을 넣습니다. 이 파일은 `.gitignore`에 포함되어 저장소에 올라가지 않습니다.

```
NEXT_PUBLIC_SUPABASE_URL=본인 Supabase 프로젝트 주소
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=본인 Supabase 공개용(publishable) 키
```

3. 개발 서버를 실행합니다.

```
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

## 보안 안내

- 브라우저에는 공개용(publishable) 키만 사용하며, 비밀 키와 서비스 역할 키는 저장소에 포함하지 않습니다.
- 데이터 접근은 Supabase의 행 단위 보안(RLS) 규칙으로 제한됩니다.
