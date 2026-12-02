(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  let revealObserver = null;

  function observeRevealElements(root = document) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
      document.body.classList.add('motion-ready');
    }

    const selector = [
      '.hero-content',
      '.stats .stat',
      '.section-head',
      '.cards > .card',
      '.news-grid > .card',
      '.event-list > .event-row',
      '.match-list > .match',
      '.team-grid > .team',
      '.contact-grid > .card',
      '.detail-layout > *',
      '.schedule > .schedule-row',
      '.rules > li',
      '.checks > li',
      '.subnav > a',
      '.form-card',
      '.teams-hero',
      '.team-create-panel',
      '.team-directory-heading',
      '.dashboard-heading',
      '.dashboard-section'
    ].join(', ');

    const revealableRoot = root.matches?.(`${selector}, .card, .team, .event-row, .match`);
    const targets = revealableRoot ? [root] : $$(selector, root);
    targets.forEach((element, index) => {
      if (element.classList.contains('scroll-reveal')) return;
      element.classList.add('scroll-reveal');
      element.style.setProperty('--reveal-index', index % 6);
      revealObserver.observe(element);
    });
  }

  function toast(message, type = 'success') {
    let box = $('#toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toast';
      box.className = 'toast';
      document.body.appendChild(box);
    }
    box.textContent = message;
    box.dataset.type = type;
    box.classList.add('show');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => box.classList.remove('show'), 3200);
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Ocorreu um erro.');
    return data;
  }

  async function loadStats() {
    const stats = await api('/api/stats');
    const map = { events: '[data-stat="events"]', teams: '[data-stat="teams"]', players: '[data-stat="players"]', registrations: '[data-stat="registrations"]' };
    Object.entries(map).forEach(([key, selector]) => {
      const el = $(selector);
      if (el) el.textContent = stats[key];
    });
  }

  async function setupRegistrationForms() {
    for (const form of $$('[data-registration-form]')) {
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const button = $('button[type="submit"], button.btn-pink', form);
        if (button) { button.disabled = true; button.textContent = 'ENVIANDO...'; }
        const data = Object.fromEntries(new FormData(form).entries());
        data.event = form.dataset.event;
        try {
          const result = await api('/api/registrations', { method: 'POST', body: JSON.stringify(data) });
          form.reset();
          toast(result.message);
        } catch (error) { toast(error.message, 'error'); }
        finally { if (button) { button.disabled = false; button.textContent = 'ENVIAR INSCRIÇÃO'; } }
      });
    }
  }

  async function setupContactForms() {
    for (const form of $$('[data-contact-form]')) {
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const button = $('button[type="submit"], button.btn-pink', form);
        if (button) { button.disabled = true; button.textContent = 'ENVIANDO...'; }
        const data = Object.fromEntries(new FormData(form).entries());
        try {
          const result = await api('/api/contact', { method: 'POST', body: JSON.stringify(data) });
          form.reset();
          toast(result.message);
        } catch (error) { toast(error.message, 'error'); }
        finally { if (button) { button.disabled = false; button.textContent = 'ENVIAR MENSAGEM'; } }
      });
    }
  }

  function addLiveSearch() {
    const input = $('#site-search');
    if (!input) return;
    input.addEventListener('input', () => {
      const term = input.value.toLowerCase().trim();
      const targets = $$('.event-row, .match, .team');
      let visible = 0;
      targets.forEach(card => {
        const matches = !term || card.textContent.toLowerCase().includes(term);
        card.hidden = !matches;
        if (matches) visible++;
      });

      const empty = $('#team-empty');
      if (empty) empty.hidden = visible > 0;
    });
  }

  function renderTeams(teams) {
    const list = $('#team-list');
    if (!list) return;
    const count = $('#team-count');
    if (count) count.textContent = `${teams.length} ${teams.length === 1 ? 'time' : 'times'}`;

    const cards = teams.map((team, index) => {
      const card = document.createElement('article');
      card.className = 'card team team-card';
      card.style.setProperty('--team-index', index % 8);

      const top = document.createElement('div');
      top.className = 'team-card-top';
      const rank = document.createElement('span');
      rank.className = 'team-rank';
      rank.textContent = `#${String(team.rank).padStart(2, '0')}`;
      const game = document.createElement('span');
      game.className = 'team-game';
      game.textContent = team.game;
      top.append(rank, game);

      const logo = document.createElement('div');
      logo.className = 'team-logo';
      logo.textContent = team.initials;

      const title = document.createElement('h3');
      title.textContent = team.name;
      const country = document.createElement('p');
      country.className = 'team-country';
      country.textContent = `${team.game} · ${team.country}`;

      const badge = document.createElement('span');
      badge.className = 'tag tag-cyan team-member-badge';
      badge.textContent = 'TIME DA COMUNIDADE';
      card.append(top, logo, title, country, badge);
      return card;
    });

    list.replaceChildren(...cards);
    cards.forEach(card => observeRevealElements(card));
    const search = $('#site-search');
    if (search) search.dispatchEvent(new Event('input'));
  }

  async function loadTeams() {
    const list = $('#team-list');
    if (!list) return;
    try {
      const teams = await api('/api/teams');
      renderTeams(teams);
    } catch (error) {
      list.replaceChildren();
      const message = document.createElement('p');
      message.className = 'team-load-error';
      message.textContent = 'Não foi possível carregar os times. Atualize a página para tentar novamente.';
      list.append(message);
      toast(error.message, 'error');
    }
  }

  async function setupTeamForm() {
    const form = $('#team-form');
    if (!form) return;

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = $('button[type="submit"]', form);
      const feedback = $('#team-form-feedback');
      button.disabled = true;
      button.textContent = 'CRIANDO TIME...';
      if (feedback) {
        feedback.textContent = '';
        feedback.dataset.type = '';
      }

      try {
        const data = Object.fromEntries(new FormData(form).entries());
        let result;
        try {
          result = await api('/api/teams', { method: 'POST', body: JSON.stringify(data) });
        } catch (error) {
          if (feedback) {
            feedback.textContent = error.message;
            feedback.dataset.type = 'error';
          }
          toast(error.message, 'error');
          return;
        }

        form.reset();
        if (feedback) {
          feedback.textContent = result.message;
          feedback.dataset.type = 'success';
        }
        toast(result.message);

        await loadTeams();
        try {
          await loadStats();
        } catch (error) {
          toast(`Time criado, mas as estatísticas não puderam ser atualizadas: ${error.message}`, 'error');
        }
      } finally {
        button.disabled = false;
        button.innerHTML = 'CRIAR TIME <span aria-hidden="true">↗</span>';
      }
    });
  }

  async function loadDynamicEvents() {
    const box = $('#dynamic-events');
    if (!box) return;
    try {
      const events = await api('/api/events');
      const cards = events.map(event => {
        const card = document.createElement('article');
        card.className = 'card event-card';

        const details = document.createElement('div');
        const top = document.createElement('div');
        top.className = 'event-top';
        const category = document.createElement('span');
        category.className = 'tag tag-cyan';
        category.textContent = 'CAMPEONATO';
        const game = document.createElement('span');
        game.className = 'tag tag-pink';
        game.textContent = event.game;
        top.append(category, game);

        const title = document.createElement('h3');
        title.textContent = event.title;
        const summary = document.createElement('p');
        summary.textContent = `${event.format} • ${event.status} • Online`;
        details.append(top, title, summary);

        const meta = document.createElement('div');
        meta.className = 'event-meta';
        const date = document.createElement('span');
        date.textContent = `${event.date} • ${event.time}`;
        const link = document.createElement('a');
        link.className = 'btn btn-pink';
        link.href = `${encodeURIComponent(event.slug)}.html`;
        link.textContent = 'DETALHES';
        meta.append(date, link);
        card.append(details, meta);
        return card;
      });

      box.replaceChildren(...cards);
      cards.forEach(card => observeRevealElements(card));
    } catch (error) {
      box.textContent = 'Não foi possível carregar os campeonatos. Atualize a página para tentar novamente.';
      toast(error.message, 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    observeRevealElements();
    try { await loadStats(); } catch (error) { toast(error.message, 'error'); }
    await setupRegistrationForms();
    await setupContactForms();
    await setupTeamForm();
    addLiveSearch();
    await loadTeams();
    await loadDynamicEvents();
  });
})();
