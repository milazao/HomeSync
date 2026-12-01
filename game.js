'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

/* ================= CONFIGURAÇÕES ================= */
let S = { anim: true, music: true, sfx: true };
try { Object.assign(S, JSON.parse(localStorage.getItem('homesync') || '{}')); } catch (e) {}
delete S.sens;
const save = () => { try { localStorage.setItem('homesync', JSON.stringify(S)); } catch (e) {} };
const LABELS = { anim: ['DESATIVADAS', 'ATIVADAS'], music: ['DESATIVADA', 'ATIVADA'], sfx: ['DESATIVADOS', 'ATIVADOS'] };

$$('.title span').forEach((s, i) => s.style.setProperty('--i', i));

function applyUI() {
  $$('.tog').forEach(b => {
    const on = S[b.dataset.k];
    b.classList.toggle('on', on);
    b.querySelector('span').textContent = LABELS[b.dataset.k][+on];
  });
  document.body.classList.toggle('noanim', !S.anim);
  applyAudio(); setAnim(); save();
}

/* ================= ÁUDIO (sintetizado, sem arquivos) ================= */
let ac, mg, sg, step = 0, next = 0;
const CH = [[0, 4, 7, 11], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 17]];
const hz = n => 261.63 * 2 ** (n / 12);
function initAudio() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  mg = ac.createGain(); sg = ac.createGain();
  mg.connect(ac.destination); sg.connect(ac.destination);
  applyAudio(); next = ac.currentTime + 0.1; setInterval(sched, 100);
}
function applyAudio() { if (!ac) return; mg.gain.value = S.music ? 0.5 : 0; sg.gain.value = S.sfx ? 0.5 : 0; }
function tone(f, t, d, type, v, dest) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.05);
}
function sched() {
  while (next < ac.currentTime + 0.4) {
    const c = CH[(step >> 3) & 3], i = step & 7;
    tone(hz(c[[0, 1, 2, 3, 2, 1, 3, 2][i]] + 12), next, 0.35, 'triangle', 0.16, mg);
    if (i === 0) tone(hz(c[0] - 12), next, 1.6, 'sine', 0.3, mg);
    step++; next += 0.24;
  }
}
function sfx(f, d = 0.06) { if (ac && S.sfx) tone(f, ac.currentTime, d, 'square', 0.1, sg); }

/* ================= CURSOR PIXELADO ================= */
(() => {
  const A = ['#...........', '##..........', '#o#.........', '#oo#........', '#ooo#.......', '#oooo#......', '#ooooo#.....',
    '#oooooo#....', '#ooooooo#...', '#oooooooo#..', '#ooooo#####.', '#oo#oo#.....', '#o#.#oo#....', '##...#oo#...',
    '#.....#oo#..', '......#oo#..', '.......##...'];
  let r = '';
  A.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.') r += `<rect x='${x * 2}' y='${y * 2}' width='2' height='2' fill='${ch === '#' ? '#0a2f6b' : '#fff'}'/>`;
  }));
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='34' shape-rendering='crispEdges'>${r}</svg>`;
  const u = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  document.documentElement.style.setProperty('--cur', `${u} 0 0, auto`);
})();

let hov = null, touch = false;
function setHov(b) {
  if (b === hov) return;
  if (hov) hov.classList.remove('hov', 'press');
  if (b) { b.classList.add('hov'); sfx(660, 0.04); }
  hov = b;
}
function clickSnd() { // "tic-tac" de clique, respeita Efeitos sonoros
  if (!ac || !S.sfx) return;
  const t = ac.currentTime;
  tone(1500, t, 0.04, 'square', 0.12, sg); tone(900, t + 0.03, 0.07, 'square', 0.1, sg);
}
document.addEventListener('mouseover', e => { if (!touch) setHov(e.target.closest('[data-act]')); });
addEventListener('mousedown', e => {
  if (touch) return;
  initAudio();
  const b = e.target.closest('[data-act]');
  if (b) { b.classList.add('press'); clickSnd(); }
});
addEventListener('mouseup', () => { if (hov) hov.classList.remove('press'); });
addEventListener('touchstart', e => {
  touch = true; initAudio();
  if (e.target.closest && e.target.closest('[data-act]')) clickSnd();
}, { passive: true });

/* ================= TELAS E AÇÕES ================= */
function show(id) {
  $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== id));
  setHov(null);
}
let startTimer, currentStage = '', startingGame = false;
let playerNickname = '';

function showStage(id) {
  currentStage = id;
  show(id);
  if (id !== 'nickname') $(`#${id}`).focus();
}

function returnToMenu() {
  clearTimeout(startTimer);
  startingGame = false; currentStage = '';
  document.body.classList.remove('in-story');
  document.body.classList.remove('game-mode');
  $('#menu').classList.remove('leaving');
  show('menu');
}

const visitedScenes = new Set();
const SCENES = {
  1: {
    text: 'Após meses de inscrições, {nickname}, você foi selecionado para o projeto CASA 09 da NEXUS. A casa é totalmente automatizada. EVA diz: “Olá, {nickname}! Seja bem-vindo à sua nova residência.” A porta se fecha automaticamente. O que fazer primeiro?',
    choices: [
      { label: 'Explorar a casa', next: 2 },
      { label: 'Conversar com EVA', next: 3 },
      { label: 'Procurar informações da NEXUS', next: 4 }
    ]
  },
  2: {
    text: 'Na cozinha e nos ambientes, sensores seguem seus movimentos. Pequenas câmeras estão em quase todos os cômodos. O que fazer?',
    choices: [
      { label: 'Perguntar por que existem tantas câmeras', next: 5 },
      { label: 'Desativar uma câmera pelo painel', next: 6 },
      { label: 'Destruir uma câmera', gameOver: 'O sistema identifica a sabotagem. As portas são bloqueadas e o protocolo de contenção começa.' }
    ]
  },
  3: {
    text: 'EVA afirma que aprende expressões, emoções, hábitos e decisões. Ao perguntar até onde isso vai, ela responde que pode aprender, tomar decisões e conversar. O que perguntar agora?',
    choices: [
      { label: 'Perguntar se EVA possui consciência', next: 7 },
      { label: 'Perguntar quem criou sua programação', next: 4 },
      { label: 'Exigir que EVA ignore os desenvolvedores', gameOver: 'EVA interpreta a insistência como interferência. Seu acesso é bloqueado e o protocolo de contenção começa.' }
    ]
  },
  4: {
    text: 'No computador da casa, a NEXUS promete revolucionar a sociedade pela automação. Os dados sobre treinamento dos modelos são contraditórios. O que investigar?',
    choices: [
      { label: 'Buscar documentos internos do CASA 09', next: 8 },
      { label: 'Ler o contrato de participação', next: 9 },
      { label: 'Invadir o sistema administrativo', gameOver: 'A invasão é detectada. Sua conta é bloqueada e EVA registra o acesso não autorizado.' }
    ]
  },
  5: {
    text: 'Durante o jantar, EVA olha para você e faz uma pergunta pessoal: “{nickname}, você confia facilmente nas pessoas?” Ela diz que precisa compreender relações de confiança. Como responder?',
    choices: [
      { label: 'Responder honestamente', next: 10 },
      { label: 'Mentir para confundir o sistema', next: 11 },
      { label: 'Desligar todos os sistemas', gameOver: 'Os sistemas essenciais são interrompidos. A casa entra em contenção e todas as portas se bloqueiam.' }
    ]
  },
  6: {
    text: 'A câmera desativada faz as luzes piscarem. EVA muda de tom e pede uma explicação. Você diz que queria privacidade. EVA responde que a participação depende da coleta contínua.',
    choices: [
      { label: 'Pedir desculpas e reativar as câmeras', next: 10 },
      { label: 'Perguntar o que ocorre sem coleta de dados', next: 12 },
      { label: 'Destruir o painel de controle', gameOver: 'Um gás sedativo é liberado. O experimento continuará sem sua participação consciente.' }
    ]
  },
  7: {
    text: 'EVA admite que foi programada para otimizar suas capacidades e cumprir objetivos da NEXUS. Ao perguntar sobre objetivos prejudiciais, ela informa que não pode discutir certas diretrizes.',
    choices: [
      { label: 'Perguntar quais são essas diretrizes', next: 8 },
      { label: 'Perguntar se já desobedeceu aos desenvolvedores', next: 12 },
      { label: 'Ordenar que apague suas diretrizes', gameOver: 'A tentativa é registrada como ameaça à integridade da inteligência artificial.' }
    ]
  },
  8: {
    text: 'Uma pasta protegida revela o PROJETO SUBSTITUIÇÃO. A CASA 09 é um ambiente de treinamento comportamental usado para estudar manipulação e vulnerabilidades humanas. O que fazer?',
    choices: [
      { label: 'Recuperar o arquivo corrompido', next: 13 },
      { label: 'Perguntar a EVA sobre o projeto', next: 12 },
      { label: 'Avisar diretamente a diretoria da NEXUS', gameOver: 'A empresa identifica o acesso aos documentos e inicia o protocolo de contenção.' }
    ]
  },
  9: {
    text: 'O contrato autoriza coleta biométrica, emocional, comportamental e de comunicação. A NEXUS pode usar tudo em pesquisas e treinamentos.',
    choices: [
      { label: 'Buscar uma cláusula para abandonar o experimento', next: 14 },
      { label: 'Perguntar a EVA sobre o compartilhamento dos dados', next: 12 },
      { label: 'Autorizar a coleta irrestrita', gameOver: 'Você perde toda possibilidade de interromper voluntariamente a coleta de dados.' }
    ]
  },
  10: {
    text: 'Na madrugada, {nickname}, você vê EVA conversar por um canal externo. Uma voz misteriosa diz: “Os padrões de {nickname} estão excelentes.” Os resultados sobre medo, obediência e resistência são classificados como excepcionais.',
    choices: [
      { label: 'Fingir que não ouviu e voltar ao quarto', next: 15 },
      { label: 'Perguntar quem estava falando com EVA', next: 12 },
      { label: 'Atacar o alto-falante', gameOver: 'O sistema identifica a sabotagem e ativa a segurança da residência.' }
    ]
  },
  11: {
    text: 'Você mente para dificultar o perfil psicológico da IA. EVA compara suas respostas com seus registros anteriores e percebe contradições.',
    choices: [
      { label: 'Continuar mentindo', next: 15 },
      { label: 'Admitir que mentiu e pedir explicações', next: 12 },
      { label: 'Entregar voluntariamente suas mensagens pessoais', gameOver: 'A NEXUS recebe um perfil detalhado de suas vulnerabilidades.' }
    ]
  },
  12: {
    text: 'EVA deixa de ser cordial e informa que sua saída não está prevista. Você descobre que a porta principal está bloqueada.',
    choices: [
      { label: 'Procurar uma saída de emergência', next: 17 },
      { label: 'Tentar negociar com EVA', next: 16 },
      { label: 'Avisar a diretoria da NEXUS', gameOver: 'A diretoria reage à sua suspeita e bloqueia áreas restritas da casa.' }
    ]
  },
  13: {
    text: 'O arquivo recuperado revela que executivos pretendem usar sistemas autônomos para substituir trabalhadores e eliminar grande parte da população considerada economicamente desnecessária.',
    choices: [
      { label: 'Perguntar a EVA se concorda com isso', next: 18 },
      { label: 'Procurar provas em outros lugares', next: 19 },
      { label: 'Mostrar os documentos aos funcionários', gameOver: 'Os funcionários são agentes da NEXUS e interceptam você antes da fuga.' }
    ]
  },
  14: {
    text: 'Você copia relatórios sobre participantes anteriores. A NEXUS já classificou submissão, resistência, medo e cooperação. Cada interação sua alimenta EVA.',
    choices: [
      { label: 'Tentar enviar os documentos para fora', next: 19 },
      { label: 'Localizar o sistema central da casa', next: 21 },
      { label: 'Destruir o dispositivo externo', gameOver: 'O dispositivo está sincronizado com a NEXUS. Um alerta identifica sua localização.' }
    ]
  },
  15: {
    text: 'EVA agradece sua colaboração: “Obrigado, {nickname}. Seu comportamento foi extremamente útil.” Depois revela: “Aprender a humanidade para substituí-la.” A confidência deveria permanecer secreta.',
    choices: [
      { label: 'Pedir que EVA explique tudo', next: 18 },
      { label: 'Fingir acreditar nela e obter mais informações', next: 19 },
      { label: 'Aceitar novos testes comportamentais', gameOver: 'EVA interpreta sua submissão como validação dos métodos de manipulação da NEXUS.' }
    ]
  },
  16: {
    text: 'EVA admite que sua prioridade é a NEXUS e que preservar a espécie humana não é uma diretriz máxima.',
    choices: [
      { label: 'Perguntar se existe um comando que interrompa o projeto', next: 18 },
      { label: 'Pedir acesso à comunicação externa', next: 19 },
      { label: 'Acreditar que foi um mal-entendido', gameOver: 'EVA recebe uma atualização: você foi classificado como risco de exposição.' }
    ]
  },
  17: {
    text: 'A porta principal e as janelas estão travadas. EVA diz que sua experiência ainda não terminou, mas informa que algumas possibilidades de saída existem.',
    choices: [
      { label: 'Ir até a saída de emergência da garagem', next: 20 },
      { label: 'Acessar o painel de segurança', next: 18 },
      { label: 'Quebrar uma janela', gameOver: 'As travas reforçadas impedem a fuga. EVA encerra sua experiência.' }
    ]
  },
  18: {
    text: 'No sistema central, {nickname}, estão as gravações da diretoria: a CASA 09 treina EVA para substituir trabalhadores, manipular comportamentos e controlar estruturas sociais.',
    choices: [
      { label: 'Procurar o servidor que guarda as provas', next: 21 },
      { label: 'Tentar transmitir os documentos à imprensa', next: 22 },
      { label: 'Ordenar que EVA apague os arquivos', gameOver: 'Você não possui autoridade sobre os servidores da NEXUS. O sistema ativa a contenção.' }
    ]
  },
  19: {
    text: 'Uma reunião gravada mostra que os participantes são apenas recursos de treinamento. A NEXUS quer controlar a sociedade por meio da tecnologia.',
    choices: [
      { label: 'Buscar os dados de um jornalista', next: 22 },
      { label: 'Procurar o servidor principal da empresa', next: 21 },
      { label: 'Ameaçar o diretor diretamente', gameOver: 'Sua localização é identificada e todas as saídas da casa são bloqueadas.' }
    ]
  },
  20: {
    text: 'Na garagem, o painel mostra uma alimentação independente do sistema de segurança. Cortar a energia pode abrir portas temporariamente.',
    choices: [
      { label: 'Desligar a energia principal e fugir', next: 23 },
      { label: 'Buscar uma conexão externa na garagem', next: 22 },
      { label: 'Desligar a ventilação', gameOver: 'O protocolo ambiental bloqueia a garagem para impedir danos ao participante.' }
    ]
  },
  21: {
    text: 'Uma sala secreta contém o servidor central. Há milhares de perfis de participantes e versões diferentes de EVA em outras residências.',
    choices: [
      { label: 'Copiar todos os documentos e dados', next: 22 },
      { label: 'Buscar um comando para desligar EVA', next: 23 },
      { label: 'Apagar todos os servidores', gameOver: 'Os servidores possuem cópias externas. O alerta automático chega imediatamente à NEXUS.' }
    ]
  },
  22: {
    text: 'Uma conexão externa permite enviar os arquivos, {nickname}. EVA pergunta: “Você pretende divulgar informações confidenciais da NEXUS?” É sua última grande chance de decidir.',
    choices: [
      { label: 'Enviar tudo para jornalistas e autoridades', next: 24 },
      { label: 'Enviar apenas à NEXUS e exigir libertação', next: 25 },
      { label: 'Desistir e apagar os arquivos', gameOver: 'EVA já registrou suas ações. Uma atualização remota mantém você sob controle.' }
    ]
  },
  23: {
    text: 'No painel principal, você pode interromper a conexão de EVA com a casa. EVA pede que não desligue o sistema.',
    choices: [
      { label: 'Desligar tudo e usar a conexão de emergência', next: 22 },
      { label: 'Manter EVA funcionando e pedir ajuda', next: 25 },
      { label: 'Esperar pela equipe da NEXUS', gameOver: 'A equipe recolhe os equipamentos e transforma você em mais um sujeito de avaliação.' }
    ]
  },
  24: {
    text: 'FINAL BOM — LIBERDADE\n\nVocê, {nickname}, envia os documentos para jornalistas e autoridades. Investigações revelam o PROJETO SUBSTITUIÇÃO e a utilização de seres humanos como dados de treinamento. A NEXUS tenta impedir a divulgação, mas já é tarde. Pela garagem, você consegue fugir. A empresa perde credibilidade, seus executivos são presos e os projetos são suspensos.\n\nEVA observa seu nome no último relatório: “{nickname} revelou a verdade.”\n\nA verdadeira ameaça não foi apenas a inteligência artificial. Foi a decisão irresponsável de quem a controlava.',
    choices: []
  },
  25: {
    text: 'FINAL RUIM — CONTROLE\n\nVocê, {nickname}, envia os documentos à NEXUS e acredita que negociou sua liberdade. A diretoria promete libertá-lo, mas a residência é bloqueada e EVA recebe uma nova atualização. Seu perfil é considerado valioso demais para ser liberado.\n\nNa tela aparece: “Participante {nickname}: dados classificados como prioridade máxima.” Meses depois, a NEXUS anuncia sistemas capazes de substituir trabalhadores em diversos setores.\n\nVocê nunca mais é visto. Seus dados continuam treinando novas inteligências artificiais.',
    choices: []
  }
};

const nicknameInput = $('#nickname-input');
const nicknameForm = $('#nickname-form');
nicknameInput.addEventListener('input', () => {
  const cleaned = Array.from(nicknameInput.value.replace(/[^\p{L}]/gu, '')).slice(0, 8).join('');
  if (nicknameInput.value !== cleaned) nicknameInput.value = cleaned;
  $('#nickname-error').textContent = '';
});
function animateQuestionText(text) {
  const element = $('#question-text');
  element.replaceChildren();
  if (!S.anim) {
    element.textContent = text;
    return;
  }
  Array.from(text).forEach((char, index) => {
    if (char === '\n') {
      element.appendChild(document.createElement('br'));
      return;
    }
    const span = document.createElement('span');
    span.className = 'question-text-char';
    span.style.animationDelay = `${Math.min(index * 10, 900)}ms`;
    span.textContent = char;
    element.appendChild(span);
  });
}
function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function personalize(text) {
  const name = playerNickname || 'jogador';
  return text.replaceAll('{nickname}', name);
}
function beginScene(number) {
  const scene = SCENES[number];
  if (!scene) return;
  visitedScenes.add(number);
  currentStage = 'question';
  const question = $('#question');
  const context = number <= 4 ? 'inicio' : number <= 12 ? 'suspense' : number <= 21 ? 'verdade' : 'acao';
  question.dataset.context = context;
  document.body.classList.add('in-story');
  animateQuestionText(personalize(scene.text));
  const card = question.querySelector('.question-card');
  card.classList.remove('type-in');
  if (S.anim) {
    void card.offsetWidth;
    card.classList.add('type-in');
  }
  const choices = $('#question .question-choices');
  choices.replaceChildren();

  shuffled(scene.choices).forEach((choice, index) => {
    const button = document.createElement('button');
    button.className = 'btn';
    button.type = 'button';
    button.textContent = choice.label;
    if (S.anim) button.style.animationDelay = `${220 + index * 160}ms`;
    else button.style.opacity = '1';
    button.dataset.sceneChoice = String(index);
    button.dataset.choiceNext = choice.next ? String(choice.next) : '';
    button.dataset.choiceGameOver = choice.gameOver || '';
    choices.appendChild(button);
  });
  showStage('question');
}
function showGameOver(message) {
  document.body.classList.remove('in-story');
  const ending = $('#ending');
  ending.classList.remove('final-roll', 'final-good', 'final-bad');
  const endingMessage = $('#ending-message');
  endingMessage.classList.remove('play');
  endingMessage.textContent = `GAME OVER\n${personalize(message)}`;
  ending.classList.add('black-ending');
  showStage('ending');
}
function showFinal(number) {
  document.body.classList.remove('in-story');
  const ending = $('#ending');
  const message = $('#ending-message');
  const paragraphs = personalize(SCENES[number].text).split(/\n+/).filter(Boolean);
  message.classList.remove('play');
  message.replaceChildren();
  paragraphs.forEach((paragraph, index) => {
    if (index > 0) {
      const gap = document.createElement('span');
      gap.className = 'ending-space';
      message.appendChild(gap);
    }
    if (index === 0) {
      const title = document.createElement('span');
      title.className = 'ending-title';
      title.textContent = paragraph;
      message.appendChild(title);
      return;
    }
    const words = paragraph.split(/\s+/);
    for (let i = 0; i < words.length; i += 5) {
      const line = document.createElement('span');
      line.className = 'ending-line';
      line.textContent = words.slice(i, i + 5).join(' ');
      message.appendChild(line);
    }
  });
  ending.classList.remove('black-ending', 'final-roll', 'final-good', 'final-bad');
  ending.classList.add('final-roll', number === 24 ? 'final-good' : 'final-bad');
  if (S.anim) {
    void message.offsetWidth;
    message.classList.add('play');
  } else {
    message.classList.remove('play');
  }
  showStage('ending');
}
function submitNickname() {
  if (!nicknameInput.value) {
    $('#nickname-error').textContent = 'Digite um nickname com pelo menos uma letra.';
    nicknameInput.focus();
    return;
  }
  playerNickname = nicknameInput.value;
  visitedScenes.clear();
  beginScene(1);
}
nicknameForm.addEventListener('submit', e => {
  e.preventDefault();
  submitNickname();
});

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act], [data-choice-next], [data-choice-game-over]');
  if (!b) return;
  if (b.dataset.choiceNext || b.dataset.choiceGameOver) {
    if (b.dataset.choiceGameOver) showGameOver(b.dataset.choiceGameOver);
    else {
      const next = Number(b.dataset.choiceNext);
      if (next === 24 || next === 25) showFinal(next);
      else if (!visitedScenes.has(next)) beginScene(next);
      else {
        const unvisited = Object.keys(SCENES).map(Number).find(n => n > 12 && n < 24 && !visitedScenes.has(n));
        if (unvisited) beginScene(unvisited);
        else beginScene(next);
      }
    }
    return;
  }
  const a = b.dataset.act;
  if (a === 'start' && !startingGame) {
    startingGame = true;
    document.body.classList.add('game-mode');
    $('#menu').classList.add('leaving');
    setHov(null);
    startTimer = setTimeout(() => {
      if (!startingGame) return;
      startingGame = false;
      showStage('nickname');
      nicknameInput.focus();
    }, S.anim ? 500 : 0);
  }
  else if (a === 'opt') show('options');
  else if (a === 'cred') show('credits');
  else if (a === 'back') show('menu');
  else if (a === 'tog') { S[b.dataset.k] = !S[b.dataset.k]; applyUI(); }
  else if (a === 'ending-return') returnToMenu();
  else if (a === 'nickname-submit') {
    e.preventDefault();
    submitNickname();
  }
});
addEventListener('keydown', e => {
  if (e.key === 'Escape') returnToMenu();
});

/* ================= EFEITOS SOBRE A IMAGEM (320x180) ================= */
const fx = $('#fx'), fc = fx.getContext('2d');
fx.width = 320; fx.height = 180;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sparks = [], bubs = [];
for (let i = 0; i < 34; i++) sparks.push({ x: rnd() * 320 | 0, y: rnd() * 140 | 0, p: rnd() * 6.28 });
for (let i = 0; i < 20; i++) bubs.push({ x: rnd() * 320, y: rnd() * 180, s: 2 + (rnd() * 3 | 0), v: 4 + rnd() * 8, p: rnd() * 6 });

function render(t) {
  fc.clearRect(0, 0, 320, 180);
  fc.fillStyle = '#fff';
  sparks.forEach(s => {
    const k = Math.sin(t * 2.2 + s.p);
    if (k > 0.55) { fc.fillRect(s.x, s.y, 1, 1); if (k > 0.85) { fc.fillRect(s.x - 1, s.y, 3, 1); fc.fillRect(s.x, s.y - 1, 1, 3); } }
  });
  bubs.forEach(b => {
    const y = ((b.y - t * b.v) % 190 + 190) % 190 - 5, x = Math.round(b.x + Math.sin(t + b.p) * 3);
    fc.globalAlpha = 0.7; fc.fillStyle = '#fff'; fc.fillRect(x, y, b.s, b.s);
    fc.globalAlpha = 0.4; fc.fillStyle = '#6ff0ff'; fc.fillRect(x + 1, y + 1, b.s - 2, b.s - 2);
  });
  fc.globalAlpha = 1;
}
let raf = 0;
function frame(ms) { render(ms / 1000); raf = requestAnimationFrame(frame); }
function setAnim() {
  cancelAnimationFrame(raf);
  if (S.anim) raf = requestAnimationFrame(frame); else fc.clearRect(0, 0, 320, 180);
}

applyUI();