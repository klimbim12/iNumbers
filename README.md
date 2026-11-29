# iNumbers

교과서 PDF를 Numbers 시트에 배치하고, **Claude**·**ChatGPT**와 대화하며 수업 문서와 활동지를 만드는 앱입니다.
같은 화면을 세 가지로 씁니다.

| 형태 | AI 연결 | 저장 위치 |
|---|---|---|
| 맥 앱 (.dmg) | 맥에 로그인된 Claude Code·Codex 계정 (API 키 필요 없음) | `문서/iNumbers` |
| 윈도우 앱 (.exe) | 윈도우에 로그인된 Claude Code·Codex 계정 (API 키 필요 없음) | `문서\iNumbers` |
| 웹앱 (GitHub Pages) | 설정(톱니바퀴)에 넣은 Anthropic·OpenAI **API 키** | 그 브라우저 안 |

## dmg · exe · 웹앱 만들기 (GitHub가 자동으로)

1. GitHub에 새 저장소를 만들고(예: `klimbim12/iNumbers`) 이 폴더를 통째로 올립니다.
   ```
   git init && git add . && git commit -m "첫 버전"
   git branch -M main
   git remote add origin https://github.com/klimbim12/iNumbers.git
   git push -u origin main
   ```
2. 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꿉니다. (웹앱 배포용, 한 번만)
3. 올리면 **Actions** 탭에서 빌드가 자동으로 돌아갑니다(10분쯤).
   - **맥 dmg**, **윈도우 exe**: 끝난 작업을 눌러 아래 *Artifacts*에서 내려받습니다.
   - **웹앱**: `https://klimbim12.github.io/iNumbers/` 에 올라갑니다.
4. 정식 배포 파일을 Releases에 남기려면 태그를 붙여 올립니다.
   ```
   git tag v0.1.0 && git push --tags
   ```

## 설치할 때

**맥**: 서명하지 않은 앱이라 처음엔 막힐 수 있어요.
- 응용 프로그램 폴더에서 앱을 **오른쪽 클릭 → 열기**.
- 그래도 안 되면 **시스템 설정 → 개인정보 보호 및 보안**에서 **그래도 열기**.
- “손상되었다”고 나오면 터미널에서 한 번 실행합니다.
  ```
  xattr -cr "/Applications/iNumbers.app"
  ```

**윈도우**: “Windows의 PC 보호” 창이 뜨면 **추가 정보 → 실행**.

## AI 연결 (맥·윈도우 앱)

먼저 Node.js(https://nodejs.org, LTS)를 설치한 뒤 터미널(윈도우는 PowerShell)에서:

- Claude:
  ```
  npm install -g @anthropic-ai/claude-code
  claude
  ```
  처음 실행할 때 나오는 안내대로 Claude 계정으로 로그인합니다. 윈도우는 Git for Windows가 필요할 수 있어요.
- ChatGPT:
  ```
  npm install -g @openai/codex
  codex login
  ```

설치만 해 두면 로그인은 앱에서 할 수 있어요. **톱니바퀴 → AI 연결**에서:
- **연결 확인**: 실행 파일과 로그인 상태를 확인해요.
- **로그인 / 다른 계정으로 바꾸기…**: 터미널이 열리면 안내대로 로그인한 뒤 다시 **연결 확인**을 누르세요.
- **실행 파일 경로**: 자동으로 못 찾을 때 직접 지정해요.
- **Numbers 도구 연결**: 시트 배치에서 저장한 .xlsx를 Numbers에서 바로 열어요. 윈도우는 기본 프로그램으로 열어요.

설정 창의 다른 탭:
- **작업 공간**: 수업을 저장할 폴더를 바꿔요.
- **나의 수업 설정**: 교육 철학·지침과 새 수업의 기본 AI를 정해요.
- **실행 환경**: 버전과 경로를 보여 줘요. 문제가 생기면 이 내용을 복사해서 알려 주세요.

## AI 연결 (웹앱)

톱니바퀴 → API 키를 넣습니다.
- Claude 키: https://console.anthropic.com
- ChatGPT 키: https://platform.openai.com

키는 그 브라우저에만 저장되고, 쓴 만큼 각 회사에 요금이 나가요. 계정 구독(Claude Pro, ChatGPT Plus)과는 별도 요금입니다.

## 화면

- **수업 만들기**: AI와 대화하면 오른쪽 **수업 문서**에 수업안이 정리됩니다. ‘편집’에서 직접 고칠 수도 있어요.
- **활동지**: “활동지 만들어 줘”라고 하면 A4 페이지로 생깁니다. **시트 배치로 보내기**를 누르면 PDF가 되어 시트 배치 목록에 들어갑니다.
- **함께 볼 자료**(클립): 교과서 PDF·텍스트를 붙이면 AI가 읽고 다시 구성합니다. 글자가 선택되는 PDF여야 합니다.
- **교육 철학·지침**: 모든 대화에서 AI가 먼저 읽습니다.
- **시트 배치**:
  - PDF 여러 개를 불러와 그리드·책자로 배치합니다.
  - 영역을 드래그하고, 가로·세로 배치를 고르고, 페이지를 순서대로 누른 뒤 **다음**을 누릅니다.
  - **.xlsx 저장** → Numbers에서 엽니다.
  - **프로젝트 저장 / 프로젝트 열기**(오른쪽 위, ⌘S / ⌘O): PDF 원본·시트 배치·설정을 `.inumbers` 파일 하나로 저장했다가 다시 열어 이어서 작업합니다. 다른 컴퓨터로 옮겨도 그대로 열려요.
  - 되돌리기 ⌘Z / 앞으로 ⇧⌘Z (윈도우 Ctrl+Z / Ctrl+Y)

## 직접 실행해 보기 (개발용)

```
npm install
npm start            # 앱 실행
npm run dist:mac     # 맥에서 dmg 만들기
npm run dist:win     # 윈도우에서 exe 만들기
npm run build:web    # dist-web/ 에 웹앱 만들기
```
