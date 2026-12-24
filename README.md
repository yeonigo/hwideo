# VIDEO ARCHIVE

옛날 한국 비디오 대여점에서 영감을 받은 개인 영화·드라마 아카이브 프런트엔드 시안입니다.

## GitHub Pages 배포
1. GitHub에서 `vhs-archive` 저장소를 생성합니다.
2. 이 폴더 안의 파일 4개(`index.html`, `styles.css`, `data.js`, `app.js`)와 README를 저장소 루트에 업로드합니다.
3. 저장소의 **Settings → Pages**로 이동합니다.
4. **Deploy from a branch** 선택 → Branch `main` → Folder `/ (root)` → Save.
5. 배포가 완료되면 GitHub Pages 주소에서 확인합니다.

## 현재 구현된 기능
- VHS 테이프 옆면 진열
- 테이프마다 색상과 세로 제목 적용
- 호버 시 앞으로 튀어나오는 효과
- 클릭 시 테이프를 꺼내는 애니메이션과 상세 정보 창
- 제목 검색, 종류 및 감상 상태 필터
- 모바일 대응

## Notion 연동
현재 `data.js`는 화면 확인용 예시 데이터입니다. 실제 연동은 Notion Integration과 데이터베이스 ID, GitHub Actions Secrets 설정 후 추가합니다. Notion API 토큰을 HTML/JS 파일에 넣지 말고 GitHub Actions Secrets에 보관해야 합니다.
