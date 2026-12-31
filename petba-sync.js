// Conexión compartida con Supabase: login + sincronización en vivo
(function () {
  const cfg = window.PETBA_CONFIG || {};
  const P = (window.PETBA = {});

  // Refresca los datos cuando cambia algo en la base (desde cualquier dispositivo)
  P.subscribe = function (tables, cb) {
    let t;
    const run = () => { clearTimeout(t); t = setTimeout(cb, 250); };
    const ch = P.db.channel('rt-' + tables.join('-'));
    tables.forEach(tb => ch.on('postgres_changes', { event: '*', schema: 'public', table: tb }, run));
    ch.subscribe();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) cb(); });
  };

  P.start = async function (onReady) {
    const gate = document.createElement('div');
    gate.id = 'petbaGate';
    document.body.appendChild(gate);

    if (!window.supabase || !cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes('TU-PROYECTO')) {
      gate.innerHTML = '<div class="box"><h1>PETBA</h1><p>Falta configurar la conexión con la base de datos. Completá el archivo <b>js/config.js</b> (ver la guía).</p></div>';
      return;
    }

    const sb = (P.db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY));
    let started = false;

    const enter = session => {
      if (started) return;
      started = true;
      gate.remove();
      const slot = document.getElementById('userSlot');
      if (slot) {
        slot.textContent = session.user.email;
        const b = document.createElement('button');
        b.className = 'petba-out';
        b.textContent = 'Salir';
        b.onclick = async () => { await sb.auth.signOut(); location.reload(); };
        slot.appendChild(b);
      }
      onReady();
    };

    sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && started) location.reload(); });

    const { data } = await sb.auth.getSession();
    if (data.session) return enter(data.session);

    gate.innerHTML = `<form class="box" id="petbaLogin">
      <h1>PETBA</h1><p>Ingresá con tu usuario para ver los datos del negocio.</p>
      <label for="pbEmail">Email</label><input id="pbEmail" type="email" autocomplete="username" required>
      <label for="pbPass">Contraseña</label><input id="pbPass" type="password" autocomplete="current-password" required>
      <button type="submit">Ingresar</button><div class="err" id="pbErr"></div></form>`;
    document.getElementById('petbaLogin').onsubmit = async e => {
      e.preventDefault();
      const err = document.getElementById('pbErr');
      err.textContent = '';
      const { data, error } = await sb.auth.signInWithPassword({
        email: document.getElementById('pbEmail').value.trim(),
        password: document.getElementById('pbPass').value
      });
      if (error) { err.textContent = 'Email o contraseña incorrectos.'; return; }
      enter(data.session);
    };
  };
})();
