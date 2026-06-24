/**
 * ChatPanel.js — translucent in-match chat (bottom-left, last 5 lines,
 * expand/collapse) + manual input/send (bottom-right) + event-driven AI banter.
 *
 * AI lines are pulled at random from preset pools keyed by game event
 * (kill / help / taunt / reload / round) so every match feels alive.
 */
export default /* js */ `
FG.ChatPanel = (function () {
  const LINES = {
    kill_ct: ['漂亮的击杀！', '敌方一人已消灭。', 'Nice shot!', '又下一个。', '清掉了一个。'],
    kill_t:  ['干得漂亮！', '敌方狙击手已消灭。', 'Frag out!', '这波我C了。', '收掉了。'],
    help:    ['A点需要支援！', '我中弹了！', 'B点告急，速来！', '帮我挡一下！', 'Need backup!'],
    taunt:   ['就这？', '回去练练吧。', 'EZ。', '别送了队友。', 'Get good。'],
    reload:  ['换弹中，掩护我！', 'Reloading!', '弹匣空了！'],
    round:   ['冲A！', '默认守点。', '推中路！', 'Rush B！', '稳一手。'],
    spawn:   ['Falcons，行动！', '保持队形。', 'GLHF。'],
  };

  function create(rootEl) {
    rootEl.insertAdjacentHTML('beforeend', \`
      <div id="fg-chat" class="fg-chat">
        <div class="fg-chat-head"><span>队伍通讯</span><button id="fg-chat-toggle">▾</button></div>
        <div class="fg-chat-log" id="fg-chat-log"></div>
        <div class="fg-chat-input">
          <input id="fg-chat-field" maxlength="80" placeholder="输入消息…" />
          <button id="fg-chat-send">发送</button>
        </div>
      </div>
    \`);
    const log = rootEl.querySelector('#fg-chat-log');
    const field = rootEl.querySelector('#fg-chat-field');
    const send = rootEl.querySelector('#fg-chat-send');
    const toggle = rootEl.querySelector('#fg-chat-toggle');
    const panel = rootEl.querySelector('#fg-chat');
    let collapsed = false;

    function push(name, text, team) {
      const row = document.createElement('div'); row.className = 'fg-msg';
      const color = team === 'CT' ? '#56b6ff' : team === 'T' ? '#ffae42' : '#9be38a';
      row.innerHTML = '<b style="color:' + color + '">' + name + ':</b> <span>' + escapeHtml(text) + '</span>';
      log.appendChild(row);
      while (log.children.length > 30) log.removeChild(log.firstChild);
      // keep only last 5 visible when collapsed; CSS handles scroll otherwise
      log.scrollTop = log.scrollHeight;
      // brief flash to draw the eye
      row.classList.add('new'); setTimeout(() => row.classList.remove('new'), 1500);
    }
    function escapeHtml(s){ return s.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

    toggle.addEventListener('click', () => { collapsed = !collapsed; panel.classList.toggle('collapsed', collapsed); toggle.textContent = collapsed ? '▸' : '▾'; });
    function doSend() {
      const v = field.value.trim(); if (!v) return;
      push('你', v, 'CT'); field.value = '';
      FG.Audio.click();
    }
    send.addEventListener('click', doSend);
    field.addEventListener('keydown', e => { if (e.key === 'Enter') doSend(); });
    // stop joystick/fire from stealing focus taps over the input
    panel.addEventListener('touchstart', e => e.stopPropagation());

    const api = {
      push,
      aiLine(actor, kind) {
        let pool = LINES[kind];
        if (kind === 'kill') pool = actor.team === 'CT' ? LINES.kill_ct : LINES.kill_t;
        if (!pool) pool = LINES.taunt;
        const text = pool[Math.floor(Math.random() * pool.length)];
        push(actor.name, text, actor.team);
      },
      system(text) { push('系统', text, null); },
    };
    return api;
  }
  return { create };
})();
`;
