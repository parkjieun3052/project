# 토닥 (TODAK)

마음이 편안해지는 순간을 돕는 상담센터 검색 및 정부지원사업 조회 웹 프로젝트입니다.

## 소개

토닥은 사용자가 상담센터를 검색하고 지도와 목록으로 확인할 수 있으며, 상담과 연계된 정부지원사업 정보를 찾아볼 수 있도록 만든 정적 웹 애플리케이션입니다.

현재 구현된 주요 기능은 상담센터 키워드 검색, 지역 검색, 내 주변 검색, 지도 마커 표시, 정부지원사업 목록 조회입니다.

## 주요 기능

- 상담센터 이름 또는 키워드 검색
- 지역 선택을 통한 상담센터 검색
- 브라우저 위치 권한을 이용한 내 주변 검색
- Kakao Map 지도와 검색 결과 목록 연동
- 정부지원사업 카드 목록 조회 및 새로고침
- 외부 API 장애 시 기본 지원사업 데이터 표시
- 로그인·회원가입 화면 및 역할별 회원가입 입력 UI

## 기술 스택

| 분류 | 기술 |
|---|---|
| 프런트엔드 | HTML5, CSS3, Vanilla JavaScript |
| 빌드 도구 | Vite 8 |
| 지도 및 장소 검색 | Kakao Maps SDK, Kakao Local API |
| 서버 프록시 | Cloudflare Workers |
| 정적 배포 | Cloudflare Workers Static Assets |
| 외부 데이터 | 중앙부처 복지 API, 사회서비스 Open API |

## 프로젝트 구조

```text
.
├── front-end/          # 화면과 브라우저 JavaScript
│   ├── css/            # 페이지별 및 공통 스타일
│   ├── js/             # 검색, 로그인, 회원가입 등 클라이언트 코드
│   ├── icon-img/       # 이미지 및 아이콘
│   └── *.html          # 메인, 검색, 지원, 로그인, 회원가입 페이지
├── src/
│   └── worker.js       # /api/support 프록시 및 정적 자산 라우팅
├── docs/
│   └── TECHNICAL.md    # 상세 기술 문서
├── build.mjs           # Vite 빌드 실행 스크립트
├── vite.config.js      # 개발 서버와 프록시 설정
├── wrangler.jsonc      # Cloudflare Workers 배포 설정
└── package.json
```

## 화면 구성

| 페이지 | 설명 |
|---|---|
| `index.html` | 서비스 소개 및 주요 메뉴 |
| `search.html` | 상담센터 검색 및 지도 표시 |
| `support.html` | 정부지원사업 목록 조회 |
| `login.html` | 로그인 화면 |
| `sign-up.html` | 개인·기관 회원가입 화면 |

## 동작 구조

```mermaid
flowchart LR
    User[사용자 브라우저]
    Assets[정적 웹 파일]
    Worker[Cloudflare Worker]
    Kakao[Kakao Maps / Local API]
    Welfare[복지 및 사회서비스 API]

    User -->|HTML/CSS/JS 요청| Assets
    User -->|상담센터 검색| Kakao
    User -->|지원사업 조회| Worker
    Worker -->|복지 정보 요청| Welfare
    Welfare -->|JSON/XML 응답| Worker
    Worker -->|정상화된 결과| User
```

- 상담센터 검색은 브라우저에서 Kakao Local API를 호출합니다.
- 정부지원사업 조회는 Cloudflare Worker의 `/api/support` 프록시를 통해 외부 API를 호출합니다.
- 외부 응답 형식과 필드 차이에 대응하기 위해 프런트에서 JSON/XML 응답을 정규화합니다.

## 시작하기

### 요구 사항

- Node.js 18 이상 권장
- npm
- Kakao Maps 및 Local API 키
- 정부지원사업 조회를 위한 공공데이터 또는 사회서비스 API 키

### 설치

```bash
npm install
```

### 환경 변수

로컬 개발용 환경 변수는 `front-end/.env`에 설정합니다.

```env
VITE_KAKAO_JAVASCRIPT_KEY=your_kakao_javascript_key
VITE_KAKAO_REST_API_KEY=your_kakao_rest_api_key
VITE_SUPPORT_PROXY_ENDPOINT=/api/support
VITE_PUBLIC_DATA_TIMEOUT_MS=10000
VITE_SUPPORT_ROWS_PER_PAGE=100
VITE_SUPPORT_MAX_PAGES=5

VITE_SOCIAL_SERVICE_API_KEY=your_social_service_api_key
VITE_PUBLIC_DATA_API_KEY=your_public_data_api_key
VITE_PUBLIC_DATA_KEY_PARAM=ServiceKey

VITE_SOCIAL_SERVICE_BASE_URL=https://api.socialservice.or.kr:444/api/service
VITE_PUBLIC_DATA_NATIONAL_URL=https://apis.data.go.kr/B554287/NationalWelfareInformationsV001/NationalWelfarelistV001
VITE_PUBLIC_DATA_LOCAL_URL=your_local_support_api_url
VITE_PUBLIC_DATA_YOUTH_URL=your_youth_support_api_url
VITE_WELFARE_SEARCH_WORDS=정신건강,심리상담,자살예방,마음건강
VITE_WELFARE_THEME_CODES=
```

실제 API 키는 GitHub에 올리지 마세요. 배포 환경에서는 키를 Cloudflare Workers 환경 변수로 주입해야 합니다.

Worker에서 사용하는 주요 환경 변수:

```text
DATA_API_KEY
DATA_API_KEY_PARAM
SOCIAL_SERVICE_BASE_URL
PUBLIC_DATA_NATIONAL_URL
PUBLIC_DATA_LOCAL_URL
PUBLIC_DATA_YOUTH_URL
```

## 실행

### 개발 서버

```bash
npm run dev
```

기본 경로는 Vite가 안내하는 로컬 주소입니다.

### 빌드

```bash
npm run build
```

빌드 산출물은 `dist` 디렉터리에 생성됩니다.

### 미리보기

```bash
npm run preview
```

## Cloudflare 배포

`wrangler.jsonc`는 빌드 결과물과 Worker를 다음과 같이 연결합니다.

- Worker 진입점: `src/worker.js`
- 정적 파일 위치: `dist`
- 정적 자산 바인딩: `ASSETS`

배포 전에 `dist` 빌드와 `DATA_API_KEY` 등 Worker Secret을 설정해야 합니다.

## 현재 구현 범위

- 상담센터 검색과 지도 표시는 실제 Kakao API 연동으로 동작합니다.
- 정부지원사업 목록은 Worker 프록시와 fallback 데이터 구조를 사용합니다.
- 로그인·회원가입 화면의 입력 검증은 구현되어 있지만 실제 인증 서버와 데이터베이스 저장은 아직 없습니다.
- 일부 상담사 찾기 및 약관 링크는 안내 알림만 표시합니다.
- `search.js`는 현재 페이지 로딩 코드와 연결되어 있지 않습니다.

자세한 기능별 구현 현황과 외부 API 구조는 [기술 문서](docs/TECHNICAL.md)를 참고하세요.

## 보안 주의 사항

- `.env`와 `.dev.vars` 같은 비밀 설정 파일을 커밋하지 마세요.
- 공개 저장소에 Kakao REST 키를 직접 포함하지 마세요.
- 정부지원사업 API 키는 Worker 서버 측에서 주입되도록 구성되어 있습니다.
- 상담센터 검색에 사용되는 브라우저 환경 변수는 빌드 산출물에 노출될 수 있으므로 도메인 제한 등을 설정하는 것이 좋습니다.

## 라이선스

현재 패키지 설정 기준 라이선스는 ISC입니다.
