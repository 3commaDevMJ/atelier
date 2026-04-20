// i18n — simple translation system
const T = {
  ko: {
    // Header
    appName: 'Atelier',
    summonAgent: '+ 에이전트 소환',
    working: 'WORKING',
    tokens: 'TOKENS',
    spend: 'SPEND',

    // Sidebar
    workspace: 'WORKSPACE',
    personas: 'PERSONAS',

    // Sections
    master: '마스터',
    orchestrator: 'ORCHESTRATOR',
    agents: '에이전트',

    // Master panel
    masterOrchestrating: 'MASTER · 조율 중',
    cycleProgress: '사이클 진행률',
    aggregate: '통합 현황',
    elapsed: '경과',
    sharedResultsFeed: '공유 결과 피드',
    sharedResultsDesc: '에이전트 아웃풋이 마스터를 거쳐 자동 라우팅',
    broadcastToSwarm: '전체 에이전트에게 전송',
    broadcastPlaceholder: '예) 모든 개발자: 오후 5시 데모 전까지 PR 머지 금지',
    send: '전송 ↑',
    preview: '미리보기',

    // Agent card
    nowWorkingOn: '현재 작업',
    sendInstructions: '추가 지시 보내기…',
    enterPrompt: '프롬프트 입력…',
    queue: '대기',

    // Composer / Empty state
    summonNewAgent: '새 에이전트 소환',
    composerDesc: '페르소나를 고르고, 할 일을 말해주세요',

    // Empty state
    emptyTitle: '아직 에이전트가 없습니다',
    emptyDesc: '위의 카드에서 페르소나를 선택하고 작업을 지시해 보세요.\n에이전트가 병렬로 일을 시작합니다.',

    // Status
    statusWorking: 'WORKING',
    statusWaiting: 'WAITING',
    statusPaused: 'PAUSED',
    statusError: 'ERROR',
    statusDone: 'DONE',
    statusQueued: 'QUEUED',

    // Shared results
    sharedTo: 'SHARED →',
    ago: '전',

    // Login
    loginTitle: '당신의 Claude를,\n세 명의 전문가로.',
    loginDesc: 'Atelier는 로컬에 설치된 Claude CLI를 페르소나별 서브프로세스로 실행합니다. 한 번 로그인하면 에이전트들이 당신의 세션으로 병렬로 일합니다.',
    step01: 'STEP 01 · 인증',
    claudeCli: 'Claude CLI',
    atelierInstalled: 'Atelier',
    authentication: '계정 인증',
    workspaceConnected: '워크스페이스',
    checking: '확인 중...',
    notVerified: '미인증',
    waitingForAuth: '인증 대기',
    verified: '인증됨',
    verifyAuth: '→ 인증 확인',
    checkingAuth: '⏳ 확인 중...',
    authComplete: '인증 완료',
    openStudio: '스튜디오 열기 →',
    sessionLocal: '세션은 로컬에만 저장됩니다',
    tokenLocal: '토큰 로컬 저장',
    noRelay: '외부 서버 경유 없음',
    logoutAnytime: '언제든 claude logout',
    notFound: '미설치',
    detected: '감지됨',
    terminalChecking: 'Atelier — 로컬 Claude CLI 환경 확인 중...',
    cliDetected: '✓ Claude CLI 감지됨',
    cliNotFound: '✗ Claude CLI 미설치. 실행: npm i -g @anthropic-ai/claude-code',
    checkingAuthentication: '◦ 인증 확인 중...',
    authenticated: '✓ 인증됨',
    sessionPath: '◦ 세션: ~/.claude/',
    workersReady: '◦ 3개 페르소나 워커 준비 완료. 스튜디오 열기...',
    notAuthenticated: '⚠ 미인증 상태. 아래 버튼을 눌러 확인하세요.',
    verifyingApi: '⏳ Claude API 확인 중...',
    troubleshooting: '문제가 있으신가요?',

    // Footer
    langToggle: 'EN',
  },
  en: {
    appName: 'Atelier',
    summonAgent: '+ Summon Agent',
    working: 'WORKING',
    tokens: 'TOKENS',
    spend: 'SPEND',

    workspace: 'WORKSPACE',
    personas: 'PERSONAS',

    master: 'Master',
    orchestrator: 'ORCHESTRATOR',
    agents: 'Agents',

    masterOrchestrating: 'MASTER · ORCHESTRATING',
    cycleProgress: 'CYCLE PROGRESS',
    aggregate: 'AGGREGATE',
    elapsed: 'Elapsed',
    sharedResultsFeed: 'Shared Results Feed',
    sharedResultsDesc: 'Agent outputs auto-routed via Master',
    broadcastToSwarm: 'BROADCAST TO SWARM',
    broadcastPlaceholder: 'e.g. All devs: no PR merges before 5pm demo',
    send: 'Send ↑',
    preview: 'Preview',

    nowWorkingOn: 'NOW WORKING ON',
    sendInstructions: 'Send instructions…',
    enterPrompt: 'Enter prompt…',
    queue: 'queue',

    summonNewAgent: 'Summon New Agent',
    composerDesc: 'Pick a persona and describe the task',

    emptyTitle: 'No agents yet',
    emptyDesc: 'Select a persona above and assign a task.\nAgents will start working in parallel.',

    statusWorking: 'WORKING',
    statusWaiting: 'WAITING',
    statusPaused: 'PAUSED',
    statusError: 'ERROR',
    statusDone: 'DONE',
    statusQueued: 'QUEUED',

    sharedTo: 'SHARED →',
    ago: 'ago',

    loginTitle: 'Your Claude,\nnow three specialists.',
    loginDesc: 'Atelier runs the local Claude CLI as per-persona sub-processes. Log in once and your agents work in parallel with your session.',
    step01: 'STEP 01 · AUTHENTICATE',
    claudeCli: 'Claude CLI',
    atelierInstalled: 'Atelier',
    authentication: 'Authentication',
    workspaceConnected: 'Workspace',
    checking: 'Checking...',
    notVerified: 'Not verified',
    waitingForAuth: 'Waiting for auth',
    verified: 'Verified',
    verifyAuth: '→ Verify Authentication',
    checkingAuth: '⏳ Checking...',
    authComplete: 'Authentication complete',
    openStudio: 'Open Studio →',
    sessionLocal: 'Session stored locally',
    tokenLocal: 'Token stored locally',
    noRelay: 'No external server relay',
    logoutAnytime: 'claude logout anytime',
    notFound: 'Not found',
    detected: 'detected',
    terminalChecking: 'Atelier — checking local Claude CLI environment...',
    cliDetected: '✓ Claude CLI detected',
    cliNotFound: '✗ Claude CLI not found. Run: npm i -g @anthropic-ai/claude-code',
    checkingAuthentication: '◦ Checking authentication...',
    authenticated: '✓ Authenticated',
    sessionPath: '◦ Session: ~/.claude/',
    workersReady: '◦ 3 persona workers ready. Opening studio...',
    notAuthenticated: '⚠ Not authenticated. Click below to verify.',
    verifyingApi: '⏳ Verifying with Claude API...',
    troubleshooting: 'Having issues?',

    langToggle: '한국어',
  },
};

// Detect saved preference or default to Korean
function getDefaultLang() {
  try {
    return localStorage.getItem('atelier-lang') || 'ko';
  } catch { return 'ko'; }
}

function saveLang(lang) {
  try { localStorage.setItem('atelier-lang', lang); } catch {}
}

// React hook
function useLang() {
  const [lang, setLangState] = React.useState(getDefaultLang);
  const t = T[lang] || T.ko;

  const setLang = (l) => {
    setLangState(l);
    saveLang(l);
  };

  const toggle = () => setLang(lang === 'ko' ? 'en' : 'ko');

  return { lang, t, setLang, toggle };
}

// Make available globally
Object.assign(window, { T, useLang, getDefaultLang, saveLang });
