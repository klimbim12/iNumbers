# iNumbers

교과서 PDF 페이지를 시트 칸에 배치해서 **Numbers(.numbers)** 또는 **Excel(.xlsx)** 파일로 만드는 앱입니다.

## 내려받기

- **맥·윈도우 앱**: [Releases](https://github.com/klimbim12/iNumbers/releases/latest)
  - 맥 M1·M2·M3·M4: `iNumbers-…-mac-arm64.dmg`
  - 맥 인텔: `iNumbers-…-mac-x64.dmg`
  - 윈도우: `iNumbers-…-win-x64.exe`
- **웹앱**: https://klimbim12.github.io/iNumbers/

## 쓰는 법

1. 왼쪽 위 **+**로 PDF를 불러와요. 여러 권을 함께 열 수 있어요.
2. 아래에서 시트 레이아웃(그리드·책자), 행·열, 이미지 높이·간격을 정해요.
3. 오른쪽 칸을 드래그해서 넣을 영역을 고르거나 **전체 영역 선택하기**를 눌러요.
4. 가로 배치·세로 배치를 고르고, 왼쪽 페이지를 넣을 순서대로 눌러요. 끌면 여러 쪽을 한 번에 고를 수 있어요. 고르는 즉시 시트에 들어가요.
5. 저장해요.
   - **Numbers로 만들기** (맥 앱): Numbers가 열리고 `.numbers` 파일로 저장돼요.
   - **.xlsx 저장**: Numbers·Excel·Google 스프레드시트에서 열 수 있어요.

## 편집

- 칸의 **×**를 누르면 그 칸만 비워져요. 영역을 드래그하고 **Delete**를 눌러도 돼요.
- 되돌리기 ⌘Z / 앞으로 ⇧⌘Z (윈도우 Ctrl+Z / Ctrl+Y), 오른쪽 위 ↶ ↷ 버튼
- **프로젝트 저장 / 열기** (오른쪽 위, ⌘S / ⌘O): PDF 원본·배치·설정을 `.inumbers` 파일 하나로 저장했다가 이어서 작업해요.
- 페이지 목록 너비, 시트·설정 영역 높이, 썸네일 크기는 끌어서 조절해요.

## 설치할 때

**맥**: 서명하지 않은 앱이라 처음엔 막힐 수 있어요.
- 응용 프로그램 폴더에서 **오른쪽 클릭 → 열기**를 누르세요.
- “손상되었다”고 나오면 터미널에서 다음을 실행하세요.
  ```
  xattr -cr /Applications/iNumbers.app
  ```
- **Numbers로 만들기**를 처음 누르면 “iNumbers가 Numbers를 제어하려고 합니다”라고 물어요. **허용**을 누르세요. 잘못 눌렀다면 **시스템 설정 → 개인정보 보호 및 보안 → 자동화**에서 켤 수 있어요.

**윈도우**: “Windows의 PC 보호” 창이 뜨면 **추가 정보 → 실행**을 누르세요.

## 만들기 (개발용)

```
npm install
npm start            # 앱 실행
npm run dist:mac     # 맥 dmg
npm run dist:win     # 윈도우 exe
npm run build:web    # dist-web/ 에 웹앱
```

`main`에 올리면 GitHub Actions가 dmg·exe·웹앱을 새로 만들고, `package.json`의 버전으로 릴리스를 올립니다.

> 예전에 있던 AI 수업 만들기 기능(Claude·ChatGPT)은 v0.1.0에 있어요. 지금은 PDF 배치 기능만 남겼어요.
