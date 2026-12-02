(() => {
  const registrationsTable = document.querySelector('#registrations-table tbody');
  const messagesTable = document.querySelector('#messages-table tbody');
  const status = document.querySelector('#dashboard-status');
  let registrations = [];
  let messages = [];

  async function getAll(url) {
    const records = [];
    const limit = 500;
    let offset = 0;

    while (true) {
      const response = await fetch(`${url}?limit=${limit}&offset=${offset}`);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Não foi possível carregar os dados.');
      if (!Array.isArray(result)) throw new Error('A resposta do servidor está em um formato inválido.');
      records.push(...result);
      if (result.length < limit) return records;
      offset += limit;
    }
  }

  function makeCell(value) {
    const cell = document.createElement('td');
    cell.textContent = value == null ? '' : String(value);
    return cell;
  }

  function showEmpty(table, columnCount, message) {
    const row = document.createElement('tr');
    const cell = makeCell(message);
    cell.colSpan = columnCount;
    cell.className = 'dashboard-empty';
    row.append(cell);
    table.replaceChildren(row);
  }

  function visibleRecords(records, input) {
    const query = input.value.trim().toLocaleLowerCase('pt-BR');
    return records.filter(record => !query || Object.values(record)
      .some(value => String(value ?? '').toLocaleLowerCase('pt-BR').includes(query)));
  }

  function renderRegistrations() {
    const rows = visibleRecords(registrations, document.querySelector('#registration-search'));
    if (!rows.length) {
      showEmpty(registrationsTable, 7, registrations.length ? 'Nenhuma inscrição corresponde à busca.' : 'Nenhuma inscrição recebida ainda.');
      return;
    }

    registrationsTable.replaceChildren(...rows.map(item => {
      const row = document.createElement('tr');
      [
        item.name, item.email, item.team, item.event_title, item.players,
        item.discord, item.created_at
      ].forEach(value => row.append(makeCell(value)));
      return row;
    }));
  }

  function renderMessages() {
    const rows = visibleRecords(messages, document.querySelector('#message-search'));
    if (!rows.length) {
      showEmpty(messagesTable, 5, messages.length ? 'Nenhuma mensagem corresponde à busca.' : 'Nenhuma mensagem recebida ainda.');
      return;
    }

    messagesTable.replaceChildren(...rows.map(item => {
      const row = document.createElement('tr');
      [item.name, item.email, item.subject, item.message, item.created_at]
        .forEach(value => row.append(makeCell(value)));
      return row;
    }));
  }

  function csvValue(value) {
    let text = String(value ?? '');
    if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }

  function exportCsv(filename, headers, rows, fields) {
    const content = [headers, ...rows.map(row => fields.map(field => row[field]))]
      .map(row => row.map(csvValue).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function refresh() {
    const button = document.querySelector('#refresh-dashboard');
    button.disabled = true;
    status.textContent = 'Atualizando dados...';
    status.dataset.type = 'info';

    try {
      const [nextRegistrations, nextMessages] = await Promise.all([
        getAll('/api/admin/registrations'),
        getAll('/api/admin/messages')
      ]);
      registrations = nextRegistrations;
      messages = nextMessages;
      renderRegistrations();
      renderMessages();
      status.textContent = `Dados atualizados. ${registrations.length} inscrição(ões) e ${messages.length} mensagem(ns).`;
      status.dataset.type = 'success';
    } catch (error) {
      status.textContent = error.message;
      status.dataset.type = 'error';
    } finally {
      button.disabled = false;
    }
  }

  document.querySelector('#registration-search').addEventListener('input', renderRegistrations);
  document.querySelector('#message-search').addEventListener('input', renderMessages);
  document.querySelector('#refresh-dashboard').addEventListener('click', refresh);
  document.querySelector('#export-registrations').addEventListener('click', () => {
    const rows = visibleRecords(registrations, document.querySelector('#registration-search'));
    exportCsv('arena-gg-inscricoes.csv',
      ['Nome', 'E-mail', 'Equipe', 'Campeonato', 'Jogadores', 'Discord', 'Data'],
      rows,
      ['name', 'email', 'team', 'event_title', 'players', 'discord', 'created_at']);
  });
  document.querySelector('#export-messages').addEventListener('click', () => {
    const rows = visibleRecords(messages, document.querySelector('#message-search'));
    exportCsv('arena-gg-mensagens.csv',
      ['Nome', 'E-mail', 'Assunto', 'Mensagem', 'Data'],
      rows,
      ['name', 'email', 'subject', 'message', 'created_at']);
  });

  renderRegistrations();
  renderMessages();
  refresh();
})();
