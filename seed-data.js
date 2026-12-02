const events = [
  {
    slug: 'valorant',
    game: 'Valorant',
    title: 'Campeonato Valorant Masters',
    date: '15 Set 2026',
    time: '14:00',
    prize: 'R$ 5.000',
    format: '5v5 • Eliminação Simples',
    status: 'Aberto',
    min_players: 5,
    max_players: 7,
    description: 'O Campeonato Valorant Masters é a porta de entrada para o cenário competitivo semi-profissional da ARENA GG.',
    requirements: ['Conta Valorant nível 30+ ativa no servidor BR', 'Equipe com exatamente 5 jogadores titulares', 'Todos os membros inscritos no Discord oficial', 'Uso obrigatório das configurações competitivas e anti-cheat da organização'],
    rules: ['O mapa de cada rodada será definido por votação no lobby.', 'Uso obrigatório do ArenaGuard durante as partidas.', 'A tolerância máxima para atraso é de 15 minutos.', 'Qualquer atitude tóxica pode resultar em advertência ou desclassificação.'],
    schedule: [['INSCRIÇÕES', 'Validação das equipes'], ['QUARTAS', 'Eliminação direta'], ['SEMIFINAIS', 'Melhor de 3'], ['FINAL', 'Grande final']]
  },
  {
    slug: 'cs2',
    game: 'Counter-Strike 2',
    title: 'Arena Counter Strike Cup',
    date: '22 Set 2026',
    time: '18:00',
    prize: 'R$ 3.000',
    format: '5v5 • Grupos + Playoffs',
    status: 'Aberto',
    min_players: 5,
    max_players: 7,
    description: 'A Arena Counter Strike Cup reúne equipes competitivas em uma disputa de alto nível. A primeira fase organiza os times em grupos e os melhores avançam para os playoffs.',
    requirements: ['Conta ativa no Steam e acesso ao CS2', 'Equipe com 5 titulares e até 2 reservas', 'Discord oficial configurado para comunicação', 'Uso obrigatório das regras competitivas da organização'],
    rules: ['Todos os jogadores devem utilizar suas próprias contas.', 'As partidas devem ser realizadas nos servidores definidos pela organização.', 'Abandono sem justificativa pode resultar em W.O.', 'É proibido utilizar qualquer recurso que ofereça vantagem indevida.'],
    schedule: [['GRUPOS', 'Rodadas classificatórias'], ['OITAVAS', 'Playoffs'], ['SEMIFINAIS', 'Melhor de 3'], ['FINAL', 'Melhor de 5']]
  },
  {
    slug: 'lol',
    game: 'League of Legends',
    title: 'League Night',
    date: '28 Set 2026',
    time: '19:30',
    prize: 'R$ 1.500',
    format: '5v5 • Torneio Aberto',
    status: 'Aberto',
    min_players: 5,
    max_players: 7,
    description: 'Uma noite especial dedicada à comunidade de League of Legends. O League Night possui formato aberto e foi pensado para equipes que querem competir e ganhar experiência.',
    requirements: ['Conta de League of Legends ativa no servidor BR', 'Equipe com 5 jogadores titulares', 'Nível mínimo 30 em todas as contas', 'Presença no Discord oficial durante o evento'],
    rules: ['As equipes devem estar prontas no horário marcado.', 'O lobby deve ser criado conforme orientação da organização.', 'Não é permitida conduta ofensiva ou antidesportiva.', 'A organização pode solicitar evidências de resultados.'],
    schedule: [['CHECK-IN', 'Confirmação das equipes'], ['RODADA 1', 'Partidas classificatórias'], ['SEMIFINAL', 'Eliminação direta'], ['FINAL', 'Grande final']]
  },
  {
    slug: 'fortnite',
    game: 'Fortnite',
    title: 'Arena Solo Challenge',
    date: '03 Out 2026',
    time: '16:00',
    prize: 'R$ 1.000',
    format: 'Solo • Sistema de Pontuação',
    status: 'Aberto',
    min_players: 1,
    max_players: 1,
    description: 'A Arena Solo Challenge coloca jogadores individuais em partidas onde colocação e desempenho definem a pontuação final.',
    requirements: ['Conta Fortnite ativa', 'Participação individual', 'Discord oficial para comunicados', 'Respeito às regras de competição e fair play'],
    rules: ['Cada participante deve utilizar sua própria conta.', 'As partidas válidas serão definidas pela organização.', 'Pontuação será contabilizada conforme a tabela oficial.', 'Qualquer tentativa de fraude resulta em desclassificação.'],
    schedule: [['CHECK-IN', 'Confirmação dos jogadores'], ['PARTIDA 1', 'Rodada classificatória'], ['PARTIDA 2', 'Rodada classificatória'], ['FINAL', 'Pontuação final']]
  }
];

const teams = [
  ['NEON FIVE', 'Valorant', 'Brasil', 1, 'NF'],
  ['RAVENS', 'Valorant', 'Brasil', 2, 'RV'],
  ['WOLVES', 'Valorant', 'Brasil', 3, 'WL'],
  ['ORBIT', 'Valorant', 'Brasil', 4, 'OR'],
  ['FIREFOX', 'CS2', 'Brasil', 5, 'FX'],
  ['VORTEX', 'CS2', 'Brasil', 6, 'VT']
];

const matches = [
  ['valorant', '15 SET', '14:00', 'NEON FIVE', 'RAVENS', 'SEMIFINAL'],
  ['valorant', '15 SET', '16:30', 'WOLVES', 'ORBIT', 'SEMIFINAL'],
  ['cs2', '22 SET', '18:00', 'FIREFOX', 'RUSH', 'QUARTAS'],
  ['cs2', '22 SET', '20:00', 'IMPACT', 'VORTEX', 'QUARTAS'],
  ['lol', '28 SET', '19:30', 'DRAGONS', 'PHOENIX', 'RODADA 1']
];

module.exports = { events, teams, matches };
